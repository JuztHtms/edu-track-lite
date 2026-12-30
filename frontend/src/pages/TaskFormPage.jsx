import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorBlock, LoadingBlock, NoticeBanner } from '../components/StateBlocks.jsx';
import { TaskStatusBadge, TaskTypeBadge } from '../components/StatusBadges.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { fetchCatalogCourses, fetchMyCourses } from '../services/courses.js';
import {
  createTask,
  fetchTaskDetail,
  fetchTasks,
  updateTask,
} from '../services/tasks.js';
import { formatCourseLabel, toJakartaDateTimeLocalValue } from '../utils/bson.js';
import { isValidObjectId } from '../utils/validation.js';

export function TaskFormPage({ mode = 'create' }) {
  const isEdit = mode === 'edit';
  useDocumentTitle(isEdit ? 'Edit Task' : 'Create Task');

  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const preselectedCourseId = searchParams.get('course_id') || '';
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loadingInitial, setLoadingInitial] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [existingTask, setExistingTask] = useState(null);
  const [knownTasks, setKnownTasks] = useState([]);

  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState('');

  const [form, setForm] = useState({
    task_type: 'individual',
    title: '',
    description: '',
    priority: 'medium',
    deadline: '',
    course_id: isValidObjectId(preselectedCourseId) ? preselectedCourseId : '',
    project_id: '',
    parent_task_id: '',
    assigned_to: '',
  });

  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    setCoursesError('');
    try {
      if (isEdit) {
        const [mine, catalog] = await Promise.all([
          fetchMyCourses().catch(() => []),
          fetchCatalogCourses().catch(() => []),
        ]);
        const merged = new Map();
        for (const item of [...catalog, ...mine]) {
          merged.set(item.id, item);
        }
        setCourses(Array.from(merged.values()));
      } else {
        const list = await fetchMyCourses();
        setCourses(list);
        setForm((prev) => {
          if (prev.course_id && !list.some((item) => item.id === prev.course_id)) {
            return { ...prev, course_id: '' };
          }
          if (
            !prev.course_id &&
            isValidObjectId(preselectedCourseId) &&
            list.some((item) => item.id === preselectedCourseId)
          ) {
            return { ...prev, course_id: preselectedCourseId };
          }
          return prev;
        });
      }
    } catch (err) {
      setCourses([]);
      setCoursesError(
        err?.message || 'Unable to load your enrolled courses. Check your connection and try again.'
      );
    } finally {
      setLoadingCourses(false);
    }
  }, [isEdit, preselectedCourseId]);

  const loadEditTarget = useCallback(async () => {
    if (!isEdit) return;
    if (!isValidObjectId(id || '')) {
      setLoadError('Task ID in the URL is not valid.');
      setLoadingInitial(false);
      return;
    }

    setLoadingInitial(true);
    setLoadError('');
    try {
      const detail = await fetchTaskDetail(id);
      if (!detail) {
        setLoadError('Task not found or you do not have permission to view it.');
      } else {
        setExistingTask(detail);
        setForm((prev) => ({
          ...prev,
          task_type: detail.taskType,
          title: detail.title,
          description: detail.description,
          priority: detail.priority,
          deadline: toJakartaDateTimeLocalValue(detail.deadline),
          course_id: detail.courseId,
          project_id: detail.projectId,
          parent_task_id: detail.parentTaskId,
          assigned_to: detail.assignedTo,
        }));
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load task details for editing.');
    } finally {
      setLoadingInitial(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    loadCourses();
    if (isEdit) {
      loadEditTarget();
    } else {
      fetchTasks()
        .then((list) => setKnownTasks(list))
        .catch(() => setKnownTasks([]));
    }
  }, [isEdit, loadCourses, loadEditTarget]);

  const existingCourseLabel = useMemo(() => {
    if (!existingTask?.courseId) return '';
    const matched = courses.find((c) => c.id === existingTask.courseId);
    return matched ? formatCourseLabel(matched) : '';
  }, [courses, existingTask?.courseId]);

  const knownProjectIds = useMemo(() => {
    const set = new Set();
    for (const item of knownTasks) {
      if (isValidObjectId(item.projectId)) set.add(item.projectId);
    }
    return Array.from(set);
  }, [knownTasks]);

  const knownGroupMainTasks = useMemo(() => {
    return knownTasks.filter(
      (item) => item.taskType === 'group_main' && isValidObjectId(item.id)
    );
  }, [knownTasks]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function validateForm() {
    const title = form.title.trim();
    if (!title) {
      return 'Task title is required.';
    }
    if (title.length > 150) {
      return 'Task title cannot exceed 150 characters.';
    }
    if (!['low', 'medium', 'high'].includes(form.priority)) {
      return 'Select a valid task priority.';
    }

    if (!isEdit) {
      if (!['individual', 'group_main', 'group_subtask'].includes(form.task_type)) {
        return 'Select a valid task category.';
      }
      if (!form.course_id || !isValidObjectId(form.course_id)) {
        return 'Please select a course before creating this task.';
      }
      if (
        (form.task_type === 'group_main' || form.task_type === 'group_subtask') &&
        !isValidObjectId(form.project_id)
      ) {
        return 'Project ID is required for group tasks and must be a valid 24-character MongoDB ObjectId.';
      }
      if (form.task_type === 'group_subtask') {
        if (!isValidObjectId(form.parent_task_id)) {
          return 'Parent Task ID is required for group subtasks and must be a valid 24-character MongoDB ObjectId.';
        }
        if (!isValidObjectId(form.assigned_to)) {
          return 'Assigned User ID is required for group subtasks and must be a valid 24-character MongoDB ObjectId.';
        }
      }
    }

    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');

    const validationMessage = validateForm();
    if (validationMessage) {
      setSubmitError(validationMessage);
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        await updateTask(id, {
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          deadline: form.deadline ? form.deadline : null,
        });
        navigate(`/tasks/${id}`, {
          replace: true,
          state: { flashMessage: 'Task details updated.' },
        });
        return;
      }

      const payload = {
        task_type: form.task_type,
        title: form.title.trim(),
        description: form.description.trim(),
        course_id: form.course_id.trim(),
        priority: form.priority,
        deadline: form.deadline ? form.deadline : null,
      };

      if (form.task_type === 'group_main' || form.task_type === 'group_subtask') {
        payload.project_id = form.project_id.trim();
      }
      if (form.task_type === 'group_subtask') {
        payload.parent_task_id = form.parent_task_id.trim();
        payload.assigned_to = form.assigned_to.trim();
      }

      const created = await createTask(payload);
      const createdId = created?.task_id;

      if (form.task_type === 'individual' && createdId) {
        navigate(`/tasks/${createdId}`, {
          replace: true,
          state: { flashMessage: 'Task created.' },
        });
      } else {
        navigate('/tasks', {
          replace: true,
          state: {
            flashMessage: createdId
              ? `Group task created (ID: ${createdId}). Note: group tasks appear in your list when your user has an active record in MongoDB project_members.`
              : 'Group task created.',
          },
        });
      }
    } catch (err) {
      setSubmitError(
        err?.message ||
          (isEdit
            ? 'Failed to update task. Ensure you have permission to edit this task.'
            : 'Failed to create task.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingInitial) {
    return <LoadingBlock message="Loading task record for editing..." />;
  }

  if (isEdit && loadError) {
    return (
      <ErrorBlock
        title="Cannot open task editor"
        message={loadError}
        onRetry={loadEditTarget}
      />
    );
  }

  const isGroupType =
    form.task_type === 'group_main' || form.task_type === 'group_subtask';
  const createBlockedByCourses =
    !isEdit && (loadingCourses || Boolean(coursesError) || courses.length === 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-copy">
          <h1>{isEdit ? 'Edit Task' : 'Create New Task'}</h1>
          <p className="page-lead">
            {isEdit
              ? 'Update title, description, priority, or deadline for this coursework record.'
              : 'Register a new individual or group coursework task in MongoDB.'}
          </p>
        </div>
        <div className="page-actions">
          <Link to={isEdit ? `/tasks/${id}` : '/tasks'} className="btn">
            Cancel
          </Link>
        </div>
      </div>

      <section
        className="sheet sheet-padded"
        aria-label={isEdit ? 'Edit task form' : 'Create task form'}
      >
        <div className="form-stack">
          {isEdit && existingTask ? (
            <div className="banner">
              <div className="badge-cluster">
                <TaskTypeBadge taskType={existingTask.taskType} />
                <TaskStatusBadge status={existingTask.status} />
                {existingCourseLabel ? (
                  <span className="field-hint">Course: {existingCourseLabel}</span>
                ) : null}
              </div>
              <span className="field-hint">
                Task status updates to Completed automatically when an assignment file is submitted.
              </span>
            </div>
          ) : null}

          {submitError ? <NoticeBanner variant="error" message={submitError} /> : null}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label htmlFor="task-title" className="field-label">
                Task Title<span className="field-required" aria-hidden="true">*</span>
              </label>
              <input
                id="task-title"
                name="title"
                type="text"
                className="input-control"
                maxLength={150}
                placeholder="e.g. Database Normalization Lab Report"
                value={form.title}
                onChange={handleChange}
                required
                disabled={submitting}
              />
            </div>

            {!isEdit ? (
              <div className="field-group">
                <div className="field-label-row">
                  <label htmlFor="task-course-id" className="field-label">
                    Course<span className="field-required" aria-hidden="true">*</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-quiet"
                    onClick={loadCourses}
                    disabled={loadingCourses || submitting}
                  >
                    {loadingCourses ? 'Refreshing...' : 'Refresh Courses'}
                  </button>
                </div>

                {loadingCourses ? (
                  <div className="banner" role="status" aria-busy="true">
                    <span>Loading your enrolled courses...</span>
                  </div>
                ) : coursesError ? (
                  <div className="banner banner-error" role="alert">
                    <span>{coursesError}</span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={loadCourses}
                      disabled={submitting}
                    >
                      Retry
                    </button>
                  </div>
                ) : courses.length === 0 ? (
                  <div className="banner banner-warn" role="status">
                    <div className="banner-stack">
                      <span>
                        You are not enrolled in any courses yet. Browse the catalog, create a custom course, or join with an invitation code before creating a task.
                      </span>
                      <div className="inline-actions">
                        <Link to="/courses?tab=browse" className="btn btn-sm btn-primary">
                          Browse Courses
                        </Link>
                        <Link to="/courses?tab=create" className="btn btn-sm">
                          Create Custom Course
                        </Link>
                        <Link to="/courses?tab=join" className="btn btn-sm">
                          Join with Code
                        </Link>
                        <button
                          type="button"
                          className="btn btn-sm btn-quiet"
                          onClick={loadCourses}
                          disabled={submitting}
                        >
                          Refresh Courses
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <span id="course-select-hint" className="field-hint">
                      Only courses you have joined appear here. Need another course?{' '}
                      <Link to="/courses?tab=browse">Browse Courses</Link> or{' '}
                      <Link to="/courses?tab=create">Create Custom Course</Link>.
                    </span>
                    <select
                      id="task-course-id"
                      name="course_id"
                      className="select-control"
                      aria-describedby="course-select-hint"
                      value={form.course_id}
                      onChange={handleChange}
                      required
                      disabled={submitting}
                    >
                      <option value="">Select an enrolled course...</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {formatCourseLabel(course)}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            ) : null}

            <div className="form-grid-two">
              {!isEdit ? (
                <div className="field-group">
                  <label htmlFor="task-type" className="field-label">
                    Task Category<span className="field-required" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="task-type"
                    name="task_type"
                    className="select-control"
                    value={form.task_type}
                    onChange={handleChange}
                    disabled={submitting}
                  >
                    <option value="individual">Individual Task</option>
                    <option value="group_main">Group Main Project Task</option>
                    <option value="group_subtask">Group Subtask</option>
                  </select>
                </div>
              ) : null}

              <div className="field-group">
                <label htmlFor="task-priority" className="field-label">
                  Priority<span className="field-required" aria-hidden="true">*</span>
                </label>
                <select
                  id="task-priority"
                  name="priority"
                  className="select-control"
                  value={form.priority}
                  onChange={handleChange}
                  disabled={submitting}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <label htmlFor="task-deadline" className="field-label">
                    Deadline (Asia/Jakarta WIB)
                  </label>
                  {form.deadline ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-quiet"
                      onClick={() => setForm((prev) => ({ ...prev, deadline: '' }))}
                      disabled={submitting}
                    >
                      Clear deadline
                    </button>
                  ) : null}
                </div>
                <input
                  id="task-deadline"
                  name="deadline"
                  type="datetime-local"
                  className="input-control"
                  value={form.deadline}
                  onChange={handleChange}
                  disabled={submitting}
                />
              </div>
            </div>

            {!isEdit && isGroupType ? (
              <div className="form-stack">
                <NoticeBanner
                  variant="warn"
                  message="Backend permission requirement: group tasks require an existing project_id, and only appear in GET /api/tasks.php when your user has an active document in the project_members collection."
                />

                <div className="field-group">
                  <label htmlFor="task-project-id" className="field-label">
                    Project ID (MongoDB ObjectId)<span className="field-required" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="task-project-id"
                    name="project_id"
                    type="text"
                    className="input-control mono"
                    maxLength={24}
                    placeholder="24-character hex ObjectId from projects collection"
                    value={form.project_id}
                    onChange={handleChange}
                    required
                    disabled={submitting}
                  />
                  {knownProjectIds.length > 0 ? (
                    <div className="chip-row">
                      {knownProjectIds.map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          className="chip-btn"
                          onClick={() => setForm((prev) => ({ ...prev, project_id: pid }))}
                        >
                          Use project: {pid}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {form.task_type === 'group_subtask' ? (
                  <div className="form-grid-two">
                    <div className="field-group">
                      <label htmlFor="task-parent-id" className="field-label">
                        Parent Group Task ID<span className="field-required" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="task-parent-id"
                        name="parent_task_id"
                        type="text"
                        className="input-control mono"
                        maxLength={24}
                        placeholder="24-character hex ObjectId of group_main task"
                        value={form.parent_task_id}
                        onChange={handleChange}
                        required
                        disabled={submitting}
                      />
                      {knownGroupMainTasks.length > 0 ? (
                        <div className="chip-row">
                          {knownGroupMainTasks.map((gt) => (
                            <button
                              key={gt.id}
                              type="button"
                              className="chip-btn"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, parent_task_id: gt.id }))
                              }
                            >
                              {gt.title.slice(0, 24)} ({gt.id.slice(-6)})
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="field-group">
                      <label htmlFor="task-assigned-to" className="field-label">
                        Assigned User ID<span className="field-required" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="task-assigned-to"
                        name="assigned_to"
                        type="text"
                        className="input-control mono"
                        maxLength={24}
                        placeholder="24-character hex ObjectId of assignee user"
                        value={form.assigned_to}
                        onChange={handleChange}
                        required
                        disabled={submitting}
                      />
                      {isValidObjectId(user?.id || '') ? (
                        <div className="chip-row">
                          <button
                            type="button"
                            className="chip-btn"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, assigned_to: user.id }))
                            }
                          >
                            Assign to my account ({user.id})
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="field-group">
              <label htmlFor="task-description" className="field-label">
                Description &amp; Instructions
              </label>
              <textarea
                id="task-description"
                name="description"
                className="textarea-control"
                placeholder="Record deliverable requirements, grading rubric notes, or submission instructions..."
                value={form.description}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>

            <div className="page-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || createBlockedByCourses}
              >
                {submitting
                  ? isEdit
                    ? 'Saving changes...'
                    : 'Creating task...'
                  : isEdit
                  ? 'Save Changes'
                  : 'Create Task'}
              </button>
              <Link to={isEdit ? `/tasks/${id}` : '/tasks'} className="btn">
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
