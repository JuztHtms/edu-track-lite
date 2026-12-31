import { logoutUser } from '../core/auth.js';
import { initTheme, toggleTheme, updateThemeButtons } from '../core/theme.js';
import { escapeHtml } from './dom.js';

const DESKTOP_NAV_ITEMS = [
  { id: 'dashboard', href: 'dashboard.html', label: 'Beranda' },
  { id: 'courses', href: 'courses.html', label: 'Mata Kuliah' },
  { id: 'tasks', href: 'tasks.html', label: 'Tugas' },
  { id: 'task-new', href: 'task-form.html', label: 'Tugas Baru' },
  { id: 'references', href: 'references.html', label: 'Referensi' },
  { id: 'profile', href: 'profile.html', label: 'Akun' },
];

const MOBILE_NAV_ITEMS = [
  {
    id: 'dashboard',
    href: 'dashboard.html',
    label: 'Beranda',
    icon: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
  },
  {
    id: 'courses',
    href: 'courses.html',
    label: 'Matkul',
    icon: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  },
  {
    id: 'tasks',
    href: 'tasks.html',
    label: 'Tugas',
    icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  },
  {
    id: 'references',
    href: 'references.html',
    label: 'Referensi',
    icon: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  },
  {
    id: 'profile',
    href: 'profile.html',
    label: 'Akun',
    icon: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 14.5-4 16 0"/>',
  },
];

export function renderAuthShellHeader() {
  initTheme();
  const headerMount = document.getElementById('app-header');
  if (!headerMount) return;

  headerMount.innerHTML = `
    <a href="#auth-content" class="skip-link visually-hidden-focusable">Lewati ke konten utama</a>
    <header class="site-header">
      <div class="site-header-inner">
        <div class="brand-group">
          <a href="login.html" class="brand-link">EduTrack Hub</a>
          <span class="brand-tag">Catatan Tugas Akademik</span>
        </div>
        <div class="header-actions">
          <button type="button" class="btn-edu btn-edu-sm btn-edu-quiet" data-theme-toggle></button>
        </div>
      </div>
    </header>
  `;

  updateThemeButtons();
  const toggleBtn = headerMount.querySelector('[data-theme-toggle]');
  toggleBtn?.addEventListener('click', () => toggleTheme());
}

export function renderAppShell({ activeNav = '', user = null }) {
  initTheme();

  const headerMount = document.getElementById('app-header');
  const footerMount = document.getElementById('app-footer');

  if (headerMount) {
    const navLinks = DESKTOP_NAV_ITEMS.map((item) => {
      const current = item.id === activeNav ? 'aria-current="page"' : '';
      return `<li><a href="${item.href}" class="nav-link-item" ${current}>${item.label}</a></li>`;
    }).join('');

    headerMount.innerHTML = `
      <a href="#main-content" class="skip-link visually-hidden-focusable">Lewati ke konten utama</a>
      <header class="site-header">
        <div class="site-header-inner">
          <div class="brand-group">
            <a href="dashboard.html" class="brand-link">EduTrack Hub</a>
            <span class="brand-tag">Catatan Tugas Akademik</span>
          </div>

          <nav class="desktop-nav" aria-label="Navigasi utama">
            <ul class="nav-list">${navLinks}</ul>
          </nav>

          <div class="header-actions">
            ${user?.name ? `<span class="header-user-name">${escapeHtml(user.name)}</span>` : ''}
            <button type="button" class="btn-edu btn-edu-sm btn-edu-quiet" data-theme-toggle></button>
            <button type="button" class="btn-edu btn-edu-sm" id="header-signout-btn">Keluar</button>
          </div>
        </div>
      </header>
    `;

    updateThemeButtons();
    headerMount.querySelector('[data-theme-toggle]')?.addEventListener('click', () => toggleTheme());

    const signOutBtn = headerMount.querySelector('#header-signout-btn');
    signOutBtn?.addEventListener('click', async () => {
      signOutBtn.disabled = true;
      signOutBtn.textContent = 'Keluar...';
      try {
        await logoutUser(user?.id || '');
        window.location.replace('login.html');
      } finally {
        signOutBtn.disabled = false;
        signOutBtn.textContent = 'Keluar';
      }
    });
  }

  if (footerMount) {
    const mobileLinks = MOBILE_NAV_ITEMS.map((item) => {
      const current = item.id === activeNav ? 'aria-current="page"' : '';
      return `
        <li>
          <a href="${item.href}" class="mobile-nav-link" ${current}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              ${item.icon}
            </svg>
            <span>${item.label}</span>
          </a>
        </li>
      `;
    }).join('');

    footerMount.innerHTML = `
      <footer class="site-footer">
        <div class="site-footer-inner">
          <span>EduTrack Hub: Pengelola Tugas Akademik Berbasis Sesi PHP dan MongoDB</span>
          <span>Waktu ditampilkan dalam Asia/Jakarta (WIB)</span>
        </div>
      </footer>
      <nav class="mobile-nav" aria-label="Navigasi utama seluler">
        <ul class="mobile-nav-list">${mobileLinks}</ul>
      </nav>
    `;
  }
}

export function bindDismissibleBanners(container) {
  if (!container) return;
  container.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-dismiss-banner]');
    if (!btn) return;
    const banner = btn.closest('.banner');
    if (banner) {
      banner.remove();
    }
  });
}
