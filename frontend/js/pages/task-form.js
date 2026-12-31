import { requireAuth, setFlashMessage } from '../core/auth.js';
import { formatCourseLabel, toJakartaDateTimeLocalValue } from '../core/bson.js';
import { isValidObjectId } from '../core/validation.js';
import { fetchCatalogCourses, fetchMyCourses } from '../services/courses.js';
import {
  createTask,
  fetchTaskDetail,
  fetchTasks,
  updateTask,
} from '../services/tasks.js';
import {
  renderErrorBlock,
  renderLoadingBlock,
  renderNoticeBanner,
  renderTaskStatusBadge,
  renderTaskTypeBadge,
} from '../ui/components.js';
import { escapeHtml, getQueryParam, setDocumentTitle } from '../ui/dom.js';
import { renderAppShell } from '../ui/layout.js';

const rootEl = document.getElementById('task-form-root');

const editId = getQueryParam('id').trim();
const isEdit = Boolean(editId);
const preselectedCourseId = getQueryParam('course_id').trim();

const state = {
  user: null,
  existingTask: null,
  knownTasks: [],
  courses: [],
  loadingCourses: true,
  coursesError: '',
  submitError: '',
  submitting: false,
  form: {
    task_type: 'individual',
    title: '',
    description: '',
    priority: 'medium',
    deadline: '',
    course_id: isValidObjectId(preselectedCourseId) ? preselectedCourseId : '',
    project_id: '',
    parent_task_id: '',
    assigned_to: '',
  },
};

function renderCourseFieldHtml() {
  if (state.loadingCourses) {
    return '<div class="banner" role="status" aria-busy="true"><span>Memuat mata kuliah yang Anda ikuti...</span></div>';
  }
  if (state.coursesError) {
    return `
      <div class="banner banner-error" role="alert">
        <span>${escapeHtml(state.coursesError)}</span>
        <button type="button" class="btn-edu btn-edu-sm" id="btn-retry-courses">Coba Lagi</button>
      </div>
    `;
  }
  if (state.courses.length === 0) {
    return `
      <div class="banner banner-warn" role="status">
        <div class="banner-stack">
          <span>
            Anda belum mengikuti mata kuliah apa pun. Jelajahi katalog, buat mata kuliah kustom, atau gabung dengan kode undangan sebelum membuat tugas.
          </span>
          <div class="inline-actions">
            <a href="courses.html?tab=browse" class="btn-edu btn-edu-sm btn-edu-primary">Jelajahi Katalog</a>
            <a href="courses.html?tab=create" class="btn-edu btn-edu-sm">Buat Mata Kuliah Kustom</a>
            <a href="courses.html?tab=join" class="btn-edu btn-edu-sm">Gabung dengan Kode</a>
            <button type="button" class="btn-edu btn-edu-sm btn-edu-quiet" id="btn-refresh-courses-empty">Perbarui Mata Kuliah</button>
          </div>
        </div>
      </div>
    `;
  }

  const options = state.courses
    .map(
      (c) =>
        `<option value="${escapeHtml(c.id)}" ${state.form.course_id === c.id ? 'selected' : ''}>${escapeHtml(formatCourseLabel(c))}</option>`
    )
    .join('');

  return `
    <div id="course-select-hint" class="field-hint mb-1">
      Hanya mata kuliah yang Anda ikuti yang muncul di sini. Butuh mata kuliah lain?
      <a href="courses.html?tab=browse">Jelajahi Katalog</a> atau
      <a href="courses.html?tab=create">Buat Mata Kuliah Kustom</a>.
    </div>
    <select
      id="task-course-id"
      name="course_id"
      class="form-select"
      aria-describedby="course-select-hint"
      required
      ${state.submitting ? 'disabled' : ''}
    >
      <option value="">Pilih mata kuliah...</option>
      ${options}
    </select>
  `;
}

function renderGroupFieldsHtml() {
  const isGroup =
    !isEdit && (state.form.task_type === 'group_main' || state.form.task_type === 'group_subtask');
  if (!isGroup) return '';

  const knownProjectIds = Array.from(
    new Set(state.knownTasks.map((t) => t.projectId).filter((pid) => isValidObjectId(pid)))
  );
  const knownGroupMainTasks = state.knownTasks.filter(
    (t) => t.taskType === 'group_main' && isValidObjectId(t.id)
  );

  const projectChips = knownProjectIds.length
    ? `<div class="chip-row">${knownProjectIds
        .map(
          (pid) =>
            `<button type="button" class="chip-btn" data-fill-field="project_id" data-fill-val="${escapeHtml(pid)}">Gunakan proyek: ${escapeHtml(pid)}</button>`
        )
        .join('')}</div>`
    : '';

  const subtaskFields =
    state.form.task_type === 'group_subtask'
      ? `
        <div class="row g-3 mt-1">
          <div class="col-12 col-md-6">
            <label for="task-parent-id" class="form-label">
              ID Tugas Utama Kelompok<span class="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="task-parent-id"
              name="parent_task_id"
              type="text"
              class="form-control mono"
              maxlength="24"
              placeholder="ObjectId 24 karakter tugas group_main"
              value="${escapeHtml(state.form.parent_task_id)}"
              required
              ${state.submitting ? 'disabled' : ''}
            />
            ${
              knownGroupMainTasks.length
                ? `<div class="chip-row">${knownGroupMainTasks
                    .map(
                      (gt) =>
                        `<button type="button" class="chip-btn" data-fill-field="parent_task_id" data-fill-val="${escapeHtml(gt.id)}">${escapeHtml(gt.title.slice(0, 24))} (${escapeHtml(gt.id.slice(-6))})</button>`
                    )
                    .join('')}</div>`
                : ''
            }
          </div>

          <div class="col-12 col-md-6">
            <label for="task-assigned-to" class="form-label">
              ID Pengguna Ditugaskan<span class="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="task-assigned-to"
              name="assigned_to"
              type="text"
              class="form-control mono"
              maxlength="24"
              placeholder="ObjectId 24 karakter pengguna"
              value="${escapeHtml(state.form.assigned_to)}"
              required
              ${state.submitting ? 'disabled' : ''}
            />
            ${
              isValidObjectId(state.user?.id || '')
                ? `<div class="chip-row"><button type="button" class="chip-btn" data-fill-field="assigned_to" data-fill-val="${escapeHtml(state.user.id)}">Tugaskan ke akun saya (${escapeHtml(state.user.id)})</button></div>`
                : ''
            }
          </div>
        </div>`
      : '';

  return `
    <div class="d-flex flex-column gap-3">
      ${renderNoticeBanner({
        variant: 'warn',
        message:
          'Aturan backend: tugas kelompok memerlukan project_id yang sudah ada dan hanya tampil di daftar tugas jika akun Anda berstatus aktif pada collection project_members.',
      })}

      <div>
        <label for="task-project-id" class="form-label">
          ID Proyek (MongoDB ObjectId)<span class="field-required" aria-hidden="true">*</span>
        </label>
        <input
          id="task-project-id"
          name="project_id"
          type="text"
          class="form-control mono"
          maxlength="24"
          placeholder="ObjectId 24 karakter dari collection projects"
          value="${escapeHtml(state.form.project_id)}"
          required
          ${state.submitting ? 'disabled' : ''}
        />
        ${projectChips}
      </div>

      ${subtaskFields}
    </div>
  `;
}

function renderFormPage() {
  const cancelHref = isEdit ? `task-detail.html?id=${encodeURIComponent(editId)}` : 'tasks.html';
  const createBlocked =
    !isEdit && (state.loadingCourses || Boolean(state.coursesError) || state.courses.length === 0);

  let existingCourseLabel = '';
  if (isEdit && state.existingTask?.courseId) {
    const matched = state.courses.find((c) => c.id === state.existingTask.courseId);
    existingCourseLabel = matched ? formatCourseLabel(matched) : '';
  }

  rootEl.innerHTML = `
    <div class="page-header">
      <div class="page-header-copy">
        <h1>${isEdit ? 'Ubah Tugas' : 'Buat Tugas Baru'}</h1>
        <p class="page-lead">
          ${
            isEdit
              ? 'Perbarui judul, deskripsi, prioritas, atau tenggat waktu tugas ini.'
              : 'Tambahkan tugas kuliah individu atau kelompok baru ke EduTrack Hub.'
          }
        </p>
      </div>
      <div class="page-actions">
        <a href="${cancelHref}" class="btn-edu">Batal</a>
      </div>
    </div>

    <section class="sheet sheet-padded" aria-label="${isEdit ? 'Formulir ubah tugas' : 'Formulir buat tugas'}">
      <div class="d-flex flex-column gap-3">
        ${
          isEdit && state.existingTask
            ? `
              <div class="banner">
                <div class="badge-cluster">
                  ${renderTaskTypeBadge(state.existingTask.taskType)}
                  ${renderTaskStatusBadge(state.existingTask.status)}
                  ${existingCourseLabel ? `<span class="field-hint">Mata kuliah: ${escapeHtml(existingCourseLabel)}</span>` : ''}
                </div>
                <span class="field-hint">Status tugas otomatis menjadi Selesai saat berkas jawaban dikumpulkan.</span>
              </div>`
            : ''
        }

        ${state.submitError ? renderNoticeBanner({ variant: 'error', message: state.submitError }) : ''}

        <form id="task-editor-form" class="d-flex flex-column gap-3" novalidate>
          <div>
            <label for="task-title" class="form-label">
              Judul Tugas<span class="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              class="form-control"
              maxlength="150"
              placeholder="Contoh: Laporan Praktikum Normalisasi Basis Data"
              value="${escapeHtml(state.form.title)}"
              required
              ${state.submitting ? 'disabled' : ''}
            />
          </div>

          ${
            !isEdit
              ? `
                <div>
                  <div class="field-label-row">
                    <label for="task-course-id" class="form-label">
                      Mata Kuliah<span class="field-required" aria-hidden="true">*</span>
                    </label>
                    <button
                      type="button"
                      class="btn-edu btn-edu-sm btn-edu-quiet"
                      id="btn-refresh-courses"
                      ${state.loadingCourses || state.submitting ? 'disabled' : ''}
                    >
                      ${state.loadingCourses ? 'Memperbarui...' : 'Perbarui Mata Kuliah'}
                    </button>
                  </div>
                  ${renderCourseFieldHtml()}
                </div>`
              : ''
          }

          <div class="row g-3">
            ${
              !isEdit
                ? `
                  <div class="col-12 col-md-4">
                    <label for="task-type" class="form-label">
                      Kategori Tugas<span class="field-required" aria-hidden="true">*</span>
                    </label>
                    <select id="task-type" name="task_type" class="form-select" ${state.submitting ? 'disabled' : ''}>
                      <option value="individual" ${state.form.task_type === 'individual' ? 'selected' : ''}>Tugas Individu</option>
                      <option value="group_main" ${state.form.task_type === 'group_main' ? 'selected' : ''}>Tugas Utama Kelompok</option>
                      <option value="group_subtask" ${state.form.task_type === 'group_subtask' ? 'selected' : ''}>Subtugas Kelompok</option>
                    </select>
                  </div>`
                : ''
            }

            <div class="col-12 ${isEdit ? 'col-md-6' : 'col-md-4'}">
              <label for="task-priority" class="form-label">
                Prioritas<span class="field-required" aria-hidden="true">*</span>
              </label>
              <select id="task-priority" name="priority" class="form-select" ${state.submitting ? 'disabled' : ''}>
                <option value="low" ${state.form.priority === 'low' ? 'selected' : ''}>Rendah</option>
                <option value="medium" ${state.form.priority === 'medium' ? 'selected' : ''}>Sedang</option>
                <option value="high" ${state.form.priority === 'high' ? 'selected' : ''}>Tinggi</option>
              </select>
            </div>

            <div class="col-12 ${isEdit ? 'col-md-6' : 'col-md-4'}">
              <div class="field-label-row">
                <label for="task-deadline" class="form-label">Tenggat Waktu (WIB)</label>
                ${
                  state.form.deadline
                    ? `<button type="button" class="btn-edu btn-edu-sm btn-edu-quiet" id="btn-clear-deadline" ${state.submitting ? 'disabled' : ''}>Hapus tenggat</button>`
                    : ''
                }
              </div>
              <input
                id="task-deadline"
                name="deadline"
                type="datetime-local"
                class="form-control"
                value="${escapeHtml(state.form.deadline)}"
                ${state.submitting ? 'disabled' : ''}
              />
            </div>
          </div>

          ${renderGroupFieldsHtml()}

          <div>
            <label for="task-description" class="form-label">Deskripsi dan Petunjuk</label>
            <textarea
              id="task-description"
              name="description"
              class="form-control"
              rows="4"
              placeholder="Catat ketentuan pengumpulan, rubrik penilaian, atau rincian tugas..."
              ${state.submitting ? 'disabled' : ''}
            >${escapeHtml(state.form.description)}</textarea>
          </div>

          <div class="inline-actions">
            <button
              type="submit"
              class="btn-edu btn-edu-primary"
              ${state.submitting || createBlocked ? 'disabled' : ''}
            >
              ${
                state.submitting
                  ? isEdit
                    ? 'Menyimpan perubahan...'
                    : 'Membuat tugas...'
                  : isEdit
                  ? 'Simpan Perubahan'
                  : 'Buat Tugas'
              }
            </button>
            <a href="${cancelHref}" class="btn-edu">Batal</a>
          </div>
        </form>
      </div>
    </section>
  `;

  bindFormEvents();
}

function captureCurrentInputs() {
  const form = document.getElementById('task-editor-form');
  if (!form) return;
  if (form.elements.title) state.form.title = form.elements.title.value;
  if (form.elements.description) state.form.description = form.elements.description.value;
  if (form.elements.priority) state.form.priority = form.elements.priority.value;
  if (form.elements.deadline) state.form.deadline = form.elements.deadline.value;
  if (form.elements.course_id) state.form.course_id = form.elements.course_id.value;
  if (form.elements.task_type) state.form.task_type = form.elements.task_type.value;
  if (form.elements.project_id) state.form.project_id = form.elements.project_id.value;
  if (form.elements.parent_task_id) state.form.parent_task_id = form.elements.parent_task_id.value;
  if (form.elements.assigned_to) state.form.assigned_to = form.elements.assigned_to.value;
}

function validateForm() {
  const title = state.form.title.trim();
  if (!title) return 'Judul tugas wajib diisi.';
  if (title.length > 150) return 'Judul tugas maksimal 150 karakter.';
  if (!['low', 'medium', 'high'].includes(state.form.priority)) {
    return 'Pilih prioritas tugas yang valid.';
  }

  if (!isEdit) {
    if (!['individual', 'group_main', 'group_subtask'].includes(state.form.task_type)) {
      return 'Pilih kategori tugas yang valid.';
    }
    if (!state.form.course_id || !isValidObjectId(state.form.course_id)) {
      return 'Pilih mata kuliah yang Anda ikuti sebelum membuat tugas.';
    }
    if (
      (state.form.task_type === 'group_main' || state.form.task_type === 'group_subtask') &&
      !isValidObjectId(state.form.project_id)
    ) {
      return 'ID Proyek wajib diisi dengan format ObjectId 24 karakter untuk tugas kelompok.';
    }
    if (state.form.task_type === 'group_subtask') {
      if (!isValidObjectId(state.form.parent_task_id)) {
        return 'ID Tugas Utama Kelompok wajib berupa ObjectId 24 karakter yang valid.';
      }
      if (!isValidObjectId(state.form.assigned_to)) {
        return 'ID Pengguna Ditugaskan wajib berupa ObjectId 24 karakter yang valid.';
      }
    }
  }

  return '';
}

function bindFormEvents() {
  const form = document.getElementById('task-editor-form');
  if (!form) return;

  document.getElementById('btn-refresh-courses')?.addEventListener('click', () => {
    captureCurrentInputs();
    loadCourses();
  });
  document.getElementById('btn-retry-courses')?.addEventListener('click', () => {
    captureCurrentInputs();
    loadCourses();
  });
  document.getElementById('btn-refresh-courses-empty')?.addEventListener('click', () => {
    captureCurrentInputs();
    loadCourses();
  });

  document.getElementById('btn-clear-deadline')?.addEventListener('click', () => {
    captureCurrentInputs();
    state.form.deadline = '';
    renderFormPage();
  });

  form.elements.task_type?.addEventListener('change', () => {
    captureCurrentInputs();
    renderFormPage();
  });

  form.elements.deadline?.addEventListener('change', () => {
    captureCurrentInputs();
    renderFormPage();
  });

  rootEl.querySelectorAll('[data-fill-field]').forEach((btn) => {
    btn.addEventListener('click', () => {
      captureCurrentInputs();
      state.form[btn.dataset.fillField] = btn.dataset.fillVal;
      renderFormPage();
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    captureCurrentInputs();
    state.submitError = '';

    const errMsg = validateForm();
    if (errMsg) {
      state.submitError = errMsg;
      renderFormPage();
      return;
    }

    state.submitting = true;
    renderFormPage();

    try {
      if (isEdit) {
        await updateTask(editId, {
          title: state.form.title.trim(),
          description: state.form.description.trim(),
          priority: state.form.priority,
          deadline: state.form.deadline ? state.form.deadline : null,
        });
        setFlashMessage('Detail tugas berhasil diperbarui.', 'success');
        window.location.replace(`task-detail.html?id=${encodeURIComponent(editId)}`);
        return;
      }

      const payload = {
        task_type: state.form.task_type,
        title: state.form.title.trim(),
        description: state.form.description.trim(),
        course_id: state.form.course_id.trim(),
        priority: state.form.priority,
        deadline: state.form.deadline ? state.form.deadline : null,
      };

      if (state.form.task_type === 'group_main' || state.form.task_type === 'group_subtask') {
        payload.project_id = state.form.project_id.trim();
      }
      if (state.form.task_type === 'group_subtask') {
        payload.parent_task_id = state.form.parent_task_id.trim();
        payload.assigned_to = state.form.assigned_to.trim();
      }

      const created = await createTask(payload);
      const createdId = created?.task_id;

      if (state.form.task_type === 'individual' && createdId) {
        setFlashMessage('Tugas berhasil dibuat.', 'success');
        window.location.replace(`task-detail.html?id=${encodeURIComponent(createdId)}`);
      } else {
        setFlashMessage(
          createdId
            ? `Tugas kelompok berhasil dibuat (ID: ${createdId}). Tugas kelompok akan tampil jika akun Anda terdaftar aktif pada project_members.`
            : 'Tugas kelompok berhasil dibuat.',
          'success'
        );
        window.location.replace('tasks.html');
      }
    } catch (err) {
      state.submitError =
        err?.message ||
        (isEdit
          ? 'Gagal memperbarui tugas. Pastikan Anda memiliki izin mengubah tugas ini.'
          : 'Gagal membuat tugas baru.');
      state.submitting = false;
      renderFormPage();
    }
  });
}

async function loadCourses() {
  state.loadingCourses = true;
  state.coursesError = '';
  renderFormPage();

  try {
    if (isEdit) {
      const [mine, catalog] = await Promise.all([
        fetchMyCourses().catch(() => []),
        fetchCatalogCourses().catch(() => []),
      ]);
      const merged = new Map();
      for (const item of [...catalog, ...mine]) {
        merged.set(item.id, item);
      }
      state.courses = Array.from(merged.values());
    } else {
      const list = await fetchMyCourses();
      state.courses = list;
      if (state.form.course_id && !list.some((item) => item.id === state.form.course_id)) {
        state.form.course_id = '';
      }
      if (
        !state.form.course_id &&
        isValidObjectId(preselectedCourseId) &&
        list.some((item) => item.id === preselectedCourseId)
      ) {
        state.form.course_id = preselectedCourseId;
      }
    }
  } catch (err) {
    state.courses = [];
    state.coursesError =
      err?.message || 'Gagal memuat daftar mata kuliah Anda. Periksa koneksi lalu coba lagi.';
  } finally {
    state.loadingCourses = false;
    renderFormPage();
  }
}

async function init() {
  const user = await requireAuth();
  if (!user) return;
  state.user = user;

  setDocumentTitle(isEdit ? 'Ubah Tugas' : 'Buat Tugas Baru');
  renderAppShell({ activeNav: isEdit ? 'tasks' : 'task-new', user });

  if (isEdit) {
    if (!isValidObjectId(editId)) {
      rootEl.innerHTML = renderErrorBlock({
        title: 'ID tugas tidak valid',
        message: 'Format ID tugas pada URL tidak sesuai.',
      });
      return;
    }

    rootEl.innerHTML = renderLoadingBlock('Memuat data tugas untuk diubah...');
    try {
      const detail = await fetchTaskDetail(editId);
      if (!detail) {
        rootEl.innerHTML = renderErrorBlock({
          title: 'Tugas tidak ditemukan',
          message: 'Tugas tidak tersedia atau Anda tidak memiliki izin untuk mengubahnya.',
        });
        return;
      }

      state.existingTask = detail;
      state.form = {
        ...state.form,
        task_type: detail.taskType,
        title: detail.title,
        description: detail.description,
        priority: detail.priority,
        deadline: toJakartaDateTimeLocalValue(detail.deadline),
        course_id: detail.courseId,
        project_id: detail.projectId,
        parent_task_id: detail.parentTaskId,
        assigned_to: detail.assignedTo,
      };
    } catch (err) {
      rootEl.innerHTML = renderErrorBlock({
        title: 'Gagal membuka editor tugas',
        message: err?.message || 'Tidak dapat memuat detail tugas.',
      });
      return;
    }
  } else {
    fetchTasks()
      .then((list) => {
        state.knownTasks = list;
      })
      .catch(() => {
        state.knownTasks = [];
      });
  }

  await loadCourses();
}

init();
