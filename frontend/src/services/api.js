const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
export const API_BASE_URL = String(rawBaseUrl).replace(/\/+$/, '');

export const SESSION_EXPIRED_EVENT = 'edutrack:session-expired';

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function buildApiUrl(endpoint, queryParams = null) {
  const cleanEndpoint = String(endpoint).replace(/^\/+/, '');
  let url = `${API_BASE_URL}/${cleanEndpoint}`;

  if (queryParams && typeof queryParams === 'object') {
    const searchParams = new URLSearchParams();
    for (const [key, val] of Object.entries(queryParams)) {
      if (val !== undefined && val !== null && val !== '') {
        searchParams.set(key, String(val));
      }
    }
    const qs = searchParams.toString();
    if (qs) {
      url += `?${qs}`;
    }
  }

  return url;
}

export async function apiRequest(endpoint, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    query = null,
    notifyUnauthorized = true,
  } = options;

  const url = buildApiUrl(endpoint, query);
  const headers = {
    Accept: 'application/json',
  };

  let requestBody = body;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  // Omit Content-Type for FormData so the browser includes the multipart boundary.
  if (body !== undefined && body !== null && !isFormData) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      'Unable to reach the PHP API server. Verify the backend is running and VITE_API_BASE_URL is configured.',
      0
    );
  }

  const rawText = await response.text();
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  if (!response.ok || (data && data.success === false)) {
    if (response.status === 401 && notifyUnauthorized && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SESSION_EXPIRED_EVENT, {
          detail: { message: data?.message || 'Your session has expired. Please sign in again.' },
        })
      );
    }

    const fallbackMessage =
      data?.message ||
      (rawText && rawText.length < 180 ? rawText.trim() : '') ||
      `Request failed with HTTP ${response.status}.`;

    throw new ApiError(fallbackMessage, response.status, data);
  }

  return data;
}

export async function downloadAuthenticatedFile(endpoint, query, fallbackFilename) {
  const url = buildApiUrl(endpoint, query);
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    throw new ApiError('Unable to reach the server to download the file.', 0);
  }

  if (!response.ok) {
    const errText = await response.text();
    let message = `Download failed (HTTP ${response.status}).`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.message) message = parsed.message;
    } catch {
      if (errText && errText.length < 160) message = errText.trim();
    }

    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { message } }));
    }
    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fallbackFilename || 'download';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
}
