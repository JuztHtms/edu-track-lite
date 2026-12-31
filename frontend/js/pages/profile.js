import { API_BASE_URL } from '../config.js';
import {
  checkApiHealth,
  fetchCurrentUser,
  logoutUser,
  requireAuth,
} from '../core/auth.js';
import { renderNoticeBanner } from '../ui/components.js';
import { escapeHtml } from '../ui/dom.js';
import { bindDismissibleBanners, renderAppShell } from '../ui/layout.js';

const alertsEl = document.getElementById('profile-alerts');
const rootEl = document.getElementById('profile-root');
const verifyBtn = document.getElementById('btn-verify-session');
const logoutBtn = document.getElementById('btn-profile-logout');

bindDismissibleBanners(alertsEl);

const state = {
  user: null,
  copiedId: false,
  health: {
    loading: true,
    ok: false,
    database: '',
    message: '',
  },
};

function renderProfile() {
  const user = state.user;
  if (!user) return;

  const fallbackMeta =
    '<span class="field-hint">Tidak dikembalikan oleh /api/me.php (tersedia langsung setelah masuk pada tab ini)</span>';

  const healthBadge = state.health.loading
    ? 'Memeriksa /api/health.php...'
    : state.health.ok
    ? '<span class="status-tag status-tag-done">Terhubung</span>'
    : `<span class="status-tag status-tag-danger">${escapeHtml(state.health.message)}</span>`;

  rootEl.innerHTML = `
    <div class="workspace-split">
      <section class="sheet" aria-labelledby="profile-heading">
        <div class="sheet-header">
          <h2 id="profile-heading">Profil Mahasiswa</h2>
          <span class="status-tag status-tag-done">Sesi Aktif</span>
        </div>
        <div class="sheet-padded">
          <dl class="kv-grid border-top-0">
            <div class="kv-row">
              <dt class="kv-term">Nama Lengkap</dt>
              <dd class="kv-detail">${escapeHtml(user.name || 'Tidak tersedia')}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Peran</dt>
              <dd class="kv-detail">${escapeHtml(user.role === 'student' ? 'Mahasiswa' : user.role || 'Mahasiswa')}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">ID Pengguna (ObjectId)</dt>
              <dd class="kv-detail">
                <div class="record-meta-row">
                  <span class="mono">${escapeHtml(user.id)}</span>
                  <button type="button" class="btn-edu btn-edu-sm" id="btn-copy-user-id">
                    ${state.copiedId ? 'Tersalin' : 'Salin ID'}
                  </button>
                </div>
              </dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Alamat Email</dt>
              <dd class="kv-detail">${user.email ? escapeHtml(user.email) : fallbackMeta}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">NIM</dt>
              <dd class="kv-detail">${user.student_id ? escapeHtml(user.student_id) : fallbackMeta}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Program Studi</dt>
              <dd class="kv-detail">${user.program_study ? escapeHtml(user.program_study) : fallbackMeta}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="sheet" aria-labelledby="connection-heading">
        <div class="sheet-header">
          <h2 id="connection-heading">Status Backend dan Database</h2>
        </div>
        <div class="sheet-padded">
          <dl class="kv-grid border-top-0">
            <div class="kv-row">
              <dt class="kv-term">URL Dasar API</dt>
              <dd class="kv-detail mono">${escapeHtml(API_BASE_URL)}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Status API</dt>
              <dd class="kv-detail">${healthBadge}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Database MongoDB</dt>
              <dd class="kv-detail mono">${state.health.loading ? '...' : escapeHtml(state.health.database || 'Tidak tersedia')}</dd>
            </div>
            <div class="kv-row">
              <dt class="kv-term">Autentikasi</dt>
              <dd class="kv-detail">Cookie Sesi PHP (HttpOnly, credentials: include)</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  `;

  document.getElementById('btn-copy-user-id')?.addEventListener('click', async () => {
    if (!state.user?.id || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(state.user.id);
      state.copiedId = true;
      renderProfile();
      window.setTimeout(() => {
        state.copiedId = false;
        renderProfile();
      }, 2000);
    } catch {
      // Abaikan.
    }
  });
}

async function loadHealth() {
  state.health.loading = true;
  renderProfile();
  try {
    const res = await checkApiHealth();
    state.health = {
      loading: false,
      ok: res?.status === 'success',
      database: res?.database || '',
      message: res?.message || 'API berjalan',
    };
  } catch (err) {
    state.health = {
      loading: false,
      ok: false,
      database: '',
      message: err?.message || 'Pemeriksaan koneksi gagal',
    };
  }
  renderProfile();
}

verifyBtn.addEventListener('click', async () => {
  verifyBtn.disabled = true;
  verifyBtn.textContent = 'Memeriksa sesi...';
  alertsEl.innerHTML = '';

  try {
    const [refreshed] = await Promise.all([fetchCurrentUser(), loadHealth()]);
    if (refreshed) {
      state.user = refreshed;
      renderProfile();
      alertsEl.innerHTML = renderNoticeBanner({
        variant: 'success',
        message: 'Sesi PHP terverifikasi aktif melalui /api/me.php.',
        dismissible: true,
      });
    } else {
      window.location.replace('login.html');
    }
  } catch {
    window.location.replace('login.html');
  } finally {
    verifyBtn.disabled = false;
    verifyBtn.textContent = 'Periksa Sesi';
  }
});

logoutBtn.addEventListener('click', async () => {
  logoutBtn.disabled = true;
  logoutBtn.textContent = 'Keluar...';
  try {
    await logoutUser(state.user?.id || '');
    window.location.replace('login.html');
  } finally {
    logoutBtn.disabled = false;
    logoutBtn.textContent = 'Keluar';
  }
});

async function init() {
  const user = await requireAuth();
  if (!user) return;

  state.user = user;
  renderAppShell({ activeNav: 'profile', user });
  await loadHealth();
}

init();
