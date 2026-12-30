import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import {
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  NoticeBanner,
} from '../components/StateBlocks.jsx';
import {
  DeadlineTag,
  PriorityBadge,
  SubmissionStatusBadge,
  TaskStatusBadge,
  TaskTypeBadge,
} from '../components/StatusBadges.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { fetchCatalogCourses, fetchMyCourses } from '../services/courses.js';
import {
  deleteTask,
  downloadSubmissionFile,
  downloadTaskAttachment,
  fetchSubmissionHistory,
  fetchTaskDetail,
  getSubmissionFileDownloadUrl,
  getTaskAttachmentDownloadUrl,
  submitTaskAssignment,
  uploadTaskAttachment,
} from '../services/tasks.js';
import { formatBytes, formatCourseLabel, formatDateTime } from '../utils/bson.js';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  UPLOAD_ACCEPT_ATTR,
  isValidObjectId,
  validateUploadFile,
} from '../utils/validation.js';

export function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [task, setTask] = useState(null);
  const [courseLabel, setCourseLabel] = useState('');
  useDocumentTitle(task?.title ? task.title : 'Task Detail');

  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(() => location.state?.flashMessage || '');
  const [actionError, setActionError] = useState('');

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [attachmentFile, setAttachmentFile] = useState(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const attachmentInputRef = useRef(null);

  const [answerText, setAnswerText] = useState('');
  const [submissionFile, setSubmissionFile] = useState(null);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const submissionInputRef = useRef(null);

  const loadTaskAndHistory = useCallback(async () => {
    if (!isValidObjectId(id || '')) {
      setError('Invalid Task ID format. Expected a 24-character MongoDB ObjectId.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [detail, myList, catalogList] = await Promise.all([
        fetchTaskDetail(id),
        fetchMyCourses().catch(() => []),
        fetchCatalogCourses().catch(() => []),
      ]);
      if (!detail) {
        setError('Task not found or you do not have access to it.');
        setTask(null);
        setCourseLabel('');
        return;
      }
      setTask(detail);
      const allCourses = [...myList, ...catalogList];
      const matchedCourse = allCourses.find((c) => c.id === detail.courseId);
      setCourseLabel(matchedCourse ? formatCourseLabel(matchedCourse) : '');

      if (detail.taskType === 'individual') {
        const history = await fetchSubmissionHistory(detail.id);
        setSubmissions(history);
      } else {
        setSubmissions([]);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load task details from /api/task_detail.php.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTaskAndHistory();
  }, [loadTaskAndHistory]);

  async function handleConfirmDelete() {
    if (!task) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteTask(task.id);
      navigate('/tasks', {
        replace: true,
        state: { flashMessage: `Task "${task.title}" deleted.` },
      });
    } catch (err) {
      setActionError(err?.message || 'Could not delete this task.');
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleUploadAttachment(event) {
    event.preventDefault();
    if (!task) return;
    setAttachmentError('');
    setNotice('');

    const fileError = validateUploadFile(attachmentFile);
    if (fileError) {
      setAttachmentError(fileError);
      return;
    }

    setUploadingAttachment(true);
    try {
      await uploadTaskAttachment(task.id, attachmentFile);
      setAttachmentFile(null);
      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = '';
      }
      const updatedTask = await fetchTaskDetail(task.id);
      if (updatedTask) setTask(updatedTask);
      setNotice('Task attachment uploaded.');
    } catch (err) {
      setAttachmentError(err?.message || 'Failed to upload task attachment.');
    } finally {
      setUploadingAttachment(false);
    }
  }

  async function handleSubmitAssignment(event) {
    event.preventDefault();
    if (!task) return;
    setSubmissionError('');
    setNotice('');

    if (answerText.trim().length > 10000) {
      setSubmissionError('Answer text cannot exceed 10,000 characters.');
      return;
    }

    const fileError = validateUploadFile(submissionFile);
    if (fileError) {
      setSubmissionError(
        submissionFile ? fileError : 'A submission file is required by /api/submit_task.php.'
      );
      return;
    }

    setSubmittingAssignment(true);
    try {
      const response = await submitTaskAssignment({
        taskId: task.id,
        answerText: answerText.trim(),
        file: submissionFile,
      });

      setAnswerText('');
      setSubmissionFile(null);
      if (submissionInputRef.current) {
        submissionInputRef.current.value = '';
      }

      const [updatedTask, updatedHistory] = await Promise.all([
        fetchTaskDetail(task.id),
        fetchSubmissionHistory(task.id),
      ]);
      if (updatedTask) setTask(updatedTask);
      setSubmissions(updatedHistory);

      setNotice(
        `Assignment submitted as Version ${response?.version || updatedHistory[0]?.version || 1}. Task status is now Completed.`
      );
    } catch (err) {
      setSubmissionError(err?.message || 'Assignment submission failed.');
    } finally {
      setSubmittingAssignment(false);
    }
  }

  async function handleAttachmentDownload(event, att) {
    event.preventDefault();
    if (!task) return;
    setActionError('');
    try {
      await downloadTaskAttachment(task.id, att.fileId, att.originalName);
    } catch (err) {
      setActionError(err?.message || 'Unable to download task attachment.');
    }
  }

  async function handleSubmissionFileDownload(event, submissionId, file) {
    event.preventDefault();
    setActionError('');
    try {
      await downloadSubmissionFile(submissionId, file.fileId, file.name);
    } catch (err) {
      setActionError(err?.message || 'Unable to download submission file.');
    }
  }

  if (loading) {
    return <LoadingBlock message="Loading task specification and submission history..." />;
  }

  if (error || !task) {
    return (
      <div className="form-stack">
        <Link to="/tasks" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
          Back to Tasks
        </Link>
        <ErrorBlock
          title="Task unavailable"
          message={error || 'Task record could not be found.'}
          onRetry={loadTaskAndHistory}
        />
      </div>
    );
  }

  const isIndividual = task.taskType === 'individual';
  const highestVersion = submissions.reduce(
    (max, item) => (item.version > max ? item.version : max),
    0
  );
  const nextVersion = highestVersion + 1;

  return (
    <div>
      <div style={{ marginBottom: '0.75rem' }}>
        <Link to="/tasks">Back to Tasks</Link>
      </div>

      <div className="page-header">
        <div className="page-header-copy">
          <h1>{task.title}</h1>
          <div className="badge-cluster" style={{ marginTop: '0.625rem' }}>
            <TaskStatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            <TaskTypeBadge taskType={task.taskType} />
            <DeadlineTag deadline={task.deadline} status={task.status} />
          </div>
        </div>
        <div className="page-actions">
          <Link to={`/tasks/${task.id}/edit`} className="btn">
            Edit Task
          </Link>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Delete Task
          </button>
        </div>
      </div>

      {notice ? (
        <div style={{ marginBottom: '1.25rem' }}>
          <NoticeBanner
            variant="success"
            message={notice}
            onDismiss={() => setNotice('')}
          />
        </div>
      ) : null}

      {actionError ? (
        <div style={{ marginBottom: '1.25rem' }}>
          <NoticeBanner
            variant="error"
            message={actionError}
            onDismiss={() => setActionError('')}
          />
        </div>
      ) : null}

      <div className="workspace-split">
        <div className="form-stack">
          <section className="sheet" aria-labelledby="spec-heading">
            <div className="sheet-header">
              <h2 id="spec-heading">Task Specification</h2>
            </div>
            <div className="sheet-padded form-stack">
              <div>
                <h3 style={{ marginBottom: '0.375rem' }}>Description</h3>
                {task.description ? (
                  <p className="answer-pre">{task.description}</p>
                ) : (
                  <p className="field-hint">No description provided for this task.</p>
                )}
              </div>

              <dl className="kv-grid">
                <div className="kv-row">
                  <dt className="kv-term">Task ID</dt>
                  <dd className="kv-detail mono">{task.id}</dd>
                </div>
                <div className="kv-row">
                  <dt className="kv-term">Course</dt>
                  <dd className="kv-detail">
                    {courseLabel || 'Course unavailable'}
                  </dd>
                </div>
                <div className="kv-row">
                  <dt className="kv-term">Deadline</dt>
                  <dd className="kv-detail">{formatDateTime(task.deadline)}</dd>
                </div>
                {task.projectId ? (
                  <div className="kv-row">
                    <dt className="kv-term">Project ID</dt>
                    <dd className="kv-detail mono">{task.projectId}</dd>
                  </div>
                ) : null}
                {task.parentTaskId ? (
                  <div className="kv-row">
                    <dt className="kv-term">Parent Task ID</dt>
                    <dd className="kv-detail mono">{task.parentTaskId}</dd>
                  </div>
                ) : null}
                {task.assignedTo ? (
                  <div className="kv-row">
                    <dt className="kv-term">Assigned User ID</dt>
                    <dd className="kv-detail mono">{task.assignedTo}</dd>
                  </div>
                ) : null}
                <div className="kv-row">
                  <dt className="kv-term">Created</dt>
                  <dd className="kv-detail">{formatDateTime(task.createdAt)}</dd>
                </div>
                <div className="kv-row">
                  <dt className="kv-term">Last Updated</dt>
                  <dd className="kv-detail">{formatDateTime(task.updatedAt)}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="sheet" aria-labelledby="attachments-heading">
            <div className="sheet-header">
              <h2 id="attachments-heading">
                Task Reference Files ({task.attachments.length})
              </h2>
            </div>
            <div className="sheet-padded form-stack">
              {task.attachments.length === 0 ? (
                <p className="field-hint">
                  No reference materials or question sheets attached to this task yet.
                </p>
              ) : (
                <div className="form-stack">
                  {task.attachments.map((att) => (
                    <div key={att.fileId} className="file-row">
                      <div className="file-info">
                        <div className="file-name">{att.originalName}</div>
                        <div className="file-meta">
                          {formatBytes(att.size)} | {att.mimeType} | Uploaded{' '}
                          {formatDateTime(att.uploadedAt)}
                        </div>
                      </div>
                      <a
                        href={getTaskAttachmentDownloadUrl(task.id, att.fileId)}
                        className="btn btn-sm"
                        onClick={(e) => handleAttachmentDownload(e, att)}
                        aria-label={`Download reference file ${att.originalName}`}
                      >
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              )}

              {isIndividual ? (
                <form
                  className="form-stack"
                  onSubmit={handleUploadAttachment}
                  style={{
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  {attachmentError ? (
                    <NoticeBanner variant="error" message={attachmentError} />
                  ) : null}
                  <div className="field-group">
                    <label htmlFor="task-attachment-file" className="field-label">
                      Attach Reference File
                    </label>
                    <span id="attachment-file-hint" className="field-hint">
                      Max 10 MB. Supported: {ALLOWED_UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.
                    </span>
                    <input
                      ref={attachmentInputRef}
                      id="task-attachment-file"
                      type="file"
                      className="file-control"
                      accept={UPLOAD_ACCEPT_ATTR}
                      aria-describedby="attachment-file-hint"
                      onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                      disabled={uploadingAttachment}
                    />
                  </div>
                  <div>
                    <button
                      type="submit"
                      className="btn btn-sm"
                      disabled={uploadingAttachment}
                    >
                      {uploadingAttachment ? 'Uploading file...' : 'Upload Reference File'}
                    </button>
                  </div>
                </form>
              ) : (
                <NoticeBanner
                  variant="info"
                  message="Backend note: reference file uploads (/api/upload_task_file.php) are currently enabled only for individual tasks."
                />
              )}
            </div>
          </section>
        </div>

        <div className="form-stack">
          {isIndividual ? (
            <>
              <section className="sheet" aria-labelledby="submit-heading">
                <div className="sheet-header">
                  <h2 id="submit-heading">
                    Submit Assignment (Version {nextVersion})
                  </h2>
                </div>
                <div className="sheet-padded form-stack">
                  <p className="field-hint">
                    Uploading a submission creates Version {nextVersion}, marks any earlier submission as Superseded, and marks this task Completed.
                  </p>

                  {submissionError ? (
                    <NoticeBanner variant="error" message={submissionError} />
                  ) : null}

                  <form className="form-stack" onSubmit={handleSubmitAssignment} noValidate>
                    <div className="field-group">
                      <div className="field-label-row">
                        <label htmlFor="submission-answer" className="field-label">
                          Answer Text / Notes
                        </label>
                        <span className="field-hint">
                          {answerText.length} / 10,000
                        </span>
                      </div>
                      <textarea
                        id="submission-answer"
                        className="textarea-control"
                        maxLength={10000}
                        placeholder="Write your assignment answer, summary, or repository notes..."
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        disabled={submittingAssignment}
                      />
                    </div>

                    <div className="field-group">
                      <label htmlFor="submission-file" className="field-label">
                        Answer File<span className="field-required" aria-hidden="true">*</span>
                      </label>
                      <span id="submission-file-hint" className="field-hint">
                        Required (max 10 MB). Allowed: {ALLOWED_UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.
                      </span>
                      <input
                        ref={submissionInputRef}
                        id="submission-file"
                        type="file"
                        className="file-control"
                        accept={UPLOAD_ACCEPT_ATTR}
                        aria-describedby="submission-file-hint"
                        onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                        required
                        disabled={submittingAssignment}
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary btn-block"
                      disabled={submittingAssignment}
                    >
                      {submittingAssignment
                        ? 'Submitting assignment...'
                        : highestVersion > 0
                        ? `Submit New Version (v${nextVersion})`
                        : 'Submit Assignment (v1)'}
                    </button>
                  </form>
                </div>
              </section>

              <section className="sheet" aria-labelledby="history-heading">
                <div className="sheet-header">
                  <h2 id="history-heading">
                    Submission History ({submissions.length})
                  </h2>
                </div>

                {submissions.length === 0 ? (
                  <EmptyBlock
                    inline
                    title="No submissions yet"
                    description="Submit your answer text and file above to record Version 1."
                  />
                ) : (
                  <div>
                    {submissions.map((sub) => (
                      <article key={sub.submissionId} className="submission-version-block">
                        <div className="record-top">
                          <div className="badge-cluster">
                            <span className="status-tag status-tag-accent mono">
                              v{sub.version}
                            </span>
                            <SubmissionStatusBadge status={sub.status} />
                          </div>
                          <span className="field-hint">
                            {formatDateTime(sub.submittedAt)}
                          </span>
                        </div>

                        {sub.answerText ? (
                          <div className="answer-pre">{sub.answerText}</div>
                        ) : (
                          <p className="field-hint">No written answer text included.</p>
                        )}

                        {sub.files.map((file) => (
                          <div key={file.fileId} className="file-row">
                            <div className="file-info">
                              <div className="file-name">{file.name}</div>
                              <div className="file-meta">
                                {formatBytes(file.size)} | {file.mimeType}
                              </div>
                            </div>
                            <a
                              href={getSubmissionFileDownloadUrl(
                                sub.submissionId,
                                file.fileId
                              )}
                              className="btn btn-sm"
                              onClick={(e) =>
                                handleSubmissionFileDownload(e, sub.submissionId, file)
                              }
                              aria-label={`Download version ${sub.version} file ${file.name}`}
                            >
                              Download File
                            </a>
                          </div>
                        ))}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            <section className="sheet sheet-padded" aria-labelledby="group-sub-heading">
              <div className="form-stack">
                <h2 id="group-sub-heading">Assignment Submissions</h2>
                <p className="state-copy">
                  In the current PHP backend implementation, /api/submit_task.php and /api/submission_history.php accept individual tasks only. Group project submissions are not yet exposed by the backend API.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Task"
        description={`Delete "${task.title}"? This marks the task as soft-deleted in MongoDB.`}
        confirmLabel="Delete Task"
        cancelLabel="Cancel"
        danger
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
