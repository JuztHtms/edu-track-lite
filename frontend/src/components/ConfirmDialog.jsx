import { useEffect, useId, useRef } from 'react';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const programmaticCloseRef = useRef(false);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      programmaticCloseRef.current = false;
      dialog.showModal();
    } else if (!open && dialog.open) {
      programmaticCloseRef.current = true;
      dialog.close();
    }
  }, [open]);

  // Synchronize native Escape dismissal with React state without racing programmatic close().
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    function handleCancelEvent(event) {
      event.preventDefault();
      if (!busy) {
        onCancel();
      }
    }

    function handleCloseEvent() {
      if (programmaticCloseRef.current) {
        programmaticCloseRef.current = false;
        return;
      }
      if (open && !busy) {
        onCancel();
      }
    }

    dialog.addEventListener('cancel', handleCancelEvent);
    dialog.addEventListener('close', handleCloseEvent);
    return () => {
      dialog.removeEventListener('cancel', handleCancelEvent);
      dialog.removeEventListener('close', handleCloseEvent);
    };
  }, [open, busy, onCancel]);

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <div className="confirm-dialog-body">
        <h2 id={titleId}>{title}</h2>
        <p id={descId} className="state-copy">
          {description}
        </p>
        <div className="confirm-dialog-actions">
          <button
            type="button"
            className="btn"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
