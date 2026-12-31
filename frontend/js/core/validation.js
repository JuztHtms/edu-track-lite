export const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// Selaras dengan UploadService.php ALLOWED_MIMES dan MAX_SIZE (10 MB).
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

export function isValidEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validateUploadFile(file) {
  if (!file) {
    return 'Pilih berkas terlebih dahulu.';
  }
  if (file.size <= 0) {
    return 'Berkas yang dipilih kosong.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Ukuran berkas melebihi batas maksimal 10 MB.';
  }
  const parts = String(file.name || '').split('.');
  const extension = parts.length > 1 ? parts.pop().toLowerCase() : '';
  if (!ALLOWED_UPLOAD_EXTENSIONS.includes(extension)) {
    return `Format berkas tidak didukung. Format yang diizinkan: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ').toUpperCase()}.`;
  }
  return '';
}
