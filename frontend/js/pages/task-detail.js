import { consumeFlashMessage, requireAuth, setFlashMessage } from '../core/auth.js';
import { formatBytes, formatCourseLabel, formatDateTime } from '../core/bson.js';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  UPLOAD_ACCEPT_ATTR,
  isValidObjectId,
  validateUploadFile,
} from '../core/validation.js';
import { fetchCatalogCourses, fetchMyCourses } from '../services/courses.js';
import {
  deleteTask,
  downloadSubmissionFile,
  downloadTaskAttachment,
  fetchSubmissionHistory,
  fetchTaskDetail,
  getSubmissionFileDownloadUrl,
  getTaskAttachmentDownloadUrl,
  submitTaskAssignment,
  uploadTaskAttachment,
} from '../services/tasks.js';
import {
  renderDeadlineTag,
  renderEmptyBlock,
  renderErrorBlock,
  renderLoadingBlock,
  renderNoticeBanner,
  renderPriorityBadge,
  renderSubmissionStatusBadge,
  renderTaskStatusBadge,
  renderTaskTypeBadge,
  showConfirmDialog,
} from '../ui/components.js';
import { escapeHtml, getQueryParam, setDocumentTitle } from '../ui/dom.js';
import { bindDismissibleBanners, renderAppShell } from '../ui/layout.js';

const rootEl = document.getElementById('task-detail-root');
bindDismissibleBanners(rootEl);

const taskId = getQueryParam('id').trim();

const state = {
  task: null,
  courseLabel: '',
  submissions: [],
  notice: '',
  actionError: '',
  attachmentError: '',
  uploadingAttachment: false,
  submissionError: '',
  submittingAssignment: false,
  answerText: '',
};

function renderPage() {
  const task = state.task;
  if (!task) return;

  const isIndividual = task.taskType === 'individual';
  const highestVersion = state.submissions.reduce(
    (max, item) => (item.version > max ? item.version : max),
    0
  );
  const nextVersion = highestVersion + 1;

  const attachmentsListHtml =
    task.attachments.length === 0
      ? '<p class="field-hint">Belum ada berkas materi atau soal yang dilampirkan.</p>'
      : `<div class="d-flex flex-column gap-2">${task.attachments
          .map(
            (att) => `
          <div class="file-row">
            <div class="file-info">
              <div class="file-name">${escapeHtml(att.originalName)}</div>
              <div class="file-meta">
                ${escapeHtml(formatBytes(att.size))} | ${escapeHtml(att.mimeType)} | Diunggah ${escapeHtml(formatDateTime(att.uploadedAt))}
              </div>
            </div>
            <a
              href="${escapeHtml(getTaskAttachmentDownloadUrl(task.id, att.fileId))}"
              class="btn-edu btn-edu-sm"
              data-download-attachment="${escapeHtml(att.fileId)}"
              data-filename="${escapeHtml(att.originalName)}"
            >
              Unduh
            </a>
          </div>`
          )
          .join('')}</div>`;

  const uploadAttachmentFormHtml = isIndividual
    ? `
      <form id="upload-attachment-form" class="d-flex flex-column gap-3 pt-3 border-top" novalidate>
        ${state.attachmentError ? renderNoticeBanner({ variant: 'error', message: state.attachmentError }) : ''}
        <div>
          <label for="task-attachment-file" class="form-label">Lampirkan Berkas Referensi</label>
          <div id="attachment-file-hint" class="field-hint mb-1">
            Maksimal 10 MB. Format: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.
          </div>
          <input
            id="task-attachment-file"
            name="file"
            type="file"
            class="form-control"
            accept="${UPLOAD_ACCEPT_ATTR}"
            aria-describedby="attachment-file-hint"
            ${state.uploadingAttachment ? 'disabled' : ''}
          />
        </div>
        <div>
          <button type="submit" class="btn-edu btn-edu-sm" ${state.uploadingAttachment ? 'disabled' : ''}>
            ${state.uploadingAttachment ? 'Mengunggah berkas...' : 'Unggah Berkas Referensi'}
          </button>
        </div>
      </form>`
    : renderNoticeBanner({
        variant: 'info',
        message: 'Catatan backend: unggah berkas referensi saat ini hanya aktif untuk tugas individu.',
      });

  const submissionsSectionHtml = isIndividual
    ? `
      <section class="sheet" aria-labelledby="submit-heading">
        <div class="sheet-header">
          <h2 id="submit-heading">Kumpulkan Jawaban (Versi ${nextVersion})</h2>
        </div>
        <div class="sheet-padded d-flex flex-column gap-3">
          <p class="field-hint mb-0">
            Mengunggah jawaban akan membuat Versi ${nextVersion}, menandai versi sebelumnya sebagai Digantikan, dan mengubah status tugas menjadi Selesai.
          </p>
          ${state.submissionError ? renderNoticeBanner({ variant: 'error', message: state.submissionError }) : ''}
          <form id="submit-assignment-form" class="d-flex flex-column gap-3" novalidate>
            <div>
              <div class="field-label-row">
                <label for="submission-answer" class="form-label">Teks Jawaban / Catatan</label>
                <span class="field-hint" id="answer-counter">${state.answerText.length} / 10.000</span>
              </div>
              <textarea
                id="submission-answer"
                name="answer_text"
                class="form-control"
                rows="4"
                maxlength="10000"
                placeholder="Tulis ringkasan jawaban atau catatan pengumpulan..."
                ${state.submittingAssignment ? 'disabled' : ''}
              >${escapeHtml(state.answerText)}</textarea>
            </div>

            <div>
              <label for="submission-file" class="form-label">
                Berkas Jawaban<span class="field-required" aria-hidden="true">*</span>
              </label>
              <div id="submission-file-hint" class="field-hint mb-1">
                Wajib (maksimal 10 MB). Format: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.
              </div>
              <input
                id="submission-file"
                name="file"
                type="file"
                class="form-control"
                accept="${UPLOAD_ACCEPT_ATTR}"
                aria-describedby="submission-file-hint"
                required
                ${state.submittingAssignment ? 'disabled' : ''}
              />
            </div>

            <button type="submit" class="btn-edu btn-edu-primary w-100" ${state.submittingAssignment ? 'disabled' : ''}>
              ${
                state.submittingAssignment
                  ? 'Mengirim pengumpulan...'
                  : highestVersion > 0
                  ? `Kumpulkan Versi Baru (v${nextVersion})`
                  : 'Kumpulkan Tugas (v1)'
              }
            </button>
          </form>
        </div>
      </section>

      <section class="sheet" aria-labelledby="history-heading">
        <div class="sheet-header">
          <h2 id="history-heading">Riwayat Pengumpulan (${state.submissions.length})</h2>
        </div>
        ${
          state.submissions.length === 0
            ? renderEmptyBlock({
                inline: true,
                title: 'Belum ada pengumpulan',
                description: 'Kirim teks jawaban dan berkas di atas untuk mencatat Versi 1.',
              })
            : state.submissions
                .map(
                  (sub) => `
                <article class="submission-version-block">
                  <div class="record-top">
                    <div class="badge-cluster">
                      <span class="status-tag status-tag-accent mono">v${sub.version}</span>
                      ${renderSubmissionStatusBadge(sub.status)}
                    </div>
                    <span class="field-hint">${escapeHtml(formatDateTime(sub.submittedAt))}</span>
                  </div>
                  ${
                    sub.answerText
                      ? `<div class="answer-pre">${escapeHtml(sub.answerText)}</div>`
                      : '<p class="field-hint mb-0">Tidak ada teks jawaban tertulis.</p>'
                  }
                  ${sub.files
                    .map(
                      (file) => `
                    <div class="file-row">
                      <div class="file-info">
                        <div class="file-name">${escapeHtml(file.name)}</div>
                        <div class="file-meta">${escapeHtml(formatBytes(file.size))} | ${escapeHtml(file.mimeType)}</div>
                      </div>
                      <a
                        href="${escapeHtml(getSubmissionFileDownloadUrl(sub.submissionId, file.fileId))}"
                        class="btn-edu btn-edu-sm"
                        data-download-submission="${escapeHtml(sub.submissionId)}"
                        data-file-id="${escapeHtml(file.fileId)}"
                        data-filename="${escapeHtml(file.name)}"
                      >
                        Unduh Berkas
                      </a>
                    </div>`
                    )
                    .join('')}
                </article>`
                )
                .join('')
        }
      </section>
    `
    : `
      <section class="sheet sheet-padded" aria-labelledby="group-sub-heading">
        <h2 id="group-sub-heading" class="mb-2">Pengumpulan Tugas</h2>
        <p class="state-copy">
          Pada backend PHP saat ini, endpoint /api/submit_task.php dan /api/submission_history.php hanya mendukung tugas individu.
        </p>
      </section>
    `;

  rootEl.innerHTML = `
    <div class="mb-2"><a href="tasks.html">Kembali ke Daftar Tugas</a></div>

    <div class="page-header">
      <div class="page-header-copy">
        <h1>${escapeHtml(task.title)}</h1>
        <div class="badge-cluster mt-2">
          ${renderTaskStatusBadge(task.status)}
          ${renderPriorityBadge(task.priority)}
          ${renderTaskTypeBadge(task.taskType)}
          ${renderDeadlineTag(task.deadline, task.status)}
        </div>
      </div>
      <div class="page-actions">
        <a href="task-form.html?id=${encodeURIComponent(task.id)}" class="btn-edu">Ubah Tugas</a>
        <button type="button" class="btn-edu btn-edu-danger" id="btn-delete-task">Hapus Tugas</button>
      </div>
    </div>

    ${state.notice ? `<div class="mb-3">${renderNoticeBanner({ variant: 'success', message: state.notice, dismissible: true })}</div>` : ''}
    ${state.actionError ? `<div class="mb-3">${renderNoticeBanner({ variant: 'error', message: state.actionError, dismissible: true })}</div>` : ''}

    <div class="workspace-split">
      <div class="d-flex flex-column gap-4">
        <section class="sheet" aria-labelledby="spec-heading">
          <div class="sheet-header">
            <h2 id="spec-heading">Spesifikasi Tugas</h2>
          </div>
          <div class="sheet-padded d-flex flex-column gap-3">
            <div>
              <h3 class="mb-2">Deskripsi</h3>
              ${
                task.description
                  ? `<p class="answer-pre">${escapeHtml(task.description)}</p>`
                  : '<p class="field-hint">Tidak ada deskripsi untuk tugas ini.</p>'
              }
            </div>
            <dl class="kv-grid">
              <div class="kv-row">
                <dt class="kv-term">ID Tugas</dt>
                <dd class="kv-detail mono">${escapeHtml(task.id)}</dd>
              </div>
              <div class="kv-row">
                <dt class="kv-term">Mata Kuliah</dt>
                <dd class="kv-detail">${escapeHtml(state.courseLabel || 'Mata kuliah tidak tersedia')}</dd>
              </div>
              <div class="kv-row">
                <dt class="kv-term">Tenggat Waktu</dt>
                <dd class="kv-detail">${escapeHtml(formatDateTime(task.deadline))}</dd>
              </div>
              ${task.projectId ? `<div class="kv-row"><dt class="kv-term">ID Proyek</dt><dd class="kv-detail mono">${escapeHtml(task.projectId)}</dd></div>` : ''}
              ${task.parentTaskId ? `<div class="kv-row"><dt class="kv-term">ID Tugas Utama</dt><dd class="kv-detail mono">${escapeHtml(task.parentTaskId)}</dd></div>` : ''}
              ${task.assignedTo ? `<div class="kv-row"><dt class="kv-term">ID Ditugaskan</dt><dd class="kv-detail mono">${escapeHtml(task.assignedTo)}</dd></div>` : ''}
              <div class="kv-row">
                <dt class="kv-term">Dibuat Pada</dt>
                <dd class="kv-detail">${escapeHtml(formatDateTime(task.createdAt))}</dd>
              </div>
              <div class="kv-row">
                <dt class="kv-term">Terakhir Diubah</dt>
                <dd class="kv-detail">${escapeHtml(formatDateTime(task.updatedAt))}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section class="sheet" aria-labelledby="attachments-heading">
          <div class="sheet-header">
            <h2 id="attachments-heading">Berkas Referensi Tugas (${task.attachments.length})</h2>
          </div>
          <div class="sheet-padded d-flex flex-column gap-3">
            ${attachmentsListHtml}
            ${uploadAttachmentFormHtml}
          </div>
        </section>
      </div>

      <div class="d-flex flex-column gap-4">
        ${submissionsSectionHtml}
      </div>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  document.getElementById('btn-delete-task')?.addEventListener('click', () => {
    const task = state.task;
    if (!task) return;
    showConfirmDialog({
      title: 'Hapus Tugas',
      description: `Hapus "${task.title}"? Dokumen tugas akan ditandai sebagai soft delete di MongoDB.`,
      confirmLabel: 'Hapus Tugas',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteTask(task.id);
          setFlashMessage(`Tugas "${task.title}" berhasil dihapus.`, 'success');
          window.location.replace('tasks.html');
        } catch (err) {
          state.actionError = err?.message || 'Gagal menghapus tugas ini.';
          renderPage();
        }
      },
    });
  });

  rootEl.querySelectorAll('[data-download-attachment]').forEach((link) => {
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      state.actionError = '';
      try {
        await downloadTaskAttachment(
          state.task.id,
          link.dataset.downloadAttachment,
          link.dataset.filename
        );
      } catch (err) {
        state.actionError = err?.message || 'Gagal mengunduh berkas lampiran.';
        renderPage();
      }
    });
  });

  rootEl.querySelectorAll('[data-download-submission]').forEach((link) => {
    link.addEventListener('click', async (event) => {
      event.preventDefault();
      state.actionError = '';
      try {
        await downloadSubmissionFile(
          link.dataset.downloadSubmission,
          link.dataset.fileId,
          link.dataset.filename
        );
      } catch (err) {
        state.actionError = err?.message || 'Gagal mengunduh berkas pengumpulan.';
        renderPage();
      }
    });
  });

  const attForm = document.getElementById('upload-attachment-form');
  attForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fileInput = document.getElementById('task-attachment-file');
    const file = fileInput?.files?.[0] || null;
    state.attachmentError = '';
    state.notice = '';

    const errMsg = validateUploadFile(file);
    if (errMsg) {
      state.attachmentError = errMsg;
      renderPage();
      return;
    }

    state.uploadingAttachment = true;
    renderPage();
    try {
      await uploadTaskAttachment(state.task.id, file);
      const updated = await fetchTaskDetail(state.task.id);
      if (updated) state.task = updated;
      state.notice = 'Berkas referensi tugas berhasil diunggah.';
    } catch (err) {
      state.attachmentError = err?.message || 'Gagal mengunggah berkas referensi.';
    } finally {
      state.uploadingAttachment = false;
      renderPage();
    }
  });

  const answerInput = document.getElementById('submission-answer');
  const counterEl = document.getElementById('answer-counter');
  answerInput?.addEventListener('input', () => {
    state.answerText = answerInput.value;
    if (counterEl) {
      counterEl.textContent = `${state.answerText.length} / 10.000`;
    }
  });

  const subForm = document.getElementById('submit-assignment-form');
  subForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fileInput = document.getElementById('submission-file');
    const file = fileInput?.files?.[0] || null;
    state.submissionError = '';
    state.notice = '';

    if (state.answerText.trim().length > 10000) {
      state.submissionError = 'Teks jawaban maksimal 10.000 karakter.';
      renderPage();
      return;
    }

    const fileError = validateUploadFile(file);
    if (fileError) {
      state.submissionError = file ? fileError : 'Berkas jawaban wajib dipilih.';
      renderPage();
      return;
    }

    state.submittingAssignment = true;
    renderPage();
    try {
      const response = await submitTaskAssignment({
        taskId: state.task.id,
        answerText: state.answerText.trim(),
        file,
      });

      state.answerText = '';
      const [updatedTask, updatedHistory] = await Promise.all([
        fetchTaskDetail(state.task.id),
        fetchSubmissionHistory(state.task.id),
      ]);
      if (updatedTask) state.task = updatedTask;
      state.submissions = updatedHistory;
      state.notice = `Tugas berhasil dikumpulkan sebagai Versi ${response?.version || updatedHistory[0]?.version || 1}. Status tugas kini Selesai.`;
    } catch (err) {
      state.submissionError = err?.message || 'Gagal mengumpulkan jawaban tugas.';
    } finally {
      state.submittingAssignment = false;
      renderPage();
    }
  });
}

async function loadDetail() {
  if (!isValidObjectId(taskId)) {
    rootEl.innerHTML = `
      <div class="mb-3"><a href="tasks.html" class="btn-edu btn-edu-sm">Kembali ke Daftar Tugas</a></div>
      ${renderErrorBlock({ title: 'ID tugas tidak valid', message: 'Format ID tugas harus berupa ObjectId 24 karakter.' })}
    `;
    return;
  }

  rootEl.innerHTML = renderLoadingBlock('Memuat spesifikasi tugas dan riwayat pengumpulan...');
  try {
    const [detail, myCourses, catalogCourses] = await Promise.all([
      fetchTaskDetail(taskId),
      fetchMyCourses().catch(() => []),
      fetchCatalogCourses().catch(() => []),
    ]);

    if (!detail) {
      rootEl.innerHTML = `
        <div class="mb-3"><a href="tasks.html" class="btn-edu btn-edu-sm">Kembali ke Daftar Tugas</a></div>
        ${renderErrorBlock({ title: 'Tugas tidak ditemukan', message: 'Tugas tidak ditemukan atau Anda tidak memiliki akses.' })}
      `;
      return;
    }

    state.task = detail;
    setDocumentTitle(detail.title);
    const matched = [...myCourses, ...catalogCourses].find((c) => c.id === detail.courseId);
    state.courseLabel = matched ? formatCourseLabel(matched) : '';

    if (detail.taskType === 'individual') {
      state.submissions = await fetchSubmissionHistory(detail.id);
    } else {
      state.submissions = [];
    }

    renderPage();
  } catch (err) {
    rootEl.innerHTML = `
      <div class="mb-3"><a href="tasks.html" class="btn-edu btn-edu-sm">Kembali ke Daftar Tugas</a></div>
      ${renderErrorBlock({
        title: 'Gagal memuat detail tugas',
        message: err?.message || 'Tidak dapat memuat detail tugas dari /api/task_detail.php.',
        retryId: 'btn-retry-task-detail',
      })}
    `;
    document.getElementById('btn-retry-task-detail')?.addEventListener('click', loadDetail);
  }
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({ activeNav: 'tasks', user });

  const flash = consumeFlashMessage();
  if (flash?.message) {
    state.notice = flash.message;
  }

  await loadDetail();
}

init();
