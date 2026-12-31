import { consumeFlashMessage, requireAuth } from '../core/auth.js';
import { formatCourseLabel, formatDateTime } from '../core/bson.js';
import { fetchCatalogCourses, fetchMyCourses } from '../services/courses.js';
import { deleteTask, fetchTasks } from '../services/tasks.js';
import {
  renderDeadlineTag,
  renderEmptyBlock,
  renderErrorBlock,
  renderLoadingBlock,
  renderNoticeBanner,
  renderPriorityBadge,
  renderTaskStatusBadge,
  renderTaskTypeBadge,
  showConfirmDialog,
} from '../ui/components.js';
import { escapeHtml } from '../ui/dom.js';
import { bindDismissibleBanners, renderAppShell } from '../ui/layout.js';

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

const alertsEl = document.getElementById('tasks-alerts');
const rootEl = document.getElementById('tasks-root');
const searchInput = document.getElementById('task-search');
const statusSelect = document.getElementById('filter-status');
const prioritySelect = document.getElementById('filter-priority');
const typeSelect = document.getElementById('filter-type');
const sortSelect = document.getElementById('sort-order');

bindDismissibleBanners(alertsEl);

const state = {
  tasks: [],
  courseMap: {},
  loading: true,
  error: '',
};

function showAlert(message, variant = 'success') {
  alertsEl.innerHTML = message
    ? renderNoticeBanner({ variant, message, dismissible: true })
    : '';
}

function getFilteredTasks() {
  const query = searchInput.value.trim().toLowerCase();
  const statusFilter = statusSelect.value;
  const priorityFilter = prioritySelect.value;
  const typeFilter = typeSelect.value;
  const sortBy = sortSelect.value;

  return state.tasks
    .filter((task) => {
      if (statusFilter === 'pending' && task.status === 'done') return false;
      if (statusFilter === 'done' && task.status !== 'done') return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (typeFilter !== 'all' && task.taskType !== typeFilter) return false;

      if (query) {
        const courseName = state.courseMap[task.courseId] || '';
        const hay = `${task.title} ${task.description} ${courseName}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'priority') {
        const diff = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
        if (diff !== 0) return diff;
      }
      if (sortBy === 'newest') {
        const timeA = a.createdAt ? a.createdAt.getTime() : 0;
        const timeB = b.createdAt ? b.createdAt.getTime() : 0;
        return timeB - timeA;
      }
      const dlA = a.deadline ? a.deadline.getTime() : Number.MAX_SAFE_INTEGER;
      const dlB = b.deadline ? b.deadline.getTime() : Number.MAX_SAFE_INTEGER;
      return dlA - dlB;
    });
}

function resetFilters() {
  searchInput.value = '';
  statusSelect.value = 'all';
  prioritySelect.value = 'all';
  typeSelect.value = 'all';
  renderList();
}

function renderList() {
  if (state.loading) {
    rootEl.innerHTML = renderLoadingBlock('Memuat daftar tugas dari /api/tasks.php...');
    return;
  }

  if (state.error) {
    rootEl.innerHTML = renderErrorBlock({
      title: 'Gagal memuat daftar tugas',
      message: state.error,
      retryId: 'tasks-retry-btn',
    });
    document.getElementById('tasks-retry-btn')?.addEventListener('click', loadTasks);
    return;
  }

  if (state.tasks.length === 0) {
    rootEl.innerHTML = renderEmptyBlock({
      title: 'Belum ada tugas di akun Anda',
      description:
        'Buat tugas individu atau kelompok untuk mulai memantau tenggat waktu dan mengumpulkan jawaban.',
      actionLabel: 'Buat Tugas Pertama',
      actionHref: 'task-form.html',
    });
    return;
  }

  const filtered = getFilteredTasks();
  const hasActiveFilters =
    searchInput.value.trim() !== '' ||
    statusSelect.value !== 'all' ||
    prioritySelect.value !== 'all' ||
    typeSelect.value !== 'all';

  const summaryHtml = `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 field-hint">
      <span>Menampilkan <strong>${filtered.length}</strong> dari <strong>${state.tasks.length}</strong> tugas</span>
      ${hasActiveFilters ? '<button type="button" class="btn-edu btn-edu-sm" id="reset-filters-btn">Atur Ulang Filter</button>' : ''}
    </div>
  `;

  if (filtered.length === 0) {
    rootEl.innerHTML =
      summaryHtml +
      renderEmptyBlock({
        title: 'Tidak ada tugas yang sesuai filter',
        description:
          'Ubah atau atur ulang kata kunci pencarian, status, prioritas, atau kategori untuk melihat semua tugas.',
        actionLabel: 'Atur Ulang Filter',
        actionButtonId: 'reset-filters-empty-btn',
      });
    document.getElementById('reset-filters-btn')?.addEventListener('click', resetFilters);
    document.getElementById('reset-filters-empty-btn')?.addEventListener('click', resetFilters);
    return;
  }

  const itemsHtml = filtered
    .map((task) => {
      const desc =
        task.description.length > 180
          ? `${task.description.slice(0, 180)}...`
          : task.description;
      const courseLabel = state.courseMap[task.courseId] || 'Mata kuliah tidak tersedia';

      return `
        <li class="record-item">
          <div class="record-top">
            <a href="task-detail.html?id=${encodeURIComponent(task.id)}" class="record-title-link">
              ${escapeHtml(task.title)}
            </a>
            <div class="badge-cluster">
              ${renderTaskStatusBadge(task.status)}
              ${renderPriorityBadge(task.priority)}
              ${renderTaskTypeBadge(task.taskType)}
              ${renderDeadlineTag(task.deadline, task.status)}
            </div>
          </div>
          ${desc ? `<p class="record-desc">${escapeHtml(desc)}</p>` : ''}
          <div class="record-meta-row">
            <div class="field-hint">
              <span>Mata kuliah: ${escapeHtml(courseLabel)}</span>
              <span> | Tenggat: ${escapeHtml(formatDateTime(task.deadline))}</span>
            </div>
            <div class="row-actions">
              <a href="task-detail.html?id=${encodeURIComponent(task.id)}" class="btn-edu btn-edu-sm">Buka</a>
              <a href="task-form.html?id=${encodeURIComponent(task.id)}" class="btn-edu btn-edu-sm">Ubah</a>
              <button type="button" class="btn-edu btn-edu-sm btn-edu-danger" data-delete-task="${escapeHtml(task.id)}">Hapus</button>
            </div>
          </div>
        </li>
      `;
    })
    .join('');

  rootEl.innerHTML = `
    ${summaryHtml}
    <section class="sheet" aria-label="Hasil daftar tugas">
      <ul class="record-list">${itemsHtml}</ul>
    </section>
  `;

  document.getElementById('reset-filters-btn')?.addEventListener('click', resetFilters);
  rootEl.querySelectorAll('[data-delete-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const task = state.tasks.find((t) => t.id === btn.dataset.deleteTask);
      if (!task) return;
      showConfirmDialog({
        title: 'Hapus Tugas',
        description: `Apakah Anda yakin ingin menghapus "${task.title}"? Backend akan menandai dokumen ini sebagai soft delete di MongoDB.`,
        confirmLabel: 'Hapus Tugas',
        danger: true,
        onConfirm: async () => {
          try {
            await deleteTask(task.id);
            state.tasks = state.tasks.filter((item) => item.id !== task.id);
            showAlert(`Tugas "${task.title}" berhasil dihapus.`, 'success');
            renderList();
          } catch (err) {
            showAlert(
              err?.message ||
                'Gagal menghapus tugas. Hanya pemilik tugas individu atau ketua proyek aktif yang dapat menghapus tugas.',
              'error'
            );
          }
        },
      });
    });
  });
}

async function loadTasks() {
  state.loading = true;
  state.error = '';
  renderList();
  try {
    const [taskList, myCourses, catalogCourses] = await Promise.all([
      fetchTasks(),
      fetchMyCourses().catch(() => []),
      fetchCatalogCourses().catch(() => []),
    ]);
    state.tasks = taskList;
    const map = {};
    for (const c of [...catalogCourses, ...myCourses]) {
      map[c.id] = formatCourseLabel(c);
    }
    state.courseMap = map;
  } catch (err) {
    state.error = err?.message || 'Tidak dapat memuat daftar tugas dari /api/tasks.php.';
  } finally {
    state.loading = false;
    renderList();
  }
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({ activeNav: 'tasks', user });

  const flash = consumeFlashMessage();
  if (flash?.message) {
    showAlert(flash.message, flash.variant || 'success');
  }

  searchInput.addEventListener('input', renderList);
  statusSelect.addEventListener('change', renderList);
  prioritySelect.addEventListener('change', renderList);
  typeSelect.addEventListener('change', renderList);
  sortSelect.addEventListener('change', renderList);

  await loadTasks();
}

init();
