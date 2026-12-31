import { consumeFlashMessage, requireAuth } from '../core/auth.js';
import {
  createCustomCourse,
  enrollInCourse,
  fetchCatalogCourses,
  fetchMyCourses,
  joinCourseByCode,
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
import { escapeHtml } from '../ui/dom.js';
import { bindDismissibleBanners, renderAppShell } from '../ui/layout.js';

const VALID_TABS = ['my', 'browse', 'create', 'join'];

const alertsEl = document.getElementById('courses-alerts');
const tablistEl = document.getElementById('courses-tablist');
const panelRootEl = document.getElementById('courses-panel-root');
const countMyEl = document.getElementById('tab-count-my');
const countBrowseEl = document.getElementById('tab-count-browse');

bindDismissibleBanners(alertsEl);

const state = {
  myCourses: [],
  loadingMy: true,
  myError: '',
  catalogCourses: [],
  loadingCatalog: true,
  catalogError: '',
  catalogQuery: '',
  enrollingId: '',
  copiedCode: '',
  createError: '',
  creating: false,
  createdCourse: null,
  joinError: '',
  joining: false,
  joinedCourse: null,
};

function getActiveTab() {
  const params = new URLSearchParams(window.location.search);
  const raw = (params.get('tab') || '').toLowerCase().trim();
  return VALID_TABS.includes(raw) ? raw : 'my';
}

function setActiveTab(tabId) {
  if (!VALID_TABS.includes(tabId)) return;
  const url = new URL(window.location.href);
  url.searchParams.set('tab', tabId);
  window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  syncTabButtons();
  renderActivePanel();
}

function syncTabButtons() {
  const current = getActiveTab();
  const buttons = tablistEl.querySelectorAll('[role="tab"]');
  for (const btn of buttons) {
    const selected = btn.dataset.tab === current;
    btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    btn.tabIndex = selected ? 0 : -1;
  }

  if (!state.loadingMy && !state.myError) {
    countMyEl.textContent = String(state.myCourses.length);
    countMyEl.classList.remove('d-none');
  }
  if (!state.loadingCatalog && !state.catalogError) {
    countBrowseEl.textContent = String(state.catalogCourses.length);
    countBrowseEl.classList.remove('d-none');
  }
}

function showAlert(message, variant = 'success') {
  alertsEl.innerHTML = message
    ? renderNoticeBanner({ variant, message, dismissible: true })
    : '';
}

function formatMemberCount(count) {
  return `${count} anggota`;
}

async function copyJoinCode(code) {
  if (!code || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(code);
    state.copiedCode = code;
    renderActivePanel();
    window.setTimeout(() => {
      if (state.copiedCode === code) {
        state.copiedCode = '';
        renderActivePanel();
      }
    }, 2000);
  } catch {
    showAlert('Gagal menyalin kode undangan ke papan klip.', 'error');
  }
}

async function loadMyCourses() {
  state.loadingMy = true;
  state.myError = '';
  renderActivePanel();
  try {
    state.myCourses = await fetchMyCourses();
  } catch (err) {
    state.myCourses = [];
    state.myError = err?.message || 'Gagal memuat mata kuliah Anda dari /api/my_courses.php.';
  } finally {
    state.loadingMy = false;
    syncTabButtons();
    renderActivePanel();
  }
}

async function loadCatalog() {
  state.loadingCatalog = true;
  state.catalogError = '';
  renderActivePanel();
  try {
    state.catalogCourses = await fetchCatalogCourses();
  } catch (err) {
    state.catalogCourses = [];
    state.catalogError = err?.message || 'Gagal memuat katalog mata kuliah dari /api/courses.php.';
  } finally {
    state.loadingCatalog = false;
    syncTabButtons();
    renderActivePanel();
  }
}

async function refreshAll() {
  await Promise.all([loadMyCourses(), loadCatalog()]);
}

function renderMyTab() {
  if (state.loadingMy) {
    return renderLoadingBlock('Memuat daftar mata kuliah yang Anda ikuti...');
  }
  if (state.myError) {
    return renderErrorBlock({
      title: 'Gagal memuat mata kuliah Anda',
      message: state.myError,
      retryId: 'retry-my-courses',
    });
  }
  if (state.myCourses.length === 0) {
    return `
      <div class="state-box">
        <p class="state-title">Anda belum mengikuti mata kuliah apa pun</p>
        <p class="state-copy">
          Ambil mata kuliah dari katalog, buat mata kuliah kustom untuk kelompok belajar, atau gabung dengan kode undangan sebelum membuat tugas.
        </p>
        <div class="inline-actions">
          <button type="button" class="btn-edu btn-edu-primary btn-edu-sm" data-switch-tab="browse">Jelajahi Katalog</button>
          <button type="button" class="btn-edu btn-edu-sm" data-switch-tab="create">Buat Mata Kuliah Kustom</button>
          <button type="button" class="btn-edu btn-edu-sm" data-switch-tab="join">Gabung dengan Kode</button>
        </div>
      </div>
    `;
  }

  const rows = state.myCourses
    .map((course) => {
      const ownerBlocked =
        course.courseType === 'custom' &&
        course.membershipRole === 'owner' &&
        course.memberCount > 1;

      const joinCodeBlock =
        course.courseType === 'custom' && course.joinCode
          ? `
            <div class="join-code-box">
              <span class="field-hint">Kode:</span>
              <span class="join-code-value">${escapeHtml(course.joinCode)}</span>
              <button type="button" class="btn-edu btn-edu-sm" data-copy-code="${escapeHtml(course.joinCode)}">
                ${state.copiedCode === course.joinCode ? 'Tersalin' : 'Salin Kode'}
              </button>
            </div>`
          : '';

      return `
        <li class="record-item">
          <div class="record-top">
            <div class="course-title-row">
              <span class="course-code-tag">${escapeHtml(course.courseCode)}</span>
              <a href="course-detail.html?id=${encodeURIComponent(course.id)}" class="record-title-link">
                ${escapeHtml(course.courseName)}
              </a>
            </div>
            <div class="badge-cluster">
              ${renderCourseTypeBadge(course.courseType)}
              ${renderCourseRoleBadge(course.membershipRole)}
              <span class="status-tag">${escapeHtml(formatMemberCount(course.memberCount))}</span>
            </div>
          </div>
          ${course.description ? `<p class="record-desc">${escapeHtml(course.description)}</p>` : ''}
          <div class="record-meta-row">
            <div class="inline-actions">
              ${joinCodeBlock}
              ${course.lecturer ? `<span class="field-hint">Dosen: ${escapeHtml(course.lecturer)}</span>` : ''}
            </div>
            <div class="row-actions">
              <a href="course-detail.html?id=${encodeURIComponent(course.id)}" class="btn-edu btn-edu-sm">Detail</a>
              <a href="task-form.html?course_id=${encodeURIComponent(course.id)}" class="btn-edu btn-edu-sm btn-edu-primary">Tugas Baru</a>
              <button
                type="button"
                class="btn-edu btn-edu-sm btn-edu-danger"
                data-leave-course="${escapeHtml(course.id)}"
                ${ownerBlocked ? 'disabled title="Pemilik tidak dapat keluar selama masih ada anggota aktif lain."' : ''}
              >
                Keluar
              </button>
            </div>
          </div>
        </li>
      `;
    })
    .join('');

  return `
    <section class="sheet" aria-label="Mata kuliah yang diikuti">
      <div class="sheet-header">
        <h2>Mata Kuliah Diikuti (${state.myCourses.length})</h2>
        <button type="button" class="btn-edu btn-edu-sm btn-edu-quiet" id="refresh-my-courses">
          Perbarui Mata Kuliah
        </button>
      </div>
      <ul class="record-list">${rows}</ul>
    </section>
  `;
}

function renderBrowseTab() {
  const query = state.catalogQuery.trim().toLowerCase();
  const filtered = query
    ? state.catalogCourses.filter((c) => {
        const hay = `${c.courseCode} ${c.courseName} ${c.description} ${c.lecturer}`.toLowerCase();
        return hay.includes(query);
      })
    : state.catalogCourses;

  let bodyHtml = '';
  if (state.loadingCatalog) {
    bodyHtml = renderLoadingBlock('Memuat katalog mata kuliah dari /api/courses.php...');
  } else if (state.catalogError) {
    bodyHtml = renderErrorBlock({
      title: 'Gagal memuat katalog mata kuliah',
      message: state.catalogError,
      retryId: 'retry-catalog-courses',
    });
  } else if (state.catalogCourses.length === 0) {
    bodyHtml = `
      <div class="state-box">
        <p class="state-title">Belum ada mata kuliah katalog yang dipublikasikan</p>
        <p class="state-copy">
          Katalog diisi oleh pengelola aplikasi melalui MongoDB. Anda dapat membuat mata kuliah kustom untuk kelompok belajar sekarang.
        </p>
        <div class="inline-actions">
          <button type="button" class="btn-edu btn-edu-primary btn-edu-sm" data-switch-tab="create">Buat Mata Kuliah Kustom</button>
          <button type="button" class="btn-edu btn-edu-sm" id="refresh-catalog-empty">Perbarui Mata Kuliah</button>
        </div>
      </div>
    `;
  } else if (filtered.length === 0) {
    bodyHtml = renderEmptyBlock({
      title: 'Tidak ada mata kuliah yang cocok',
      description: 'Coba kata kunci atau kode mata kuliah lain, atau kosongkan kolom pencarian.',
      actionLabel: 'Hapus Pencarian',
      actionButtonId: 'clear-catalog-search',
    });
  } else {
    const items = filtered
      .map((course) => {
        const metaParts = [
          course.lecturer ? `Dosen: ${course.lecturer}` : '',
          course.semester ? `Semester: ${course.semester}` : '',
          course.credits ? `${course.credits} SKS` : '',
        ].filter(Boolean);

        const actionBtn = course.isEnrolled
          ? `<a href="task-form.html?course_id=${encodeURIComponent(course.id)}" class="btn-edu btn-edu-sm">Buat Tugas</a>`
          : `<button type="button" class="btn-edu btn-edu-sm btn-edu-primary" data-enroll-course="${escapeHtml(course.id)}" ${state.enrollingId === course.id ? 'disabled' : ''}>${state.enrollingId === course.id ? 'Mengambil...' : 'Ambil'}</button>`;

        return `
          <li class="record-item">
            <div class="record-top">
              <div class="course-title-row">
                <span class="course-code-tag">${escapeHtml(course.courseCode)}</span>
                <a href="course-detail.html?id=${encodeURIComponent(course.id)}" class="record-title-link">
                  ${escapeHtml(course.courseName)}
                </a>
              </div>
              <div class="badge-cluster">
                ${renderCourseTypeBadge('catalog')}
                <span class="status-tag">${escapeHtml(formatMemberCount(course.memberCount))}</span>
                ${course.isEnrolled ? '<span class="status-tag status-tag-done">Terdaftar</span>' : ''}
              </div>
            </div>
            ${course.description ? `<p class="record-desc">${escapeHtml(course.description)}</p>` : ''}
            <div class="record-meta-row">
              <span class="field-hint">${escapeHtml(metaParts.join(' | ') || 'Mata kuliah katalog')}</span>
              <div class="row-actions">
                <a href="course-detail.html?id=${encodeURIComponent(course.id)}" class="btn-edu btn-edu-sm">Detail</a>
                ${actionBtn}
              </div>
            </div>
          </li>
        `;
      })
      .join('');

    bodyHtml = `
      <section class="sheet" aria-label="Katalog mata kuliah">
        <div class="sheet-header">
          <h2>Katalog Tersedia (${filtered.length} dari ${state.catalogCourses.length})</h2>
          <button type="button" class="btn-edu btn-edu-sm btn-edu-quiet" id="refresh-catalog-btn">
            Perbarui Mata Kuliah
          </button>
        </div>
        <ul class="record-list">${items}</ul>
      </section>
    `;
  }

  return `
    <search aria-label="Cari mata kuliah katalog" class="mb-3 d-block">
      <div class="sheet sheet-padded">
        <label for="catalog-search-input" class="form-label">Cari Mata Kuliah Katalog</label>
        <input
          id="catalog-search-input"
          type="search"
          class="form-control"
          placeholder="Cari berdasarkan kode, nama mata kuliah, dosen, atau deskripsi..."
          value="${escapeHtml(state.catalogQuery)}"
        />
      </div>
    </search>
    ${bodyHtml}
  `;
}

function renderCreateTab() {
  const createdBanner = state.createdCourse
    ? `
      <div class="banner banner-success mb-3" role="status">
        <div class="banner-stack">
          <span>
            Mata kuliah <strong>${escapeHtml(state.createdCourse.courseCode)}</strong> (${escapeHtml(state.createdCourse.courseName)}) berhasil dibuat. Bagikan kode undangan ini kepada teman sekelas:
          </span>
          <div class="inline-actions">
            <div class="join-code-box">
              <span class="join-code-value">${escapeHtml(state.createdCourse.joinCode)}</span>
              <button type="button" class="btn-edu btn-edu-sm" data-copy-code="${escapeHtml(state.createdCourse.joinCode)}">
                ${state.copiedCode === state.createdCourse.joinCode ? 'Tersalin' : 'Salin Kode'}
              </button>
            </div>
            <a href="course-detail.html?id=${encodeURIComponent(state.createdCourse.id)}" class="btn-edu btn-edu-sm">Buka Detail</a>
            <a href="task-form.html?course_id=${encodeURIComponent(state.createdCourse.id)}" class="btn-edu btn-edu-sm btn-edu-primary">Buat Tugas</a>
          </div>
        </div>
      </div>`
    : '';

  return `
    <section class="sheet sheet-padded" aria-labelledby="create-course-heading">
      <div class="mb-3">
        <h2 id="create-course-heading">Buat Mata Kuliah Kustom</h2>
        <p class="page-lead">
          Buat mata kuliah untuk belajar bersama teman dan bagikan kode undangan uniknya. Anda otomatis terdaftar sebagai pemilik.
        </p>
      </div>

      ${state.createError ? `<div class="mb-3">${renderNoticeBanner({ variant: 'error', message: state.createError })}</div>` : ''}
      ${createdBanner}

      <form id="create-course-form" class="d-flex flex-column gap-3" novalidate>
        <div class="row g-3">
          <div class="col-12 col-md-5">
            <label for="custom-course-code" class="form-label">
              Kode Mata Kuliah<span class="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="custom-course-code"
              name="course_code"
              type="text"
              class="form-control mono"
              maxlength="20"
              autocorrect="off"
              autocapitalize="characters"
              spellcheck="false"
              enterkeyhint="next"
              placeholder="Contoh: IF301-SG"
              aria-describedby="course-code-hint"
              required
              ${state.creating ? 'disabled' : ''}
            />
            <div id="course-code-hint" class="field-hint mt-1">
              2 sampai 20 karakter (huruf, angka, tanda hubung, atau garis bawah).
            </div>
          </div>

          <div class="col-12 col-md-7">
            <label for="custom-course-name" class="form-label">
              Nama Mata Kuliah<span class="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="custom-course-name"
              name="course_name"
              type="text"
              class="form-control"
              maxlength="120"
              enterkeyhint="next"
              placeholder="Contoh: Kelompok Belajar Sistem Terdistribusi"
              required
              ${state.creating ? 'disabled' : ''}
            />
          </div>
        </div>

        <div>
          <label for="custom-course-desc" class="form-label">Deskripsi</label>
          <textarea
            id="custom-course-desc"
            name="description"
            class="form-control"
            rows="3"
            maxlength="1000"
            placeholder="Ringkasan topik atau tujuan belajar bersama (opsional)..."
            ${state.creating ? 'disabled' : ''}
          ></textarea>
        </div>

        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label for="custom-course-lecturer" class="form-label">Dosen Pengampu (opsional)</label>
            <input
              id="custom-course-lecturer"
              name="lecturer"
              type="text"
              class="form-control"
              maxlength="100"
              placeholder="Nama dosen jika ada"
              ${state.creating ? 'disabled' : ''}
            />
          </div>
          <div class="col-12 col-md-6">
            <label for="custom-course-semester" class="form-label">Semester (opsional)</label>
            <input
              id="custom-course-semester"
              name="semester"
              type="text"
              class="form-control"
              maxlength="50"
              placeholder="Contoh: Ganjil 2026"
              ${state.creating ? 'disabled' : ''}
            />
          </div>
        </div>

        <div>
          <button type="submit" class="btn-edu btn-edu-primary" ${state.creating ? 'disabled' : ''}>
            ${state.creating ? 'Membuat mata kuliah...' : 'Buat Mata Kuliah Kustom'}
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderJoinTab() {
  const joinedBanner = state.joinedCourse
    ? `
      <div class="banner banner-success mb-3" role="status">
        <div class="banner-stack">
          <span>
            Anda berhasil bergabung ke <strong>${escapeHtml(state.joinedCourse.courseCode)}</strong> (${escapeHtml(state.joinedCourse.courseName)}).
          </span>
          <div class="inline-actions">
            <a href="course-detail.html?id=${encodeURIComponent(state.joinedCourse.id)}" class="btn-edu btn-edu-sm">Buka Detail</a>
            <a href="task-form.html?course_id=${encodeURIComponent(state.joinedCourse.id)}" class="btn-edu btn-edu-sm btn-edu-primary">Buat Tugas</a>
          </div>
        </div>
      </div>`
    : '';

  return `
    <section class="sheet sheet-padded" aria-labelledby="join-course-heading">
      <div class="mb-3">
        <h2 id="join-course-heading">Gabung dengan Kode Undangan</h2>
        <p class="page-lead">
          Masukkan kode undangan yang dibagikan oleh pemilik mata kuliah kustom untuk bergabung sebagai mahasiswa.
        </p>
      </div>

      ${state.joinError ? `<div class="mb-3">${renderNoticeBanner({ variant: 'error', message: state.joinError })}</div>` : ''}
      ${joinedBanner}

      <form id="join-course-form" class="d-flex flex-column gap-3" novalidate>
        <div style="max-width: 24rem;">
          <label for="join-code-input" class="form-label">
            Kode Undangan<span class="field-required" aria-hidden="true">*</span>
          </label>
          <input
            id="join-code-input"
            name="join_code"
            type="text"
            class="form-control mono"
            maxlength="24"
            autocorrect="off"
            autocapitalize="characters"
            spellcheck="false"
            enterkeyhint="done"
            placeholder="Contoh: K7M9P2XR"
            aria-describedby="join-code-hint"
            required
            ${state.joining ? 'disabled' : ''}
          />
          <div id="join-code-hint" class="field-hint mt-1">
            Huruf besar atau kecil tidak berpengaruh; spasi akan diabaikan otomatis.
          </div>
        </div>

        <div>
          <button type="submit" class="btn-edu btn-edu-primary" ${state.joining ? 'disabled' : ''}>
            ${state.joining ? 'Bergabung...' : 'Gabung Mata Kuliah'}
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderActivePanel() {
  const tab = getActiveTab();
  let html = '';
  if (tab === 'browse') html = renderBrowseTab();
  else if (tab === 'create') html = renderCreateTab();
  else if (tab === 'join') html = renderJoinTab();
  else html = renderMyTab();

  panelRootEl.innerHTML = `<section role="tabpanel" aria-labelledby="courses-tab-${tab}">${html}</section>`;
  bindPanelEvents(tab);
}

function bindPanelEvents(tab) {
  panelRootEl.querySelectorAll('[data-switch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.switchTab));
  });

  panelRootEl.querySelectorAll('[data-copy-code]').forEach((btn) => {
    btn.addEventListener('click', () => copyJoinCode(btn.dataset.copyCode));
  });

  if (tab === 'my') {
    document.getElementById('retry-my-courses')?.addEventListener('click', loadMyCourses);
    document.getElementById('refresh-my-courses')?.addEventListener('click', refreshAll);

    panelRootEl.querySelectorAll('[data-leave-course]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const course = state.myCourses.find((c) => c.id === btn.dataset.leaveCourse);
        if (!course) return;
        const isSoleOwner =
          course.courseType === 'custom' && course.membershipRole === 'owner';

        showConfirmDialog({
          title: 'Keluar dari Mata Kuliah',
          description: isSoleOwner
            ? `Keluar dari "${course.courseCode} - ${course.courseName}"? Karena Anda satu-satunya anggota dan pemilik, keluar akan menonaktifkan mata kuliah kustom ini.`
            : `Keluar dari "${course.courseCode} - ${course.courseName}"? Anda tidak dapat membuat tugas baru pada mata kuliah ini kecuali bergabung kembali.`,
          confirmLabel: 'Keluar Mata Kuliah',
          danger: true,
          onConfirm: async () => {
            try {
              const res = await leaveCourse(course.id);
              showAlert(res.message, 'success');
              await refreshAll();
            } catch (err) {
              showAlert(err?.message || 'Gagal keluar dari mata kuliah.', 'error');
            }
          },
        });
      });
    });
  }

  if (tab === 'browse') {
    const searchInput = document.getElementById('catalog-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (event) => {
        state.catalogQuery = event.target.value;
        const pos = event.target.selectionStart;
        renderActivePanel();
        const refreshed = document.getElementById('catalog-search-input');
        if (refreshed) {
          refreshed.focus();
          if (typeof pos === 'number') refreshed.setSelectionRange(pos, pos);
        }
      });
    }

    document.getElementById('retry-catalog-courses')?.addEventListener('click', loadCatalog);
    document.getElementById('refresh-catalog-btn')?.addEventListener('click', loadCatalog);
    document.getElementById('refresh-catalog-empty')?.addEventListener('click', loadCatalog);
    document.getElementById('clear-catalog-search')?.addEventListener('click', () => {
      state.catalogQuery = '';
      renderActivePanel();
    });

    panelRootEl.querySelectorAll('[data-enroll-course]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const courseId = btn.dataset.enrollCourse;
        state.enrollingId = courseId;
        showAlert('');
        renderActivePanel();
        try {
          const res = await enrollInCourse(courseId);
          showAlert(res.message, 'success');
          await refreshAll();
        } catch (err) {
          showAlert(err?.message || 'Gagal mengambil mata kuliah.', 'error');
        } finally {
          state.enrollingId = '';
          renderActivePanel();
        }
      });
    });
  }

  if (tab === 'create') {
    const form = document.getElementById('create-course-form');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      state.createError = '';
      state.createdCourse = null;

      const code = form.elements.course_code.value.trim().toUpperCase();
      const name = form.elements.course_name.value.trim();
      const description = form.elements.description.value.trim();
      const lecturer = form.elements.lecturer.value.trim();
      const semester = form.elements.semester.value.trim();

      if (code.length < 2 || code.length > 20) {
        state.createError = 'Kode mata kuliah wajib diisi (2 sampai 20 karakter).';
        renderActivePanel();
        return;
      }
      if (name.length < 3 || name.length > 120) {
        state.createError = 'Nama mata kuliah wajib diisi (3 sampai 120 karakter).';
        renderActivePanel();
        return;
      }

      const payload = { course_code: code, course_name: name, description };
      if (lecturer) payload.lecturer = lecturer;
      if (semester) payload.semester = semester;

      state.creating = true;
      renderActivePanel();
      try {
        const res = await createCustomCourse(payload);
        state.createdCourse = res.course;
        showAlert(res.message, 'success');
        await loadMyCourses();
      } catch (err) {
        state.createError = err?.message || 'Gagal membuat mata kuliah kustom.';
      } finally {
        state.creating = false;
        renderActivePanel();
      }
    });
  }

  if (tab === 'join') {
    const form = document.getElementById('join-course-form');
    form?.addEventListener('submit', async (event) => {
      event.preventDefault();
      state.joinError = '';
      state.joinedCourse = null;

      const code = form.elements.join_code.value.trim().toUpperCase();
      if (code.length < 6) {
        state.joinError = 'Masukkan kode undangan yang valid (minimal 6 karakter).';
        renderActivePanel();
        return;
      }

      state.joining = true;
      renderActivePanel();
      try {
        const res = await joinCourseByCode(code);
        state.joinedCourse = res.course;
        showAlert(res.message, 'success');
        await loadMyCourses();
      } catch (err) {
        state.joinError = err?.message || 'Gagal bergabung dengan kode undangan tersebut.';
      } finally {
        state.joining = false;
        renderActivePanel();
      }
    });
  }
}

function bindTablistEvents() {
  const buttons = Array.from(tablistEl.querySelectorAll('[role="tab"]'));
  buttons.forEach((btn, idx) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    btn.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight') next = (idx + 1) % buttons.length;
      else if (event.key === 'ArrowLeft') next = (idx - 1 + buttons.length) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;

      if (next !== null) {
        event.preventDefault();
        buttons[next].focus();
      }
    });
  });

  window.addEventListener('popstate', () => {
    syncTabButtons();
    renderActivePanel();
  });
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({ activeNav: 'courses', user });

  const flash = consumeFlashMessage();
  if (flash?.message) {
    showAlert(flash.message, flash.variant || 'success');
  }

  bindTablistEvents();
  syncTabButtons();
  await refreshAll();
}

init();
