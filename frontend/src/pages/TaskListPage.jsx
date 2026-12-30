import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
  TaskStatusBadge,
  TaskTypeBadge,
} from '../components/StatusBadges.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { fetchCatalogCourses, fetchMyCourses } from '../services/courses.js';
import { deleteTask, fetchTasks } from '../services/tasks.js';
import { formatCourseLabel, formatDateTime } from '../utils/bson.js';

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

export function TaskListPage() {
  useDocumentTitle('Tasks');
  const location = useLocation();

  const [tasks, setTasks] = useState([]);
  const [courseMap, setCourseMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(() => location.state?.flashMessage || '');
  const [actionError, setActionError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('deadline');

  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, myList, catalogList] = await Promise.all([
        fetchTasks(),
        fetchMyCourses().catch(() => []),
        fetchCatalogCourses().catch(() => []),
      ]);
      setTasks(list);
      const nextMap = {};
      for (const course of [...catalogList, ...myList]) {
        nextMap[course.id] = formatCourseLabel(course);
      }
      setCourseMap(nextMap);
    } catch (err) {
      setError(err?.message || 'Unable to fetch tasks from /api/tasks.php.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    typeFilter !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setTypeFilter('all');
  }

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (statusFilter === 'pending' && task.status === 'done') return false;
        if (statusFilter === 'done' && task.status !== 'done') return false;
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
        if (typeFilter !== 'all' && task.taskType !== typeFilter) return false;

        if (query) {
          const courseName = courseMap[task.courseId] || '';
          const hay = `${task.title} ${task.description} ${courseName}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          const diff =
            (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
          if (diff !== 0) return diff;
        }
        if (sortBy === 'newest') {
          const timeA = a.createdAt ? a.createdAt.getTime() : 0;
          const timeB = b.createdAt ? b.createdAt.getTime() : 0;
          return timeB - timeA;
        }
        const dlA = a.deadline ? a.deadline.getTime() : Number.MAX_SAFE_INTEGER;
        const dlB = b.deadline ? b.deadline.getTime() : Number.MAX_SAFE_INTEGER;
        return dlA - dlB;
      });
  }, [tasks, courseMap, searchQuery, statusFilter, priorityFilter, typeFilter, sortBy]);

  async function handleConfirmDelete() {
    if (!taskToDelete) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteTask(taskToDelete.id);
      setTasks((prev) => prev.filter((item) => item.id !== taskToDelete.id));
      setNotice(`Task "${taskToDelete.title}" moved to soft-deleted state.`);
      setTaskToDelete(null);
    } catch (err) {
      setActionError(
        err?.message ||
          'Could not delete this task. Only the individual owner or active group project leader can delete a task.'
      );
      setTaskToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-copy">
          <h1>Coursework Tasks</h1>
          <p className="page-lead">
            Filter, inspect, update, and submit individual or group assignments.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/tasks/new" className="btn btn-primary">
            Create Task
          </Link>
        </div>
      </div>

      {notice ? (
        <div style={{ marginBottom: '1rem' }}>
          <NoticeBanner
            variant="success"
            message={notice}
            onDismiss={() => setNotice('')}
          />
        </div>
      ) : null}

      {actionError ? (
        <div style={{ marginBottom: '1rem' }}>
          <NoticeBanner
            variant="error"
            message={actionError}
            onDismiss={() => setActionError('')}
          />
        </div>
      ) : null}

      <section aria-label="Filter and sort tasks" className="filter-bar">
        <div className="field-group filter-search-cell">
          <label htmlFor="task-search" className="field-label">
            Search Tasks
          </label>
          <input
            id="task-search"
            type="search"
            className="input-control"
            placeholder="Search by title, description, or course..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="filter-status" className="field-label">
            Status
          </label>
          <select
            id="filter-status"
            className="select-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="done">Completed</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="filter-priority" className="field-label">
            Priority
          </label>
          <select
            id="filter-priority"
            className="select-control"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="filter-type" className="field-label">
            Category
          </label>
          <select
            id="filter-type"
            className="select-control"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            <option value="individual">Individual</option>
            <option value="group_main">Group Project</option>
            <option value="group_subtask">Group Subtask</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="sort-order" className="field-label">
            Sort By
          </label>
          <select
            id="sort-order"
            className="select-control"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="deadline">Nearest deadline</option>
            <option value="newest">Newest created</option>
            <option value="priority">Highest priority</option>
          </select>
        </div>
      </section>

      {loading ? (
        <LoadingBlock message="Loading task list from /api/tasks.php..." />
      ) : error ? (
        <ErrorBlock
          title="Failed to load tasks"
          message={error}
          onRetry={loadTasks}
        />
      ) : tasks.length === 0 ? (
        <EmptyBlock
          title="No tasks in your account yet"
          description="Create an individual or group task to start tracking deadlines and uploading assignment submissions."
          actionLabel="Create First Task"
          actionTo="/tasks/new"
        />
      ) : (
        <>
          <div className="filter-summary">
            <span>
              Showing <strong>{filteredTasks.length}</strong> of{' '}
              <strong>{tasks.length}</strong> tasks
            </span>
            {hasActiveFilters ? (
              <button type="button" className="btn btn-sm" onClick={resetFilters}>
                Reset Filters
              </button>
            ) : null}
          </div>

          {filteredTasks.length === 0 ? (
            <EmptyBlock
              title="No tasks match the current filters"
              description="Clear or broaden your search text, status, priority, or category filters to view all tasks."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          ) : (
            <section className="sheet" aria-label="Task results">
              <ul className="record-list">
                {filteredTasks.map((task) => (
                  <li key={task.id} className="record-item">
                    <div className="record-top">
                      <Link to={`/tasks/${task.id}`} className="record-title-link">
                        {task.title}
                      </Link>
                      <div className="badge-cluster">
                        <TaskStatusBadge status={task.status} />
                        <PriorityBadge priority={task.priority} />
                        <TaskTypeBadge taskType={task.taskType} />
                        <DeadlineTag deadline={task.deadline} status={task.status} />
                      </div>
                    </div>

                    {task.description ? (
                      <p className="record-desc">
                        {task.description.length > 180
                          ? `${task.description.slice(0, 180)}...`
                          : task.description}
                      </p>
                    ) : null}

                    <div className="record-meta-row">
                      <div className="field-hint">
                        <span>Course: </span>
                        <span>{courseMap[task.courseId] || 'Course unavailable'}</span>
                        <span> | Deadline: {formatDateTime(task.deadline)}</span>
                      </div>

                      <div className="row-actions">
                        <Link
                          to={`/tasks/${task.id}`}
                          className="btn btn-sm"
                          aria-label={`Open details for ${task.title}`}
                        >
                          Open
                        </Link>
                        <Link
                          to={`/tasks/${task.id}/edit`}
                          className="btn btn-sm"
                          aria-label={`Edit ${task.title}`}
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setTaskToDelete(task)}
                          aria-label={`Delete ${task.title}`}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete Task"
        description={
          taskToDelete
            ? `Are you sure you want to delete "${taskToDelete.title}"? The backend will mark this document as soft-deleted in MongoDB.`
            : ''
        }
        confirmLabel="Delete Task"
        cancelLabel="Cancel"
        danger
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
}
