import { Link } from 'react-router-dom';

export function LoadingBlock({ message = 'Loading records from backend...', inline = false }) {
  return (
    <div
      className={`state-box ${inline ? 'state-box-inline' : ''}`}
      role="status"
      aria-busy="true"
    >
      <p className="state-title">Loading</p>
      <p className="state-copy">{message}</p>
    </div>
  );
}

export function ErrorBlock({
  title = 'Unable to load data',
  message,
  onRetry,
  inline = false,
}) {
  return (
    <div className={`state-box ${inline ? 'state-box-inline' : ''}`} role="alert">
      <p className="state-title">{title}</p>
      <p className="state-copy">{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Try Again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyBlock({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  inline = false,
}) {
  return (
    <div className={`state-box ${inline ? 'state-box-inline' : ''}`}>
      <p className="state-title">{title}</p>
      <p className="state-copy">{description}</p>
      {actionLabel && actionTo ? (
        <Link to={actionTo} className="btn btn-primary btn-sm">
          {actionLabel}
        </Link>
      ) : null}
      {actionLabel && onAction ? (
        <button type="button" className="btn btn-sm" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function NoticeBanner({ variant = 'info', message, onDismiss }) {
  if (!message) return null;
  const variantClass =
    variant === 'error'
      ? 'banner-error'
      : variant === 'success'
      ? 'banner-success'
      : variant === 'warn'
      ? 'banner-warn'
      : '';

  return (
    <div
      className={`banner ${variantClass}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button type="button" className="btn btn-sm" onClick={onDismiss}>
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
