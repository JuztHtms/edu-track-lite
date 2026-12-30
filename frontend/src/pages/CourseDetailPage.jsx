import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import {
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  NoticeBanner,
} from '../components/StateBlocks.jsx';
import { CourseRoleBadge, CourseTypeBadge } from '../components/StatusBadges.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import {
  deleteCustomCourse,
  enrollInCourse,
  fetchCourseDetail,
  fetchCourseMembers,
  leaveCourse,
} from '../services/courses.js';
import { formatDateTime } from '../utils/bson.js';
import { isValidObjectId } from '../utils/validation.js';

export function CourseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState('');
  const [membersError, setMembersError] = useState('');

  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useDocumentTitle(
    course ? `${course.courseCode} ${course.courseName}` : 'Course Detail'
  );

  const loadCourseData = useCallback(async () => {
    if (!isValidObjectId(id || '')) {
      setError('Invalid Course ID format.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    setMembersError('');
    try {
      const detail = await fetchCourseDetail(id);
      if (!detail) {
        setError('Course not found or you do not have access to view it.');
        setCourse(null);
        setMembers([]);
        return;
      }

      setCourse(detail);

      if (detail.isEnrolled) {
        setLoadingMembers(true);
        try {
          const memberList = await fetchCourseMembers(detail.id);
          setMembers(memberList);
        } catch (memberErr) {
          setMembers([]);
          setMembersError(
            memberErr?.message || 'Unable to load the course member list.'
          );
        } finally {
          setLoadingMembers(false);
        }
      } else {
        setMembers([]);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load course details.');
      setCourse(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCourseData();
  }, [loadCourseData]);

  async function handleEnroll() {
    if (!course) return;
    setEnrolling(true);
    setActionError('');
    setNotice('');
    try {
      const result = await enrollInCourse(course.id);
      setNotice(result.message || 'Enrolled in course.');
      await loadCourseData();
    } catch (err) {
      setActionError(err?.message || 'Failed to enroll in this course.');
    } finally {
      setEnrolling(false);
    }
  }

  async function handleConfirmLeave() {
    if (!course) return;
    setLeaving(true);
    setActionError('');
    try {
      const result = await leaveCourse(course.id);
      navigate('/courses', {
        replace: true,
        state: {
          flashMessage:
            result.message ||
            `Left ${course.courseCode} - ${course.courseName}.`,
        },
      });
    } catch (err) {
      setActionError(err?.message || 'Could not leave this course.');
      setConfirmLeaveOpen(false);
    } finally {
      setLeaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!course) return;
    setDeleting(true);
    setActionError('');
    try {
      const result = await deleteCustomCourse(course.id);
      navigate('/courses', {
        replace: true,
        state: {
          flashMessage:
            result.message ||
            `Deleted custom course ${course.courseCode} - ${course.courseName}.`,
        },
      });
    } catch (err) {
      setActionError(err?.message || 'Could not delete this custom course.');
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleCopyCode() {
    if (!course?.joinCode || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(course.joinCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setActionError('Unable to copy invitation code.');
    }
  }

  if (loading) {
    return <LoadingBlock message="Loading course specification and members..." />;
  }

  if (error || !course) {
    return (
      <div className="form-stack">
        <Link to="/courses" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
          Back to Courses
        </Link>
        <ErrorBlock
          title="Course unavailable"
          message={error || 'Course record could not be found.'}
          onRetry={loadCourseData}
        />
      </div>
    );
  }

  const isCustomOwner =
    course.courseType === 'custom' && course.membershipRole === 'owner';
  const hasOtherMembers = course.memberCount > 1;

  return (
    <div>
      <div style={{ marginBottom: '0.75rem' }}>
        <Link to="/courses">Back to Courses</Link>
      </div>

      <div className="page-header">
        <div className="page-header-copy">
          <div className="course-title-row">
            <span className="course-code-tag">{course.courseCode}</span>
            <h1>{course.courseName}</h1>
          </div>
          <div className="badge-cluster" style={{ marginTop: '0.625rem' }}>
            <CourseTypeBadge courseType={course.courseType} />
            {course.isEnrolled ? (
              <CourseRoleBadge role={course.membershipRole} />
            ) : null}
            <span className="status-tag">
              {course.memberCount === 1
                ? '1 active member'
                : `${course.memberCount} active members`}
            </span>
          </div>
        </div>

        <div className="page-actions">
          {course.isEnrolled ? (
            <>
              <Link
                to={`/tasks/new?course_id=${course.id}`}
                className="btn btn-primary"
              >
                Create Task
              </Link>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirmLeaveOpen(true)}
                disabled={isCustomOwner && hasOtherMembers}
              >
                Leave Course
              </button>
              {isCustomOwner ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={hasOtherMembers}
                >
                  Delete Course
                </button>
              ) : null}
            </>
          ) : course.courseType === 'catalog' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleEnroll}
              disabled={enrolling}
            >
              {enrolling ? 'Enrolling...' : 'Enroll in Course'}
            </button>
          ) : null}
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

      {isCustomOwner && hasOtherMembers ? (
        <div style={{ marginBottom: '1rem' }}>
          <NoticeBanner
            variant="info"
            message="As the owner of this custom course, you cannot leave or delete it while other active members remain enrolled."
          />
        </div>
      ) : null}

      <div className="workspace-split">
        <section className="sheet" aria-labelledby="course-spec-heading">
          <div className="sheet-header">
            <h2 id="course-spec-heading">Course Overview</h2>
          </div>
          <div className="sheet-padded form-stack">
            <div>
              <h3 style={{ marginBottom: '0.375rem' }}>Description</h3>
              {course.description ? (
                <p className="answer-pre">{course.description}</p>
              ) : (
                <p className="field-hint">No description recorded for this course.</p>
              )}
            </div>

            <dl className="kv-grid">
              <div className="kv-row">
                <dt className="kv-term">Course Code</dt>
                <dd className="kv-detail mono">{course.courseCode}</dd>
              </div>
              <div className="kv-row">
                <dt className="kv-term">Course Type</dt>
                <dd className="kv-detail">
                  {course.courseType === 'custom'
                    ? 'Custom (Invitation Code)'
                    : 'Catalog'}
                </dd>
              </div>
              {course.courseType === 'custom' && course.joinCode ? (
                <div className="kv-row">
                  <dt className="kv-term">Invitation Code</dt>
                  <dd className="kv-detail">
                    <div className="join-code-box">
                      <span className="join-code-value">{course.joinCode}</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={handleCopyCode}
                      >
                        {copiedCode ? 'Copied' : 'Copy Code'}
                      </button>
                    </div>
                  </dd>
                </div>
              ) : null}
              {course.lecturer ? (
                <div className="kv-row">
                  <dt className="kv-term">Lecturer</dt>
                  <dd className="kv-detail">{course.lecturer}</dd>
                </div>
              ) : null}
              {course.semester ? (
                <div className="kv-row">
                  <dt className="kv-term">Semester</dt>
                  <dd className="kv-detail">{course.semester}</dd>
                </div>
              ) : null}
              {course.academicYear ? (
                <div className="kv-row">
                  <dt className="kv-term">Academic Year</dt>
                  <dd className="kv-detail">{course.academicYear}</dd>
                </div>
              ) : null}
              {course.credits !== null ? (
                <div className="kv-row">
                  <dt className="kv-term">Credits (SKS)</dt>
                  <dd className="kv-detail">{course.credits}</dd>
                </div>
              ) : null}
              {course.joinedAt ? (
                <div className="kv-row">
                  <dt className="kv-term">Joined At</dt>
                  <dd className="kv-detail">{formatDateTime(course.joinedAt)}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        </section>

        <section className="sheet" aria-labelledby="course-members-heading">
          <div className="sheet-header">
            <h2 id="course-members-heading">
              Course Members ({course.isEnrolled ? members.length : course.memberCount})
            </h2>
          </div>

          {!course.isEnrolled ? (
            <EmptyBlock
              inline
              title="Enroll to view members"
              description="Only active members of a course can view its member roster and create tasks under it."
              actionLabel={enrolling ? 'Enrolling...' : 'Enroll in Course'}
              onAction={handleEnroll}
            />
          ) : loadingMembers ? (
            <LoadingBlock inline message="Loading course members..." />
          ) : membersError ? (
            <ErrorBlock
              inline
              title="Unable to load members"
              message={membersError}
              onRetry={loadCourseData}
            />
          ) : members.length === 0 ? (
            <EmptyBlock
              inline
              title="No active members"
              description="Active course members will appear here."
            />
          ) : (
            <ul className="record-list">
              {members.map((member) => (
                <li key={member.id} className="record-item">
                  <div className="record-top">
                    <span className="record-title-text">
                      {member.name}
                      {member.isCurrentUser ? ' (You)' : ''}
                    </span>
                    <CourseRoleBadge role={member.role} />
                  </div>
                  <div className="record-meta-row">
                    <span className="field-hint">
                      {[member.studentId, member.programStudy]
                        .filter(Boolean)
                        .join(' | ') || 'Student member'}
                    </span>
                    <span className="field-hint">
                      Joined {formatDateTime(member.joinedAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmLeaveOpen}
        title="Leave Course"
        description={
          isCustomOwner
            ? `Leave "${course.courseCode} - ${course.courseName}"? As the sole owner, leaving will deactivate this custom course.`
            : `Leave "${course.courseCode} - ${course.courseName}"? You must enroll again before creating new tasks in this course.`
        }
        confirmLabel="Leave Course"
        cancelLabel="Cancel"
        danger
        busy={leaving}
        onConfirm={handleConfirmLeave}
        onCancel={() => setConfirmLeaveOpen(false)}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Custom Course"
        description={`Delete "${course.courseCode} - ${course.courseName}"? This custom course will be deactivated and removed from your courses list.`}
        confirmLabel="Delete Course"
        cancelLabel="Cancel"
        danger
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
