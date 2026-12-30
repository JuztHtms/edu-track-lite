import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NoticeBanner } from '../components/StateBlocks.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { API_BASE_URL } from '../services/api.js';
import { checkApiHealth } from '../services/auth.js';

export function ProfilePage() {
  useDocumentTitle('Account & Session');
  const { user, logout, refreshSession } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState({
    loading: true,
    ok: false,
    database: '',
    message: '',
  });
  const [verifying, setVerifying] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const loadHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, loading: true }));
    try {
      const res = await checkApiHealth();
      setHealth({
        loading: false,
        ok: res?.status === 'success',
        database: res?.database || '',
        message: res?.message || 'API is running',
      });
    } catch (err) {
      setHealth({
        loading: false,
        ok: false,
        database: '',
        message: err?.message || 'Health check failed',
      });
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  async function handleVerifySession() {
    setVerifying(true);
    setStatusMessage('');
    try {
      const [refreshed] = await Promise.all([refreshSession(), loadHealth()]);
      if (refreshed) {
        setStatusMessage('PHP session verified active via /api/me.php.');
      } else {
        navigate('/login', { replace: true });
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleCopyId() {
    if (!user?.id || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignore clipboard permission errors.
    }
  }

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
    <div>
      <div className="page-header">
        <div className="page-header-copy">
          <h1>Account &amp; Session</h1>
          <p className="page-lead">
            Authenticated student profile and live PHP session connection details.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn"
            onClick={handleVerifySession}
            disabled={verifying}
          >
            {verifying ? 'Checking session...' : 'Verify Session'}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
      </div>

      {statusMessage ? (
        <div style={{ marginBottom: '1.25rem' }}>
          <NoticeBanner
            variant="success"
            message={statusMessage}
            onDismiss={() => setStatusMessage('')}
          />
        </div>
      ) : null}

      <div className="workspace-split">
        <section className="sheet" aria-labelledby="profile-heading">
          <div className="sheet-header">
            <h2 id="profile-heading">Student Profile</h2>
            <span className="status-tag status-tag-done">Session Active</span>
          </div>
          <div className="sheet-padded">
            <dl className="kv-grid" style={{ borderTop: 'none' }}>
              <div className="kv-row">
                <dt className="kv-term">Full Name</dt>
                <dd className="kv-detail">{user?.name || 'Not available'}</dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">Role</dt>
                <dd className="kv-detail">{user?.role || 'student'}</dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">User ID (ObjectId)</dt>
                <dd className="kv-detail">
                  <div className="record-meta-row">
                    <span className="mono">{user?.id}</span>
                    {user?.id ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={handleCopyId}
                      >
                        {copiedId ? 'Copied' : 'Copy ID'}
                      </button>
                    ) : null}
                  </div>
                </dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">Email Address</dt>
                <dd className="kv-detail">
                  {user?.email || (
                    <span className="field-hint">
                      Not returned by /api/me.php (available immediately after login in this tab)
                    </span>
                  )}
                </dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">Student ID (NIM)</dt>
                <dd className="kv-detail">
                  {user?.student_id || (
                    <span className="field-hint">
                      Not returned by /api/me.php (available immediately after login in this tab)
                    </span>
                  )}
                </dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">Study Program</dt>
                <dd className="kv-detail">
                  {user?.program_study || (
                    <span className="field-hint">
                      Not returned by /api/me.php (available immediately after login in this tab)
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="sheet" aria-labelledby="connection-heading">
          <div className="sheet-header">
            <h2 id="connection-heading">Backend &amp; Database Status</h2>
          </div>
          <div className="sheet-padded">
            <dl className="kv-grid" style={{ borderTop: 'none' }}>
              <div className="kv-row">
                <dt className="kv-term">API Base URL</dt>
                <dd className="kv-detail mono">{API_BASE_URL}</dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">API Health</dt>
                <dd className="kv-detail">
                  {health.loading ? (
                    'Checking /api/health.php...'
                  ) : health.ok ? (
                    <span className="status-tag status-tag-done">Connected</span>
                  ) : (
                    <span className="status-tag status-tag-danger">
                      {health.message}
                    </span>
                  )}
                </dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">MongoDB Database</dt>
                <dd className="kv-detail mono">
                  {health.loading
                    ? '...'
                    : health.database || 'Unavailable'}
                </dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">Authentication</dt>
                <dd className="kv-detail">
                  PHP Session Cookie (HttpOnly, credentials: include)
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
