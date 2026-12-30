import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { NoticeBanner } from '../components/StateBlocks.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export function RegisterPage() {
  useDocumentTitle('Create Student Account');
  const { isAuthenticated, initializing, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    student_id: '',
    program_study: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!initializing && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function validateForm() {
    const name = form.name.trim();
    const studentId = form.student_id.trim();
    const programStudy = form.program_study.trim();
    const email = form.email.trim();
    const password = form.password;

    if (!name || !studentId || !programStudy || !email || !password) {
      return 'All registration fields are required.';
    }
    if (name.length > 100) {
      return 'Full name must be 100 characters or fewer.';
    }
    if (studentId.length > 50) {
      return 'Student ID must be 50 characters or fewer.';
    }
    if (programStudy.length > 100) {
      return 'Study program must be 100 characters or fewer.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Enter a valid email address.';
    }
    if (password.length < 8 || password.length > 72) {
      return 'Password must be between 8 and 72 characters.';
    }
    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        student_id: form.student_id.trim(),
        program_study: form.program_study.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: form.email.trim().toLowerCase(),
          registeredMessage: 'Student account created. Sign in below to start managing tasks.',
        },
      });
    } catch (err) {
      setError(err?.message || 'Registration failed. Review your inputs and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-sheet" aria-labelledby="register-heading">
      <div className="auth-header">
        <h1 id="register-heading">Create Student Account</h1>
        <p className="auth-subtitle">
          Register with your university student ID and study program.
        </p>
      </div>

      <div className="form-stack">
        {error ? <NoticeBanner variant="error" message={error} /> : null}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="reg-name" className="field-label">
              Full Name<span className="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="reg-name"
              name="name"
              type="text"
              className="input-control"
              autoComplete="name"
              maxLength={100}
              placeholder="Your Full Name"
              value={form.name}
              onChange={handleChange}
              required
              disabled={submitting}
            />
          </div>

          <div className="form-grid-two">
            <div className="field-group">
              <label htmlFor="reg-student-id" className="field-label">
                Student ID (NIM)<span className="field-required" aria-hidden="true">*</span>
              </label>
              <input
                id="reg-student-id"
                name="student_id"
                type="text"
                className="input-control"
                maxLength={50}
                placeholder="e.g. 24060122130045"
                value={form.student_id}
                onChange={handleChange}
                required
                disabled={submitting}
              />
            </div>

            <div className="field-group">
              <label htmlFor="reg-program" className="field-label">
                Study Program<span className="field-required" aria-hidden="true">*</span>
              </label>
              <input
                id="reg-program"
                name="program_study"
                type="text"
                className="input-control"
                maxLength={100}
                placeholder="e.g. Informatics"
                value={form.program_study}
                onChange={handleChange}
                required
                disabled={submitting}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="reg-email" className="field-label">
              Email Address<span className="field-required" aria-hidden="true">*</span>
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              className="input-control"
              autoComplete="email"
              placeholder="student@university.ac.id"
              value={form.email}
              onChange={handleChange}
              required
              disabled={submitting}
            />
          </div>

          <div className="field-group">
            <label htmlFor="reg-password" className="field-label">
              Password<span className="field-required" aria-hidden="true">*</span>
            </label>
            <span id="reg-password-hint" className="field-hint">
              Must be 8 to 72 characters.
            </span>
            <input
              id="reg-password"
              name="password"
              type="password"
              className="input-control"
              autoComplete="new-password"
              aria-describedby="reg-password-hint"
              minLength={8}
              maxLength={72}
              placeholder="Create a password"
              value={form.password}
              onChange={handleChange}
              required
              disabled={submitting}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create Student Account'}
          </button>
        </form>
      </div>

      <div className="auth-footer">
        Already registered? <Link to="/login">Sign in to your account</Link>
      </div>
    </section>
  );
}
