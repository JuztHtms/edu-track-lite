import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/StateBlocks.jsx';
import {
  DeadlineTag,
  PriorityBadge,
  TaskStatusBadge,
  TaskTypeBadge,
} from '../components/StatusBadges.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { fetchTasks } from '../services/tasks.js';
import { formatDateTime } from '../utils/bson.js';

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboardTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchTasks();
      setTasks(result);
    } catch (err) {
      setError(err?.message || 'Could not retrieve tasks from /api/tasks.php.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardTasks();
  }, [loadDashboardTasks]);

  const stats = useMemo(() => {
    const now = Date.now();
    let pending = 0;
    let completed = 0;
    let overdue = 0;

    for (const task of tasks) {
      if (task.status === 'done') {
        completed += 1;
      } else {
        pending += 1;
        if (task.deadline && task.deadline.getTime() < now) {
          overdue += 1;
        }
      }
    }

    return {
      total: tasks.length,
      pending,
      completed,
      overdue,
    };
  }, [tasks]);

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((task) => task.status !== 'done' && task.deadline instanceof Date)
      .sort((a, b) => a.deadline.getTime() - b.deadline.getTime())
      .slice(0, 6);
  }, [tasks]);

  const recentTasks = useMemo(() => {
    return [...tasks]
      .sort((a, b) => {
        const timeA = a.createdAt ? a.createdAt.getTime() : 0;
        const timeB = b.createdAt ? b.createdAt.getTime() : 0;
        return timeB - timeA;
      })
      .slice(0, 5);
  }, [tasks]);

  return (
    <div>
      <div className="page-header">
        <div className="page-header-copy">
          <h1>Welcome, {user?.name || 'Student'}</h1>
          <p className="page-lead">
            Overview of your active coursework, upcoming deadlines, and recent task records.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/courses" className="btn">
            Courses
          </Link>
          <Link to="/tasks" className="btn">
            View All Tasks
          </Link>
          <Link to="/tasks/new" className="btn btn-primary">
            Create Task
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingBlock message="Fetching your coursework summary from MongoDB..." />
      ) : error ? (
        <ErrorBlock
          title="Could not load dashboard"
          message={error}
          onRetry={loadDashboardTasks}
        />
      ) : (
        <>
          <section aria-label="Coursework statistics" className="ledger-strip">
            <div className="ledger-cell">
              <div className="ledger-label">Total Tasks</div>
              <div className="ledger-value">{stats.total}</div>
              <div className="ledger-note">Active records in your account</div>
            </div>
            <div className="ledger-cell">
              <div className="ledger-label">Pending Tasks</div>
              <div className="ledger-value">{stats.pending}</div>
              <div className="ledger-note">Awaiting submission</div>
            </div>
            <div className="ledger-cell">
              <div className="ledger-label">Completed Tasks</div>
              <div className="ledger-value">{stats.completed}</div>
              <div className="ledger-note">Submitted assignments</div>
            </div>
            <div className="ledger-cell">
              <div className="ledger-label">Overdue Deadlines</div>
              <div className="ledger-value">{stats.overdue}</div>
              <div className="ledger-note">Pending past due date</div>
            </div>
          </section>

          <div className="workspace-split">
            <section className="sheet" aria-labelledby="upcoming-heading">
              <div className="sheet-header">
                <h2 id="upcoming-heading">Upcoming Deadlines</h2>
                <Link to="/tasks">Open full task list</Link>
              </div>

              {upcomingDeadlines.length === 0 ? (
                <EmptyBlock
                  inline
                  title={
                    stats.total === 0
                      ? 'No coursework tasks recorded yet'
                      : 'No pending deadlines scheduled'
                  }
                  description={
                    stats.total === 0
                      ? 'Create your first individual or group task to track upcoming submission dates here.'
                      : 'All tasks with a deadline have been completed, or your pending tasks do not have a due date set.'
                  }
                  actionLabel="Create Task"
                  actionTo="/tasks/new"
                />
              ) : (
                <ul className="record-list">
                  {upcomingDeadlines.map((task) => (
                    <li key={task.id} className="record-item">
                      <div className="record-top">
                        <Link to={`/tasks/${task.id}`} className="record-title-link">
                          {task.title}
                        </Link>
                        <DeadlineTag deadline={task.deadline} status={task.status} />
                      </div>
                      <div className="record-meta-row">
                        <div className="badge-cluster">
                          <PriorityBadge priority={task.priority} />
                          <TaskTypeBadge taskType={task.taskType} />
                        </div>
                        <span className="field-hint">
                          Due: {formatDateTime(task.deadline)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="sheet" aria-labelledby="recent-heading">
              <div className="sheet-header">
                <h2 id="recent-heading">Recent Tasks</h2>
                <Link to="/tasks/new">Add new</Link>
              </div>

              {recentTasks.length === 0 ? (
                <EmptyBlock
                  inline
                  title="No recent tasks"
                  description="Tasks you create or join will appear here in reverse chronological order."
                  actionLabel="Create Task"
                  actionTo="/tasks/new"
                />
              ) : (
                <ul className="record-list">
                  {recentTasks.map((task) => (
                    <li key={task.id} className="record-item">
                      <div className="record-top">
                        <Link to={`/tasks/${task.id}`} className="record-title-link">
                          {task.title}
                        </Link>
                        <TaskStatusBadge status={task.status} />
                      </div>
                      <div className="record-meta-row">
                        <TaskTypeBadge taskType={task.taskType} />
                        <span className="field-hint">
                          Added {formatDateTime(task.createdAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
