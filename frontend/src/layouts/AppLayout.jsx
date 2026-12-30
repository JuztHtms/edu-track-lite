import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { useTheme } from '../hooks/useTheme.js';

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand-group">
            <Link to="/dashboard" className="brand-link">
              EduTrack Hub
            </Link>
            <span className="brand-tag">Academic Task Ledger</span>
          </div>

          <nav className="desktop-nav" aria-label="Primary">
            <ul className="nav-list">
              <li>
                <NavLink to="/dashboard" className="nav-link">
                  Dashboard
                </NavLink>
              </li>
              <li>
                <NavLink to="/courses" className="nav-link">
                  Courses
                </NavLink>
              </li>
              <li>
                <NavLink to="/tasks" end className="nav-link">
                  Tasks
                </NavLink>
              </li>
              <li>
                <NavLink to="/tasks/new" className="nav-link">
                  New Task
                </NavLink>
              </li>
              <li>
                <NavLink to="/profile" className="nav-link">
                  Account
                </NavLink>
              </li>
            </ul>
          </nav>

          <div className="header-actions">
            {user?.name ? (
              <span className="header-user-name">{user.name}</span>
            ) : null}
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} color theme`}
            >
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="main-container" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>EduTrack Hub: PHP Session &amp; MongoDB Academic Coursework Manager</span>
          <span>Times displayed in Asia/Jakarta (WIB)</span>
        </div>
      </footer>

      <nav className="mobile-nav" aria-label="Mobile primary">
        <ul className="mobile-nav-list">
          <li>
            <NavLink to="/dashboard" className="mobile-nav-link">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="3" width="8" height="8" rx="1" />
                <rect x="13" y="3" width="8" height="5" rx="1" />
                <rect x="13" y="10" width="8" height="11" rx="1" />
                <rect x="3" y="13" width="8" height="8" rx="1" />
              </svg>
              <span>Home</span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/courses" className="mobile-nav-link">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span>Courses</span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/tasks" end className="mobile-nav-link">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
              </svg>
              <span>Tasks</span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/tasks/new" className="mobile-nav-link">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>New</span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/profile" className="mobile-nav-link">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c1.5-4 14.5-4 16 0" />
              </svg>
              <span>Account</span>
            </NavLink>
          </li>
        </ul>
      </nav>
    </div>
  );
}
