import { getDeadlineMeta } from '../utils/bson.js';

export function TaskStatusBadge({ status }) {
  if (status === 'done') {
    return <span className="status-tag status-tag-done">Status: Completed</span>;
  }
  return <span className="status-tag status-tag-warn">Status: Pending</span>;
}

export function PriorityBadge({ priority }) {
  const normalized = String(priority || 'medium').toLowerCase();
  if (normalized === 'high') {
    return <span className="status-tag status-tag-danger">Priority: High</span>;
  }
  if (normalized === 'low') {
    return <span className="status-tag">Priority: Low</span>;
  }
  return <span className="status-tag status-tag-warn">Priority: Medium</span>;
}

export function TaskTypeBadge({ taskType }) {
  if (taskType === 'group_main') {
    return <span className="status-tag status-tag-accent">Group Project</span>;
  }
  if (taskType === 'group_subtask') {
    return <span className="status-tag status-tag-accent">Group Subtask</span>;
  }
  return <span className="status-tag">Individual</span>;
}

export function DeadlineTag({ deadline, status }) {
  const meta = getDeadlineMeta(deadline, status);
  if (meta.kind === 'overdue') {
    return <span className="status-tag status-tag-danger">{meta.label}</span>;
  }
  if (meta.kind === 'soon') {
    return <span className="status-tag status-tag-warn">{meta.label}</span>;
  }
  if (meta.kind === 'completed') {
    return <span className="status-tag status-tag-done">{meta.label}</span>;
  }
  return <span className="status-tag">{meta.label}</span>;
}

export function SubmissionStatusBadge({ status }) {
  if (status === 'active') {
    return <span className="status-tag status-tag-done">Current Version</span>;
  }
  return <span className="status-tag">Superseded</span>;
}

export function CourseTypeBadge({ courseType }) {
  if (courseType === 'custom') {
    return <span className="status-tag status-tag-accent">Custom Course</span>;
  }
  return <span className="status-tag">Catalog</span>;
}

export function CourseRoleBadge({ role }) {
  if (role === 'owner') {
    return <span className="status-tag status-tag-done">Role: Owner</span>;
  }
  if (role === 'student') {
    return <span className="status-tag">Role: Student</span>;
  }
  return null;
}
