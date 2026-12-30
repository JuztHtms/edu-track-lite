// PHP ext-mongodb serializes ObjectId as {"$oid": "..."} and UTCDateTime as {"$date": {"$numberLong": "..."}}.
export function unwrapOid(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && typeof value.$oid === 'string') {
    return value.$oid;
  }
  return '';
}

export function parseMongoDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === 'object' && value.$date !== undefined) {
    const raw = value.$date;
    if (typeof raw === 'number' || typeof raw === 'string') {
      const parsed = new Date(typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    if (raw && typeof raw === 'object' && raw.$numberLong !== undefined) {
      const parsed = new Date(Number(raw.$numberLong));
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }
  return null;
}

export function normalizeAttachment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    fileId: String(raw.file_id || ''),
    originalName: String(raw.original_name || raw.name || 'attachment'),
    mimeType: String(raw.mime_type || 'application/octet-stream'),
    size: Number(raw.size || 0),
    uploadedAt: parseMongoDate(raw.uploaded_at),
  };
}

export function normalizeTask(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const attachments = Array.isArray(raw.attachments)
    ? raw.attachments.map(normalizeAttachment).filter(Boolean)
    : [];

  return {
    id: unwrapOid(raw._id) || String(raw.id || ''),
    taskType: String(raw.task_type || 'individual'),
    title: String(raw.title || ''),
    description: String(raw.description || ''),
    ownerId: unwrapOid(raw.owner_id),
    courseId: unwrapOid(raw.course_id),
    projectId: unwrapOid(raw.project_id),
    parentTaskId: unwrapOid(raw.parent_task_id),
    createdBy: unwrapOid(raw.created_by),
    assignedTo: unwrapOid(raw.assigned_to),
    status: String(raw.status || 'todo'),
    priority: String(raw.priority || 'medium'),
    deadline: parseMongoDate(raw.deadline),
    attachments,
    createdAt: parseMongoDate(raw.created_at),
    updatedAt: parseMongoDate(raw.updated_at),
  };
}

export function normalizeSubmission(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const files = Array.isArray(raw.files)
    ? raw.files.map((f) => ({
        fileId: String(f.file_id || ''),
        name: String(f.name || f.original_name || 'submission-file'),
        mimeType: String(f.mime_type || 'application/octet-stream'),
        size: Number(f.size || 0),
      }))
    : [];

  return {
    submissionId: String(raw.submission_id || unwrapOid(raw._id) || ''),
    version: Number(raw.version || 1),
    answerText: String(raw.answer_text || ''),
    status: String(raw.status || 'active'),
    submittedAt: parseMongoDate(raw.submitted_at),
    files,
  };
}

export function normalizeCourse(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || unwrapOid(raw._id) || '');
  if (!id) return null;

  const rawType = String(raw.course_type || 'catalog').toLowerCase();

  return {
    id,
    courseCode: String(raw.course_code || '').trim(),
    courseName: String(raw.course_name || '').trim(),
    courseType: rawType === 'custom' ? 'custom' : 'catalog',
    description: String(raw.description || '').trim(),
    isActive: raw.is_active !== false,
    createdBy: unwrapOid(raw.created_by) || (raw.created_by ? String(raw.created_by) : ''),
    joinCode: raw.join_code ? String(raw.join_code).trim() : '',
    lecturer: raw.lecturer ? String(raw.lecturer).trim() : '',
    semester: raw.semester ? String(raw.semester).trim() : '',
    academicYear: raw.academic_year ? String(raw.academic_year).trim() : '',
    credits: raw.credits !== undefined && raw.credits !== null ? Number(raw.credits) : null,
    memberCount: Number.isFinite(Number(raw.member_count)) ? Number(raw.member_count) : 0,
    isEnrolled: Boolean(raw.is_enrolled),
    membershipRole: raw.membership_role ? String(raw.membership_role) : '',
    membershipStatus: raw.membership_status ? String(raw.membership_status) : '',
    joinedAt: parseMongoDate(raw.joined_at),
    createdAt: parseMongoDate(raw.created_at),
    updatedAt: parseMongoDate(raw.updated_at),
  };
}

export function normalizeCourseMember(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const userId = String(raw.user_id || unwrapOid(raw.user_id) || '');
  if (!userId) return null;

  return {
    id: String(raw.id || unwrapOid(raw._id) || userId),
    courseId: String(raw.course_id || unwrapOid(raw.course_id) || ''),
    userId,
    name: String(raw.name || 'Student'),
    studentId: raw.student_id ? String(raw.student_id) : '',
    programStudy: raw.program_study ? String(raw.program_study) : '',
    role: String(raw.role || 'student'),
    status: String(raw.status || 'active'),
    joinedAt: parseMongoDate(raw.joined_at),
    isCurrentUser: Boolean(raw.is_current_user),
  };
}

export function formatCourseLabel(course) {
  if (!course) return '';
  if (course.courseCode && course.courseName) {
    return `${course.courseCode} - ${course.courseName}`;
  }
  return course.courseName || course.courseCode || 'Untitled Course';
}

export function formatDateTime(date) {
  const parsed = parseMongoDate(date);
  if (!parsed) return 'Not set';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(parsed) + ' WIB';
}

// Formats a Date into YYYY-MM-DDTHH:mm in Asia/Jakarta for <input type="datetime-local">.
export function toJakartaDateTimeLocalValue(date) {
  const parsed = parseMongoDate(date);
  if (!parsed) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(parsed);

  const map = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export function getDeadlineMeta(deadline, status) {
  const parsed = parseMongoDate(deadline);
  if (!parsed) {
    return { kind: 'none', label: 'No deadline' };
  }
  if (status === 'done') {
    return { kind: 'completed', label: `Due ${formatDateTime(parsed)}` };
  }

  const diffMs = parsed.getTime() - Date.now();
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffHours / 24);

  if (diffMs < 0) {
    const overdueDays = Math.max(1, Math.ceil(Math.abs(diffHours) / 24));
    return {
      kind: 'overdue',
      label: overdueDays === 1 ? 'Overdue (< 24h)' : `Overdue (${overdueDays}d)`,
    };
  }
  if (diffHours <= 24) {
    return { kind: 'soon', label: 'Due within 24h' };
  }
  if (diffDays <= 3) {
    return { kind: 'soon', label: `Due in ${diffDays} days` };
  }
  return { kind: 'scheduled', label: `Due in ${diffDays} days` };
}

export function formatBytes(bytes) {
  const value = Number(bytes || 0);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}
