export const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// Matches UploadService.php ALLOWED_MIMES and MAX_SIZE (10 MB).
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_UPLOAD_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'jpg',
  'jpeg',
  'png',
];

export const UPLOAD_ACCEPT_ATTR = ALLOWED_UPLOAD_EXTENSIONS.map((ext) => `.${ext}`).join(',');

export function isValidObjectId(value) {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value.trim());
}

export function validateUploadFile(file) {
  if (!file) {
    return 'Select a file to upload.';
  }
  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'File size exceeds the 10 MB backend limit.';
  }
  const parts = String(file.name || '').split('.');
  const extension = parts.length > 1 ? parts.pop().toLowerCase() : '';
  if (!ALLOWED_UPLOAD_EXTENSIONS.includes(extension)) {
    return `Unsupported file format. Allowed formats: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.`;
  }
  return '';
}
