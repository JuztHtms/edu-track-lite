import { requireAuth } from '../core/auth.js';
import { formatDateTime } from '../core/bson.js';
import { fetchTasks } from '../services/tasks.js';
import {
  renderDeadlineTag,
  renderEmptyBlock,
  renderErrorBlock,
  renderLoadingBlock,
  renderPriorityBadge,
  renderTaskStatusBadge,
  renderTaskTypeBadge,
} from '../ui/components.js';
import { escapeHtml } from '../ui/dom.js';
import { renderAppShell } from '../ui/layout.js';

const greetingEl = document.getElementById('dashboard-greeting');
const rootEl = document.getElementById('dashboard-root');

function computeStats(tasks) {
  const now = Date.now();
  let pending = 0;
  let completed = 0;
  let overdue = 0;

  for (const task of tasks) {
    if (task.status === 'done') {
      completed += 1;
    } else {
      pending += 1;
      if (task.deadline && task.deadline.getTime() < now) {
        overdue += 1;
      }
    }
  }

  return { total: tasks.length, pending, completed, overdue };
}

function renderDashboard(tasks) {
  const stats = computeStats(tasks);

  const upcomingDeadlines = tasks
    .filter((task) => task.status !== 'done' && task.deadline instanceof Date)
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime())
    .slice(0, 6);

  const recentTasks = [...tasks]
    .sort((a, b) => {
      const timeA = a.createdAt ? a.createdAt.getTime() : 0;
      const timeB = b.createdAt ? b.createdAt.getTime() : 0;
      return timeB - timeA;
    })
    .slice(0, 5);

  const upcomingHtml =
    upcomingDeadlines.length === 0
      ? renderEmptyBlock({
          inline: true,
          title:
            stats.total === 0
              ? 'Belum ada tugas kuliah yang tercatat'
              : 'Tidak ada tenggat menunggu saat ini',
          description:
            stats.total === 0
              ? 'Buat tugas individu atau kelompok pertama Anda untuk memantau tenggat pengumpulan di sini.'
              : 'Semua tugas yang memiliki tenggat sudah selesai, atau tugas yang menunggu belum memiliki tanggal tenggat.',
          actionLabel: 'Buat Tugas',
          actionHref: 'task-form.html',
        })
      : `<ul class="record-list">${upcomingDeadlines
          .map(
            (task) => `
          <li class="record-item">
            <div class="record-top">
              <a href="task-detail.html?id=${encodeURIComponent(task.id)}" class="record-title-link">
                ${escapeHtml(task.title)}
              </a>
              ${renderDeadlineTag(task.deadline, task.status)}
            </div>
            <div class="record-meta-row">
              <div class="badge-cluster">
                ${renderPriorityBadge(task.priority)}
                ${renderTaskTypeBadge(task.taskType)}
              </div>
              <span class="field-hint">Tenggat: ${escapeHtml(formatDateTime(task.deadline))}</span>
            </div>
          </li>`
          )
          .join('')}</ul>`;

  const recentHtml =
    recentTasks.length === 0
      ? renderEmptyBlock({
          inline: true,
          title: 'Belum ada tugas terbaru',
          description: 'Tugas yang Anda buat atau ikuti akan muncul di sini berdasarkan waktu pembuatan.',
          actionLabel: 'Buat Tugas',
          actionHref: 'task-form.html',
        })
      : `<ul class="record-list">${recentTasks
          .map(
            (task) => `
          <li class="record-item">
            <div class="record-top">
              <a href="task-detail.html?id=${encodeURIComponent(task.id)}" class="record-title-link">
                ${escapeHtml(task.title)}
              </a>
              ${renderTaskStatusBadge(task.status)}
            </div>
            <div class="record-meta-row">
              ${renderTaskTypeBadge(task.taskType)}
              <span class="field-hint">Dibuat ${escapeHtml(formatDateTime(task.createdAt))}</span>
            </div>
          </li>`
          )
          .join('')}</ul>`;

  rootEl.innerHTML = `
    <section aria-label="Statistik tugas kuliah" class="ledger-strip">
      <div class="ledger-cell">
        <div class="ledger-label">Total Tugas</div>
        <div class="ledger-value">${stats.total}</div>
        <div class="ledger-note">Catatan aktif di akun Anda</div>
      </div>
      <div class="ledger-cell">
        <div class="ledger-label">Tugas Menunggu</div>
        <div class="ledger-value">${stats.pending}</div>
        <div class="ledger-note">Menunggu pengumpulan</div>
      </div>
      <div class="ledger-cell">
        <div class="ledger-label">Tugas Selesai</div>
        <div class="ledger-value">${stats.completed}</div>
        <div class="ledger-note">Sudah dikumpulkan</div>
      </div>
      <div class="ledger-cell">
        <div class="ledger-label">Melewati Tenggat</div>
        <div class="ledger-value">${stats.overdue}</div>
        <div class="ledger-note">Belum dikumpulkan lewat batas</div>
      </div>
    </section>

    <div class="workspace-split">
      <section class="sheet" aria-labelledby="upcoming-heading">
        <div class="sheet-header">
          <h2 id="upcoming-heading">Tenggat Terdekat</h2>
          <a href="tasks.html">Buka daftar tugas</a>
        </div>
        ${upcomingHtml}
      </section>

      <section class="sheet" aria-labelledby="recent-heading">
        <div class="sheet-header">
          <h2 id="recent-heading">Tugas Terbaru</h2>
          <a href="task-form.html">Tambah baru</a>
        </div>
        ${recentHtml}
      </section>
    </div>
  `;
}

async function loadDashboard() {
  rootEl.innerHTML = renderLoadingBlock('Mengambil ringkasan tugas kuliah dari MongoDB...');
  try {
    const tasks = await fetchTasks();
    renderDashboard(tasks);
  } catch (err) {
    rootEl.innerHTML = renderErrorBlock({
      title: 'Gagal memuat beranda',
      message: err?.message || 'Tidak dapat mengambil daftar tugas dari /api/tasks.php.',
      retryId: 'dashboard-retry-btn',
    });
    document.getElementById('dashboard-retry-btn')?.addEventListener('click', loadDashboard);
  }
}

async function init() {
  const user = await requireAuth();
  if (!user) return;

  renderAppShell({ activeNav: 'dashboard', user });
  greetingEl.textContent = `Selamat datang, ${user.name || 'Mahasiswa'}`;
  await loadDashboard();
}

init();
