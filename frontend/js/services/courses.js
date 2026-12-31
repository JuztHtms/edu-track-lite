import { apiRequest } from '../core/api.js';
import { normalizeCourse, normalizeCourseMember } from '../core/bson.js';

export async function fetchCatalogCourses() {
  const response = await apiRequest('courses.php', { method: 'GET' });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeCourse).filter(Boolean);
}

export async function fetchMyCourses() {
  const response = await apiRequest('my_courses.php', { method: 'GET' });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeCourse).filter(Boolean);
}

export async function fetchCourseDetail(courseId) {
  const response = await apiRequest('course_detail.php', {
    method: 'GET',
    query: { id: courseId },
  });
  return normalizeCourse(response?.data);
}

export async function fetchCourseMembers(courseId) {
  const response = await apiRequest('course_members.php', {
    method: 'GET',
    query: { course_id: courseId },
  });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeCourseMember).filter(Boolean);
}

export async function enrollInCourse(courseId) {
  const response = await apiRequest('enroll_course.php', {
    method: 'POST',
    body: { course_id: courseId },
  });
  return {
    message: response?.message || 'Berhasil mengambil mata kuliah.',
    course: normalizeCourse(response?.data),
  };
}

export async function leaveCourse(courseId) {
  const response = await apiRequest('leave_course.php', {
    method: 'POST',
    body: { course_id: courseId },
  });
  return {
    message: response?.message || 'Berhasil keluar dari mata kuliah.',
    data: response?.data || null,
  };
}

export async function createCustomCourse(payload) {
  const response = await apiRequest('create_course.php', {
    method: 'POST',
    body: payload,
  });
  return {
    message: response?.message || 'Mata kuliah kustom berhasil dibuat.',
    course: normalizeCourse(response?.data),
  };
}

export async function joinCourseByCode(joinCode) {
  const response = await apiRequest('join_course.php', {
    method: 'POST',
    body: { join_code: joinCode },
  });
  return {
    message: response?.message || 'Berhasil bergabung ke mata kuliah.',
    course: normalizeCourse(response?.data),
  };
}

export async function deleteCustomCourse(courseId) {
  const response = await apiRequest('course_detail.php', {
    method: 'DELETE',
    query: { id: courseId },
  });
  return {
    message: response?.message || 'Mata kuliah kustom berhasil dihapus.',
    data: response?.data || null,
  };
}
