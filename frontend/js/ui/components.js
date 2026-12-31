import { getDeadlineMeta } from '../core/bson.js';
import { escapeHtml } from './dom.js';

export function renderLoadingBlock(message = 'Memuat data dari server...', inline = false) {
  return `
    <div class="state-box ${inline ? 'state-box-inline' : ''}" role="status" aria-busy="true">
      <p class="state-title">Memuat</p>
      <p class="state-copy">${escapeHtml(message)}</p>
    </div>
  `;
}

export function renderErrorBlock({
  title = 'Gagal memuat data',
  message = 'Terjadi kesalahan saat menghubungi server.',
  retryId = '',
  inline = false,
}) {
  const retryBtn = retryId
    ? `<button type="button" class="btn-edu btn-edu-sm" id="${escapeHtml(retryId)}">Coba Lagi</button>`
    : '';
  return `
    <div class="state-box ${inline ? 'state-box-inline' : ''}" role="alert">
      <p class="state-title">${escapeHtml(title)}</p>
      <p class="state-copy">${escapeHtml(message)}</p>
      ${retryBtn}
    </div>
  `;
}

export function renderEmptyBlock({
  title,
  description,
  actionLabel = '',
  actionHref = '',
  actionButtonId = '',
  inline = false,
}) {
  let actionHtml = '';
  if (actionLabel && actionHref) {
    actionHtml = `<a href="${escapeHtml(actionHref)}" class="btn-edu btn-edu-primary btn-edu-sm">${escapeHtml(actionLabel)}</a>`;
  } else if (actionLabel && actionButtonId) {
    actionHtml = `<button type="button" class="btn-edu btn-edu-sm" id="${escapeHtml(actionButtonId)}">${escapeHtml(actionLabel)}</button>`;
  }

  return `
    <div class="state-box ${inline ? 'state-box-inline' : ''}">
      <p class="state-title">${escapeHtml(title)}</p>
      <p class="state-copy">${escapeHtml(description)}</p>
      ${actionHtml}
    </div>
  `;
}

export function renderNoticeBanner({
  variant = 'info',
  message,
  dismissible = false,
}) {
  if (!message) return '';
  const variantClass =
    variant === 'error'
      ? 'banner-error'
      : variant === 'success'
      ? 'banner-success'
      : variant === 'warn'
      ? 'banner-warn'
      : '';
  const role = variant === 'error' ? 'alert' : 'status';
  const dismissBtn = dismissible
    ? `<button type="button" class="btn-edu btn-edu-sm" data-dismiss-banner>Tutup</button>`
    : '';

  return `
    <div class="banner ${variantClass}" role="${role}">
      <span>${escapeHtml(message)}</span>
      ${dismissBtn}
    </div>
  `;
}

export function renderTaskStatusBadge(status) {
  if (status === 'done') {
    return '<span class="status-tag status-tag-done">Status: Selesai</span>';
  }
  return '<span class="status-tag status-tag-warn">Status: Menunggu</span>';
}

export function renderPriorityBadge(priority) {
  const normalized = String(priority || 'medium').toLowerCase();
  if (normalized === 'high') {
    return '<span class="status-tag status-tag-danger">Prioritas: Tinggi</span>';
  }
  if (normalized === 'low') {
    return '<span class="status-tag">Prioritas: Rendah</span>';
  }
  return '<span class="status-tag status-tag-warn">Prioritas: Sedang</span>';
}

export function renderTaskTypeBadge(taskType) {
  if (taskType === 'group_main') {
    return '<span class="status-tag status-tag-accent">Proyek Kelompok</span>';
  }
  if (taskType === 'group_subtask') {
    return '<span class="status-tag status-tag-accent">Subtugas Kelompok</span>';
  }
  return '<span class="status-tag">Individu</span>';
}

export function renderDeadlineTag(deadline, status) {
  const meta = getDeadlineMeta(deadline, status);
  if (meta.kind === 'overdue') {
    return `<span class="status-tag status-tag-danger">${escapeHtml(meta.label)}</span>`;
  }
  if (meta.kind === 'soon') {
    return `<span class="status-tag status-tag-warn">${escapeHtml(meta.label)}</span>`;
  }
  if (meta.kind === 'completed') {
    return `<span class="status-tag status-tag-done">${escapeHtml(meta.label)}</span>`;
  }
  return `<span class="status-tag">${escapeHtml(meta.label)}</span>`;
}

export function renderSubmissionStatusBadge(status) {
  if (status === 'active') {
    return '<span class="status-tag status-tag-done">Versi Aktif</span>';
  }
  return '<span class="status-tag">Digantikan</span>';
}

export function renderCourseTypeBadge(courseType) {
  if (courseType === 'custom') {
    return '<span class="status-tag status-tag-accent">Mata Kuliah Kustom</span>';
  }
  return '<span class="status-tag">Katalog</span>';
}

export function renderCourseRoleBadge(role) {
  if (role === 'owner') {
    return '<span class="status-tag status-tag-done">Peran: Pemilik</span>';
  }
  if (role === 'student') {
    return '<span class="status-tag">Peran: Mahasiswa</span>';
  }
  return '';
}

/**
 * Dialog konfirmasi berbasis native <dialog> yang dapat ditutup dengan Escape.
 */
export function showConfirmDialog({
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  danger = false,
  onConfirm,
}) {
  let dialog = document.getElementById('edutrack-confirm-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'edutrack-confirm-dialog';
    dialog.className = 'confirm-dialog';
    document.body.appendChild(dialog);
  }

  dialog.innerHTML = `
    <div class="confirm-dialog-body">
      <h2 id="confirm-dialog-title">${escapeHtml(title)}</h2>
      <p id="confirm-dialog-desc" class="state-copy">${escapeHtml(description)}</p>
      <div class="confirm-dialog-actions">
        <button type="button" class="btn-edu" data-dialog-cancel>${escapeHtml(cancelLabel)}</button>
        <button type="button" class="btn-edu ${danger ? 'btn-edu-danger' : 'btn-edu-primary'}" data-dialog-confirm>${escapeHtml(confirmLabel)}</button>
      </div>
    </div>
  `;
  dialog.setAttribute('aria-labelledby', 'confirm-dialog-title');
  dialog.setAttribute('aria-describedby', 'confirm-dialog-desc');

  const cancelBtn = dialog.querySelector('[data-dialog-cancel]');
  const confirmBtn = dialog.querySelector('[data-dialog-confirm]');
  let busy = false;

  const closeDialog = () => {
    if (!busy && dialog.open) {
      dialog.close();
    }
  };

  cancelBtn.addEventListener('click', closeDialog);
  dialog.addEventListener(
    'cancel',
    (event) => {
      if (busy) {
        event.preventDefault();
      }
    },
    { once: true }
  );

  confirmBtn.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    cancelBtn.disabled = true;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Memproses...';

    try {
      await onConfirm();
      if (dialog.open) {
        dialog.close();
      }
    } catch {
      if (dialog.open) {
        dialog.close();
      }
    } finally {
      busy = false;
    }
  });

  if (!dialog.open) {
    dialog.showModal();
  }
}
