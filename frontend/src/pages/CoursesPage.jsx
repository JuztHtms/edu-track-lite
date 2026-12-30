import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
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
  createCustomCourse,
  enrollInCourse,
  fetchCatalogCourses,
  fetchMyCourses,
  joinCourseByCode,
  leaveCourse,
} from '../services/courses.js';

const TABS = [
  { id: 'my', label: 'My Courses' },
  { id: 'browse', label: 'Browse Courses' },
  { id: 'create', label: 'Create Custom Course' },
  { id: 'join', label: 'Join with Code' },
];

function isValidTab(value) {
  return TABS.some((tab) => tab.id === value);
}

function formatMemberCount(count) {
  return count === 1 ? '1 member' : `${count} members`;
}

export function CoursesPage() {
  useDocumentTitle('Courses');
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = (searchParams.get('tab') || '').toLowerCase().trim();
  const activeTab = isValidTab(rawTab) ? rawTab : 'my';
  const tabRefs = useRef({});

  const [myCourses, setMyCourses] = useState([]);
  const [loadingMy, setLoadingMy] = useState(true);
  const [myError, setMyError] = useState('');

  const [catalogCourses, setCatalogCourses] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');

  const [notice, setNotice] = useState(() => location.state?.flashMessage || '');
  const [actionError, setActionError] = useState('');
  const [enrollingId, setEnrollingId] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  const [courseToLeave, setCourseToLeave] = useState(null);
  const [leaving, setLeaving] = useState(false);

  const [createForm, setCreateForm] = useState({
    course_code: '',
    course_name: '',
    description: '',
    lecturer: '',
    semester: '',
    academic_year: '',
    credits: '',
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdCourse, setCreatedCourse] = useState(null);

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinedCourse, setJoinedCourse] = useState(null);

  function selectTab(tabId) {
    if (!isValidTab(tabId)) return;
    setActionError('');
    setSearchParams({ tab: tabId }, { replace: true });
    const tabButton = tabRefs.current[tabId];
    if (tabButton && typeof tabButton.scrollIntoView === 'function') {
      tabButton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      const button = tabRefs.current[targetTab.id];
      if (button) button.focus();
    }
  }

  const loadMyCourses = useCallback(async () => {
    setLoadingMy(true);
    setMyError('');
    try {
      const list = await fetchMyCourses();
      setMyCourses(list);
    } catch (err) {
      setMyError(err?.message || 'Unable to load your enrolled courses from /api/my_courses.php.');
    } finally {
      setLoadingMy(false);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError('');
    try {
      const list = await fetchCatalogCourses();
      setCatalogCourses(list);
    } catch (err) {
      setCatalogError(err?.message || 'Unable to load the course catalog from /api/courses.php.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadMyCourses(), loadCatalog()]);
  }, [loadMyCourses, loadCatalog]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const filteredCatalog = useMemo(() => {
    const query = catalogQuery.trim().toLowerCase();
    if (!query) return catalogCourses;
    return catalogCourses.filter((course) => {
      const hay = `${course.courseCode} ${course.courseName} ${course.description} ${course.lecturer}`.toLowerCase();
      return hay.includes(query);
    });
  }, [catalogCourses, catalogQuery]);

  async function handleEnroll(course) {
    setEnrollingId(course.id);
    setActionError('');
    setNotice('');
    try {
      const result = await enrollInCourse(course.id);
      setNotice(
        result.message || `Enrolled in ${course.courseCode} - ${course.courseName}.`
      );
      await refreshAll();
    } catch (err) {
      setActionError(err?.message || 'Could not enroll in this course.');
    } finally {
      setEnrollingId('');
    }
  }

  async function handleConfirmLeave() {
    if (!courseToLeave) return;
    setLeaving(true);
    setActionError('');
    setNotice('');
    try {
      const result = await leaveCourse(courseToLeave.id);
      setNotice(
        result.message || `You left ${courseToLeave.courseCode} - ${courseToLeave.courseName}.`
      );
      setCourseToLeave(null);
      await refreshAll();
    } catch (err) {
      setActionError(err?.message || 'Could not leave this course.');
      setCourseToLeave(null);
    } finally {
      setLeaving(false);
    }
  }

  async function handleCopyCode(code) {
    if (!code || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? '' : prev));
      }, 2000);
    } catch {
      setActionError('Unable to copy invitation code to clipboard.');
    }
  }

  function handleCreateFieldChange(event) {
    const { name, value } = event.target;
    setCreateForm((prev) => ({ ...prev, [name]: value }));
    if (createError) setCreateError('');
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setCreateError('');
    setCreatedCourse(null);

    const code = createForm.course_code.trim().toUpperCase();
    const name = createForm.course_name.trim();

    if (code.length < 2 || code.length > 20) {
      setCreateError('Course code must be between 2 and 20 characters.');
      return;
    }
    if (name.length < 3 || name.length > 120) {
      setCreateError('Course name must be between 3 and 120 characters.');
      return;
    }

    const payload = {
      course_code: code,
      course_name: name,
      description: createForm.description.trim(),
    };
    if (createForm.lecturer.trim()) payload.lecturer = createForm.lecturer.trim();
    if (createForm.semester.trim()) payload.semester = createForm.semester.trim();
    if (createForm.academic_year.trim()) payload.academic_year = createForm.academic_year.trim();
    if (createForm.credits.trim()) payload.credits = Number(createForm.credits.trim());

    setCreating(true);
    try {
      const result = await createCustomCourse(payload);
      setCreatedCourse(result.course);
      setCreateForm({
        course_code: '',
        course_name: '',
        description: '',
        lecturer: '',
        semester: '',
        academic_year: '',
        credits: '',
      });
      setNotice(result.message || 'Custom course created.');
      await loadMyCourses();
    } catch (err) {
      setCreateError(err?.message || 'Failed to create custom course.');
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinSubmit(event) {
    event.preventDefault();
    setJoinError('');
    setJoinedCourse(null);

    const code = joinCodeInput.trim().toUpperCase();
    if (!code || code.length < 6) {
      setJoinError('Enter a valid invitation code (at least 6 characters).');
      return;
    }

    setJoining(true);
    try {
      const result = await joinCourseByCode(code);
      setJoinedCourse(result.course);
      setJoinCodeInput('');
      setNotice(result.message || 'Joined custom course.');
      await loadMyCourses();
    } catch (err) {
      setJoinError(err?.message || 'Unable to join course with that invitation code.');
    } finally {
      setJoining(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-copy">
          <h1>Courses</h1>
          <p className="page-lead">
            Manage your enrolled courses, browse the catalog, create a custom study course, or join classmates with an invitation code.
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

      <div className="tab-bar" role="tablist" aria-label="Course management views">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          const badgeCount =
            tab.id === 'my' && !loadingMy && !myError
              ? myCourses.length
              : tab.id === 'browse' && !loadingCatalog && !catalogError
              ? catalogCourses.length
              : null;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`courses-tab-${tab.id}`}
              type="button"
              role="tab"
              className="tab-btn"
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              <span>{tab.label}</span>
              {badgeCount !== null ? (
                <span className="tab-count">{badgeCount}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeTab === 'my' ? (
        <section role="tabpanel" aria-labelledby="courses-tab-my">
          {loadingMy ? (
            <LoadingBlock message="Loading your enrolled courses from /api/my_courses.php..." />
          ) : myError ? (
            <ErrorBlock
              title="Failed to load your courses"
              message={myError}
              onRetry={loadMyCourses}
            />
          ) : myCourses.length === 0 ? (
            <div className="state-box">
              <p className="state-title">You have not joined any courses yet</p>
              <p className="state-copy">
                Enroll in a catalog course, create a custom course for your study group, or join using an invitation code before creating tasks.
              </p>
              <div className="inline-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => selectTab('browse')}
                >
                  Browse Courses
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => selectTab('create')}
                >
                  Create Custom Course
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => selectTab('join')}
                >
                  Join with Code
                </button>
              </div>
            </div>
          ) : (
            <section className="sheet" aria-label="Enrolled courses">
              <div className="sheet-header">
                <h2>Enrolled Courses ({myCourses.length})</h2>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={refreshAll}
                  disabled={loadingMy || loadingCatalog}
                >
                  {loadingMy ? 'Refreshing...' : 'Refresh Courses'}
                </button>
              </div>
              <ul className="record-list">
                {myCourses.map((course) => {
                  const ownerBlockedFromLeaving =
                    course.courseType === 'custom' &&
                    course.membershipRole === 'owner' &&
                    course.memberCount > 1;

                  return (
                    <li key={course.id} className="record-item">
                      <div className="record-top">
                        <div className="course-title-row">
                          <span className="course-code-tag">{course.courseCode}</span>
                          <Link
                            to={`/courses/${course.id}`}
                            className="record-title-link"
                          >
                            {course.courseName}
                          </Link>
                        </div>
                        <div className="badge-cluster">
                          <CourseTypeBadge courseType={course.courseType} />
                          <CourseRoleBadge role={course.membershipRole} />
                          <span className="status-tag">
                            {formatMemberCount(course.memberCount)}
                          </span>
                        </div>
                      </div>

                      {course.description ? (
                        <p className="record-desc">{course.description}</p>
                      ) : null}

                      <div className="record-meta-row">
                        <div className="inline-actions">
                          {course.courseType === 'custom' && course.joinCode ? (
                            <div className="join-code-box">
                              <span className="field-hint">Code:</span>
                              <span className="join-code-value">{course.joinCode}</span>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => handleCopyCode(course.joinCode)}
                              >
                                {copiedCode === course.joinCode ? 'Copied' : 'Copy Code'}
                              </button>
                            </div>
                          ) : null}

                          {course.lecturer ? (
                            <span className="field-hint">
                              Lecturer: {course.lecturer}
                            </span>
                          ) : null}
                        </div>

                        <div className="row-actions">
                          <Link
                            to={`/courses/${course.id}`}
                            className="btn btn-sm"
                          >
                            Details
                          </Link>
                          <Link
                            to={`/tasks/new?course_id=${course.id}`}
                            className="btn btn-sm btn-primary"
                          >
                            New Task
                          </Link>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setCourseToLeave(course)}
                            disabled={ownerBlockedFromLeaving}
                            title={
                              ownerBlockedFromLeaving
                                ? 'Owners cannot leave a custom course while other active members remain.'
                                : undefined
                            }
                          >
                            Leave
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </section>
      ) : null}

      {activeTab === 'browse' ? (
        <section role="tabpanel" aria-labelledby="courses-tab-browse">
          <search aria-label="Search course catalog">
            <div className="filter-bar" style={{ gridTemplateColumns: '1fr' }}>
              <div className="field-group">
                <label htmlFor="catalog-search" className="field-label">
                  Search Catalog Courses
                </label>
                <input
                  id="catalog-search"
                  type="search"
                  className="input-control"
                  placeholder="Filter by course code, course name, lecturer, or description..."
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                />
              </div>
            </div>
          </search>

          {loadingCatalog ? (
            <LoadingBlock message="Loading catalog courses from /api/courses.php..." />
          ) : catalogError ? (
            <ErrorBlock
              title="Failed to load course catalog"
              message={catalogError}
              onRetry={loadCatalog}
            />
          ) : catalogCourses.length === 0 ? (
            <div className="state-box">
              <p className="state-title">No catalog courses are published yet</p>
              <p className="state-copy">
                The catalog is populated by the application administrator via MongoDB. You can create a custom course for your study group right now.
              </p>
              <div className="inline-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => selectTab('create')}
                >
                  Create Custom Course
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={loadCatalog}
                  disabled={loadingCatalog}
                >
                  {loadingCatalog ? 'Refreshing...' : 'Refresh Courses'}
                </button>
              </div>
            </div>
          ) : filteredCatalog.length === 0 ? (
            <EmptyBlock
              title="No catalog courses match your search"
              description="Try a different course code or keyword, or clear the search field."
              actionLabel="Clear Search"
              onAction={() => setCatalogQuery('')}
            />
          ) : (
            <section className="sheet" aria-label="Course catalog">
              <div className="sheet-header">
                <h2>
                  Available Catalog ({filteredCatalog.length} of {catalogCourses.length})
                </h2>
                <button
                  type="button"
                  className="btn btn-sm btn-quiet"
                  onClick={loadCatalog}
                  disabled={loadingCatalog}
                >
                  {loadingCatalog ? 'Refreshing...' : 'Refresh Courses'}
                </button>
              </div>
              <ul className="record-list">
                {filteredCatalog.map((course) => (
                  <li key={course.id} className="record-item">
                    <div className="record-top">
                      <div className="course-title-row">
                        <span className="course-code-tag">{course.courseCode}</span>
                        <Link
                          to={`/courses/${course.id}`}
                          className="record-title-link"
                        >
                          {course.courseName}
                        </Link>
                      </div>
                      <div className="badge-cluster">
                        <CourseTypeBadge courseType="catalog" />
                        <span className="status-tag">
                          {formatMemberCount(course.memberCount)}
                        </span>
                        {course.isEnrolled ? (
                          <span className="status-tag status-tag-done">Enrolled</span>
                        ) : null}
                      </div>
                    </div>

                    {course.description ? (
                      <p className="record-desc">{course.description}</p>
                    ) : null}

                    <div className="record-meta-row">
                      <div className="field-hint">
                        {[
                          course.lecturer ? `Lecturer: ${course.lecturer}` : '',
                          course.semester ? `Semester: ${course.semester}` : '',
                          course.credits ? `${course.credits} SKS` : '',
                        ]
                          .filter(Boolean)
                          .join(' | ') || 'Managed catalog course'}
                      </div>

                      <div className="row-actions">
                        <Link
                          to={`/courses/${course.id}`}
                          className="btn btn-sm"
                        >
                          Details
                        </Link>
                        {course.isEnrolled ? (
                          <Link
                            to={`/tasks/new?course_id=${course.id}`}
                            className="btn btn-sm"
                          >
                            Create Task
                          </Link>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => handleEnroll(course)}
                            disabled={enrollingId === course.id}
                          >
                            {enrollingId === course.id ? 'Enrolling...' : 'Enroll'}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>
      ) : null}

      {activeTab === 'create' ? (
        <section
          role="tabpanel"
          aria-labelledby="courses-tab-create"
          className="sheet sheet-padded"
        >
          <div className="form-stack">
            <div>
              <h2 id="create-course-heading">Create Custom Course</h2>
              <p className="page-lead">
                Create a study course and share the generated invitation code with classmates. You will be registered as the course owner automatically.
              </p>
            </div>

            {createError ? <NoticeBanner variant="error" message={createError} /> : null}

            {createdCourse ? (
              <div className="banner banner-success" role="status">
                <div className="banner-stack">
                  <span>
                    Created <strong>{createdCourse.courseCode}</strong> ({createdCourse.courseName}). Share this invitation code with classmates:
                  </span>
                  <div className="inline-actions">
                    <div className="join-code-box">
                      <span className="join-code-value">{createdCourse.joinCode}</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleCopyCode(createdCourse.joinCode)}
                      >
                        {copiedCode === createdCourse.joinCode ? 'Copied' : 'Copy Code'}
                      </button>
                    </div>
                    <Link
                      to={`/courses/${createdCourse.id}`}
                      className="btn btn-sm"
                    >
                      Open Course Details
                    </Link>
                    <Link
                      to={`/tasks/new?course_id=${createdCourse.id}`}
                      className="btn btn-sm btn-primary"
                    >
                      Create Task
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}

            <form
              className="form-stack"
              aria-labelledby="create-course-heading"
              onSubmit={handleCreateSubmit}
              noValidate
            >
              <div className="form-grid-two">
                <div className="field-group">
                  <label htmlFor="custom-course-code" className="field-label">
                    Course Code<span className="field-required" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="custom-course-code"
                    name="course_code"
                    type="text"
                    className="input-control mono"
                    maxLength={20}
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="e.g. IF301-SG"
                    aria-describedby="course-code-hint"
                    value={createForm.course_code}
                    onChange={handleCreateFieldChange}
                    required
                    disabled={creating}
                  />
                  <span id="course-code-hint" className="field-hint">
                    2 to 20 characters (letters, numbers, hyphen, or underscore).
                  </span>
                </div>

                <div className="field-group">
                  <label htmlFor="custom-course-name" className="field-label">
                    Course Name<span className="field-required" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="custom-course-name"
                    name="course_name"
                    type="text"
                    className="input-control"
                    maxLength={120}
                    enterKeyHint="next"
                    placeholder="e.g. Distributed Systems Study Group"
                    value={createForm.course_name}
                    onChange={handleCreateFieldChange}
                    required
                    disabled={creating}
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="custom-course-desc" className="field-label">
                  Description
                </label>
                <textarea
                  id="custom-course-desc"
                  name="description"
                  className="textarea-control"
                  maxLength={1000}
                  placeholder="Optional summary of topics, group goals, or schedule notes..."
                  value={createForm.description}
                  onChange={handleCreateFieldChange}
                  disabled={creating}
                />
              </div>

              <div className="form-grid-two">
                <div className="field-group">
                  <label htmlFor="custom-course-lecturer" className="field-label">
                    Lecturer (optional)
                  </label>
                  <input
                    id="custom-course-lecturer"
                    name="lecturer"
                    type="text"
                    className="input-control"
                    maxLength={100}
                    placeholder="Lecturer name if applicable"
                    value={createForm.lecturer}
                    onChange={handleCreateFieldChange}
                    disabled={creating}
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="custom-course-semester" className="field-label">
                    Semester (optional)
                  </label>
                  <input
                    id="custom-course-semester"
                    name="semester"
                    type="text"
                    className="input-control"
                    maxLength={50}
                    placeholder="e.g. Odd 2026"
                    value={createForm.semester}
                    onChange={handleCreateFieldChange}
                    disabled={creating}
                  />
                </div>
              </div>

              <div className="inline-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating}
                >
                  {creating ? 'Creating course...' : 'Create Custom Course'}
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}

      {activeTab === 'join' ? (
        <section
          role="tabpanel"
          aria-labelledby="courses-tab-join"
          className="sheet sheet-padded"
        >
          <div className="form-stack">
            <div>
              <h2 id="join-course-heading">Join with Invitation Code</h2>
              <p className="page-lead">
                Enter the invitation code provided by a custom course owner to join as a student member.
              </p>
            </div>

            {joinError ? <NoticeBanner variant="error" message={joinError} /> : null}

            {joinedCourse ? (
              <div className="banner banner-success" role="status">
                <div className="banner-stack">
                  <span>
                    You joined <strong>{joinedCourse.courseCode}</strong> ({joinedCourse.courseName}).
                  </span>
                  <div className="inline-actions">
                    <Link
                      to={`/courses/${joinedCourse.id}`}
                      className="btn btn-sm"
                    >
                      Open Course Details
                    </Link>
                    <Link
                      to={`/tasks/new?course_id=${joinedCourse.id}`}
                      className="btn btn-sm btn-primary"
                    >
                      Create Task
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}

            <form
              className="form-stack"
              aria-labelledby="join-course-heading"
              onSubmit={handleJoinSubmit}
              noValidate
            >
              <div className="field-group" style={{ maxWidth: '24rem' }}>
                <label htmlFor="join-code-input" className="field-label">
                  Invitation Code<span className="field-required" aria-hidden="true">*</span>
                </label>
                <input
                  id="join-code-input"
                  name="join_code"
                  type="text"
                  className="input-control mono"
                  maxLength={24}
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  enterKeyHint="done"
                  placeholder="e.g. K7M9P2XR"
                  aria-describedby="join-code-hint"
                  value={joinCodeInput}
                  onChange={(e) => {
                    setJoinCodeInput(e.target.value);
                    if (joinError) setJoinError('');
                  }}
                  required
                  disabled={joining}
                />
                <span id="join-code-hint" className="field-hint">
                  Codes are case-insensitive; spaces are ignored automatically.
                </span>
              </div>

              <div className="inline-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={joining}
                >
                  {joining ? 'Joining course...' : 'Join Course'}
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(courseToLeave)}
        title="Leave Course"
        description={
          courseToLeave
            ? courseToLeave.courseType === 'custom' &&
              courseToLeave.membershipRole === 'owner'
              ? `Leave "${courseToLeave.courseCode} - ${courseToLeave.courseName}"? Since you are the sole member and owner, leaving will deactivate this custom course.`
              : `Leave "${courseToLeave.courseCode} - ${courseToLeave.courseName}"? You will no longer be able to create new tasks in this course unless you enroll again.`
            : ''
        }
        confirmLabel="Leave Course"
        cancelLabel="Cancel"
        danger
        busy={leaving}
        onConfirm={handleConfirmLeave}
        onCancel={() => setCourseToLeave(null)}
      />
    </div>
  );
}
