import { requireAuth, setFlashMessage } from '../core/auth.js';
import { formatDateTime } from '../core/bson.js';
import { isValidObjectId } from '../core/validation.js';
import {
  deleteCustomCourse,
  enrollInCourse,
  fetchCourseDetail,
  fetchCourseMembers,
  leaveCourse,
} from '../services/courses.js';
import {
  renderCourseRoleBadge,
  renderCourseTypeBadge,
  renderEmptyBlock,
  renderErrorBlock,
  renderLoadingBlock,
  renderNoticeBanner,
  showConfirmDialog,
} from '../ui/components.js';
import { escapeHtml, getQueryParam, setDocumentTitle } from '../ui/dom.js';
import { bindDismissibleBanners, renderAppShell } from '../ui/layout.js';

const rootEl = document.getElementById('course-detail-root');
bindDismissibleBanners(rootEl);

const courseId = getQueryParam('id').trim();
const state = {
  course: null,
  members: [],
  membersError: '',
  notice: '',
  actionError: '',
  copiedCode: false,
  enrolling: false,
};

function renderPage() {
  const course = state.course;
  if (!course) return;

  const isCustomOwner =
    course.courseType === 'custom' && course.membershipRole === 'owner';
  const hasOtherMembers = course.memberCount > 1;

  const actionsHtml = course.isEnrolled
    ? `
      <a href="task-form.html?course_id=${encodeURIComponent(course.id)}" class="btn-edu btn-edu-primary">Buat Tugas</a>
      <button type="button" class="btn-edu btn-edu-danger" id="btn-leave-course" ${isCustomOwner && hasOtherMembers ? 'disabled' : ''}>
        Keluar Mata Kuliah
      </button>
      ${
        isCustomOwner
          ? `<button type="button" class="btn-edu btn-edu-danger" id="btn-delete-course" ${hasOtherMembers ? 'disabled' : ''}>Hapus Mata Kuliah</button>`
          : ''
      }
    `
    : course.courseType === 'catalog'
    ? `<button type="button" class="btn-edu btn-edu-primary" id="btn-enroll-course" ${state.enrolling ? 'disabled' : ''}>${state.enrolling ? 'Mengambil...' : 'Ambil Mata Kuliah'}</button>`
    : '';

  const membersHtml = !course.isEnrolled
    ? renderEmptyBlock({
        inline: true,
        title: 'Ambil mata kuliah untuk melihat anggota',
        description:
          'Hanya anggota aktif mata kuliah yang dapat melihat daftar peserta dan membuat tugas pada mata kuliah ini.',
        actionLabel: state.enrolling ? 'Mengambil...' : 'Ambil Mata Kuliah',
        actionButtonId: 'btn-enroll-from-members',
      })
    : state.membersError
    ? renderErrorBlock({
        inline: true,
        title: 'Gagal memuat daftar anggota',
        message: state.membersError,
        retryId: 'btn-retry-detail',
      })
    : state.members.length === 0
    ? renderEmptyBlock({
        inline: true,
        title: 'Belum ada anggota aktif',
        description: 'Daftar peserta mata kuliah akan tampil di sini.',
      })
    : `<ul class="record-list">${state.members
        .map((m) => {
          const meta = [m.studentId, m.programStudy].filter(Boolean).join(' | ') || 'Mahasiswa';
          return `
            <li class="record-item">
              <div class="record-top">
                <span class="record-title-text">${escapeHtml(m.name)}${m.isCurrentUser ? ' (Anda)' : ''}</span>
                ${renderCourseRoleBadge(m.role)}
              </div>
              <div class="record-meta-row">
                <span class="field-hint">${escapeHtml(meta)}</span>
                <span class="field-hint">Bergabung ${escapeHtml(formatDateTime(m.joinedAt))}</span>
              </div>
            </li>`;
        })
        .join('')}</ul>`;

  rootEl.innerHTML = `
    <div class="mb-2"><a href="courses.html">Kembali ke Mata Kuliah</a></div>

    <div class="page-header">
      <div class="page-header-copy">
        <div class="course-title-row">
          <span class="course-code-tag">${escapeHtml(course.courseCode)}</span>
          <h1>${escapeHtml(course.courseName)}</h1>
        </div>
        <div class="badge-cluster mt-2">
          ${renderCourseTypeBadge(course.courseType)}
          ${course.isEnrolled ? renderCourseRoleBadge(course.membershipRole) : ''}
          <span class="status-tag">${course.memberCount} anggota aktif</span>
        </div>
      </div>
      <div class="page-actions">${actionsHtml}</div>
    </div>

    ${state.notice ? `<div class="mb-3">${renderNoticeBanner({ variant: 'success', message: state.notice, dismissible: true })}</div>` : ''}
    ${state.actionError ? `<div class="mb-3">${renderNoticeBanner({ variant: 'error', message: state.actionError, dismissible: true })}</div>` : ''}
    ${
      isCustomOwner && hasOtherMembers
        ? `<div class="mb-3">${renderNoticeBanner({ variant: 'info', message: 'Sebagai pemilik mata kuliah kustom, Anda tidak dapat keluar atau menghapus mata kuliah selama masih ada anggota aktif lainnya.' })}</div>`
        : ''
    }

    <div class="workspace-split">
      <section class="sheet" aria-labelledby="course-spec-heading">
        <div class="sheet-header">
          <h2 id="course-spec-heading">Ringkasan Mata Kuliah</h2>
        </div>
        <div class="sheet-padded d-flex flex-column gap-3">
          <div>
            <h3 class="mb-2">Deskripsi</h3>
            ${
              course.description
                ? `<p class="answer-pre">${escapeHtml(course.description)}</p>`
                : '<p class="field-hint">Belum ada deskripsi untuk mata kuliah ini.</p>'
            }
          </div>

          <dl class="kv-grid">
            <div class="kv-row">
              <dt class="kv-term">Kode Mata Kuliah</dt>
              <dd class="kv-detail mono">${escapeHtml(course.courseCode)}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Jenis Mata Kuliah</dt>
              <dd class="kv-detail">${course.courseType === 'custom' ? 'Kustom (Kode Undangan)' : 'Katalog'}</dd>
            </div>
            ${
              course.courseType === 'custom' && course.joinCode
                ? `
                  <div class="kv-row">
                    <dt class="kv-term">Kode Undangan</dt>
                    <dd class="kv-detail">
                      <div class="join-code-box">
                        <span class="join-code-value">${escapeHtml(course.joinCode)}</span>
                        <button type="button" class="btn-edu btn-edu-sm" id="btn-copy-join-code">
                          ${state.copiedCode ? 'Tersalin' : 'Salin Kode'}
                        </button>
                      </div>
                    </dd>
                  </div>`
                : ''
            }
            ${course.lecturer ? `<div class="kv-row"><dt class="kv-term">Dosen Pengampu</dt><dd class="kv-detail">${escapeHtml(course.lecturer)}</dd></div>` : ''}
            ${course.semester ? `<div class="kv-row"><dt class="kv-term">Semester</dt><dd class="kv-detail">${escapeHtml(course.semester)}</dd></div>` : ''}
            ${course.academicYear ? `<div class="kv-row"><dt class="kv-term">Tahun Ajaran</dt><dd class="kv-detail">${escapeHtml(course.academicYear)}</dd></div>` : ''}
            ${course.credits !== null ? `<div class="kv-row"><dt class="kv-term">SKS</dt><dd class="kv-detail">${course.credits}</dd></div>` : ''}
            ${course.joinedAt ? `<div class="kv-row"><dt class="kv-term">Tanggal Bergabung</dt><dd class="kv-detail">${escapeHtml(formatDateTime(course.joinedAt))}</dd></div>` : ''}
          </dl>
        </div>
      </section>

      <section class="sheet" aria-labelledby="course-members-heading">
        <div class="sheet-header">
          <h2 id="course-members-heading">Anggota Mata Kuliah (${course.isEnrolled ? state.members.length : course.memberCount})</h2>
        </div>
        ${membersHtml}
      </section>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  const handleEnroll = async () => {
    if (!state.course || state.enrolling) return;
    state.enrolling = true;
    state.actionError = '';
    state.notice = '';
    renderPage();
    try {
      const res = await enrollInCourse(state.course.id);
      state.notice = res.message;
      await loadDetail();
    } catch (err) {
      state.actionError = err?.message || 'Gagal mengambil mata kuliah.';
      state.enrolling = false;
      renderPage();
    }
  };

  document.getElementById('btn-enroll-course')?.addEventListener('click', handleEnroll);
  document.getElementById('btn-enroll-from-members')?.addEventListener('click', handleEnroll);
  document.getElementById('btn-retry-detail')?.addEventListener('click', loadDetail);

  document.getElementById('btn-copy-join-code')?.addEventListener('click', async () => {
    if (!state.course?.joinCode || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(state.course.joinCode);
      state.copiedCode = true;
      renderPage();
      window.setTimeout(() => {
        state.copiedCode = false;
        renderPage();
      }, 2000);
    } catch {
      state.actionError = 'Gagal menyalin kode undangan.';
      renderPage();
    }
  });

  document.getElementById('btn-leave-course')?.addEventListener('click', () => {
    const c = state.course;
    if (!c) return;
    const isOwner = c.courseType === 'custom' && c.membershipRole === 'owner';
    showConfirmDialog({
      title: 'Keluar dari Mata Kuliah',
      description: isOwner
        ? `Keluar dari "${c.courseCode} - ${c.courseName}"? Sebagai pemilik tunggal, mata kuliah kustom ini akan dinonaktifkan.`
        : `Keluar dari "${c.courseCode} - ${c.courseName}"? Anda harus bergabung kembali sebelum membuat tugas baru pada mata kuliah ini.`,
      confirmLabel: 'Keluar Mata Kuliah',
      danger: true,
      onConfirm: async () => {
        try {
          const res = await leaveCourse(c.id);
          setFlashMessage(res.message, 'success');
          window.location.replace('courses.html');
        } catch (err) {
          state.actionError = err?.message || 'Gagal keluar dari mata kuliah.';
          renderPage();
        }
      },
    });
  });

  document.getElementById('btn-delete-course')?.addEventListener('click', () => {
    const c = state.course;
    if (!c) return;
    showConfirmDialog({
      title: 'Hapus Mata Kuliah Kustom',
      description: `Hapus "${c.courseCode} - ${c.courseName}"? Mata kuliah kustom ini akan dinonaktifkan dan dihapus dari daftar Anda.`,
      confirmLabel: 'Hapus Mata Kuliah',
      danger: true,
      onConfirm: async () => {
        try {
          const res = await deleteCustomCourse(c.id);
          setFlashMessage(res.message, 'success');
          window.location.replace('courses.html');
        } catch (err) {
          state.actionError = err?.message || 'Gagal menghapus mata kuliah kustom.';
          renderPage();
        }
      },
    });
  });
}

async function loadDetail() {
  if (!isValidObjectId(courseId)) {
    rootEl.innerHTML = `
      <div class="mb-3"><a href="courses.html" class="btn-edu btn-edu-sm">Kembali ke Mata Kuliah</a></div>
      ${renderErrorBlock({ title: 'ID mata kuliah tidak valid', message: 'Format ID mata kuliah pada URL tidak valid.' })}
    `;
    return;
  }

  rootEl.innerHTML = renderLoadingBlock('Memuat detail dan daftar anggota mata kuliah...');
  state.enrolling = false;
  state.membersError = '';

  try {
    const detail = await fetchCourseDetail(courseId);
    if (!detail) {
      rootEl.innerHTML = `
        <div class="mb-3"><a href="courses.html" class="btn-edu btn-edu-sm">Kembali ke Mata Kuliah</a></div>
        ${renderErrorBlock({ title: 'Mata kuliah tidak ditemukan', message: 'Mata kuliah tidak tersedia atau Anda tidak memiliki akses.' })}
      `;
      return;
    }

    state.course = detail;
    setDocumentTitle(`${detail.courseCode} ${detail.courseName}`);

    if (detail.isEnrolled) {
      try {
        state.members = await fetchCourseMembers(detail.id);
      } catch (err) {
        state.members = [];
        state.membersError = err?.message || 'Gagal memuat daftar anggota.';
      }
    } else {
      state.members = [];
    }

    renderPage();
  } catch (err) {
    rootEl.innerHTML = `
      <div class="mb-3"><a href="courses.html" class="btn-edu btn-edu-sm">Kembali ke Mata Kuliah</a></div>
      ${renderErrorBlock({
        title: 'Mata kuliah tidak dapat diakses',
        message: err?.message || 'Gagal memuat detail mata kuliah.',
        retryId: 'btn-retry-course-load',
      })}
    `;
    document.getElementById('btn-retry-course-load')?.addEventListener('click', loadDetail);
  }
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({ activeNav: 'courses', user });
  await loadDetail();
}

init();
