export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name) || '';
}

export function setDocumentTitle(pageTitle) {
  document.title = pageTitle
    ? `${pageTitle} | EduTrack Hub`
    : 'EduTrack Hub | Pengelola Tugas Akademik';
}
