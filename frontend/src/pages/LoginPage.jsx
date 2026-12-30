import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { NoticeBanner } from '../components/StateBlocks.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function LoginPage() {
  useDocumentTitle('Sign In');
  const { isAuthenticated, initializing, login, sessionNotice, clearSessionNotice } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const registeredEmail = location.state?.registeredEmail || '';
  const registeredMessage = location.state?.registeredMessage || '';
  const redirectTarget =
    location.state?.from && location.state.from !== '/login' ? location.state.from : '/dashboard';

  const [email, setEmail] = useState(registeredEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showRegisteredBanner, setShowRegisteredBanner] = useState(Boolean(registeredMessage));

  if (!initializing && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    clearSessionNotice();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err?.message || 'Sign in failed. Check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-sheet" aria-labelledby="login-heading">
      <div className="auth-header">
        <h1 id="login-heading">Sign in to EduTrack Hub</h1>
        <p className="auth-subtitle">
          Access your coursework tasks, deadlines, and assignment submissions.
        </p>
      </div>

      <div className="form-stack">
        {sessionNotice ? (
          <NoticeBanner
            variant="warn"
            message={sessionNotice}
            onDismiss={clearSessionNotice}
          />
        ) : null}

        {showRegisteredBanner && registeredMessage ? (
          <NoticeBanner
            variant="success"
            message={registeredMessage}
            onDismiss={() => setShowRegisteredBanner(false)}
          />
        ) : null}

        {error ? <NoticeBanner variant="error" message={error} /> : null}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="login-email" className="field-label">
              Email Address<span className="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              className="input-control"
              autoComplete="email"
              placeholder="student@university.ac.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="field-group">
            <label htmlFor="login-password" className="field-label">
              Password<span className="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="input-control"
              autoComplete="current-password"
              placeholder="Enter your account password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>

      <div className="auth-footer">
        New to EduTrack Hub? <Link to="/register">Create a student account</Link>
      </div>
    </section>
  );
}
