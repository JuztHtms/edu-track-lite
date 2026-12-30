import { Link, Outlet } from 'react-router-dom';
import { useTheme } from '../hooks/useTheme.js';

export function AuthLayout() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="auth-shell">
      <a href="#auth-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="site-header-inner">
          <div className="brand-group">
            <Link to="/login" className="brand-link">
              EduTrack Hub
            </Link>
            <span className="brand-tag">Academic Task Ledger</span>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} color theme`}
            >
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
          </div>
        </div>
      </header>

      <main id="auth-content" className="auth-main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
