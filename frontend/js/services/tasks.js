import { apiRequest, buildApiUrl, downloadAuthenticatedFile } from '../core/api.js';
import { normalizeSubmission, normalizeTask } from '../core/bson.js';

export async function fetchTasks() {
  const response = await apiRequest('tasks.php', { method: 'GET' });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeTask).filter(Boolean);
}

export async function fetchTaskDetail(taskId) {
  const response = await apiRequest('task_detail.php', {
    method: 'GET',
    query: { id: taskId },
  });
  return normalizeTask(response?.data);
}

export async function createTask(payload) {
  return apiRequest('tasks.php', {
    method: 'POST',
    body: payload,
  });
}

export async function updateTask(taskId, payload) {
  return apiRequest('tasks.php', {
    method: 'PUT',
    query: { id: taskId },
    body: payload,
  });
}

export async function deleteTask(taskId) {
  return apiRequest('tasks.php', {
    method: 'DELETE',
    query: { id: taskId },
  });
}

export async function uploadTaskAttachment(taskId, file) {
  const formData = new FormData();
  formData.append('task_id', taskId);
  formData.append('file', file);

  return apiRequest('upload_task_file.php', {
    method: 'POST',
    body: formData,
  });
}

export function getTaskAttachmentDownloadUrl(taskId, fileId) {
  return buildApiUrl('download_task_file.php', {
    task_id: taskId,
    file_id: fileId,
  });
}

export async function downloadTaskAttachment(taskId, fileId, filename) {
  return downloadAuthenticatedFile(
    'download_task_file.php',
    { task_id: taskId, file_id: fileId },
    filename
  );
}

export async function submitTaskAssignment({ taskId, answerText, file }) {
  const formData = new FormData();
  formData.append('task_id', taskId);
  formData.append('answer_text', answerText || '');
  formData.append('file', file);

  return apiRequest('submit_task.php', {
    method: 'POST',
    body: formData,
  });
}

export async function fetchSubmissionHistory(taskId) {
  const response = await apiRequest('submission_history.php', {
    method: 'GET',
    query: { task_id: taskId },
  });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeSubmission).filter(Boolean);
}

export function getSubmissionFileDownloadUrl(submissionId, fileId) {
  return buildApiUrl('download_submission_file.php', {
    submission_id: submissionId,
    file_id: fileId,
  });
}

export async function downloadSubmissionFile(submissionId, fileId, filename) {
  return downloadAuthenticatedFile(
    'download_submission_file.php',
    { submission_id: submissionId, file_id: fileId },
    filename
  );
}
