import {
  redirectIfAuthenticated,
  registerUser,
  setFlashMessage,
  setRegisteredEmailHint,
} from '../core/auth.js';
import { isValidEmail } from '../core/validation.js';
import { renderNoticeBanner } from '../ui/components.js';
import { renderAuthShellHeader } from '../ui/layout.js';

renderAuthShellHeader();

const alertsEl = document.getElementById('register-alerts');
const formEl = document.getElementById('register-form');
const submitBtn = document.getElementById('register-submit');

function showError(message) {
  alertsEl.innerHTML = message
    ? renderNoticeBanner({ variant: 'error', message })
    : '';
}

function validateRegistration(data) {
  if (!data.name || !data.student_id || !data.program_study || !data.email || !data.password) {
    return 'Semua kolom pendaftaran wajib diisi.';
  }
  if (data.name.length > 100) {
    return 'Nama lengkap maksimal 100 karakter.';
  }
  if (data.student_id.length > 50) {
    return 'NIM maksimal 50 karakter.';
  }
  if (data.program_study.length > 100) {
    return 'Program studi maksimal 100 karakter.';
  }
  if (!isValidEmail(data.email)) {
    return 'Format alamat email tidak valid.';
  }
  if (data.password.length < 8 || data.password.length > 72) {
    return 'Kata sandi harus terdiri dari 8 sampai 72 karakter.';
  }
  return '';
}

redirectIfAuthenticated();

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError('');

  const payload = {
    name: formEl.elements.name.value.trim(),
    student_id: formEl.elements.student_id.value.trim(),
    program_study: formEl.elements.program_study.value.trim(),
    email: formEl.elements.email.value.trim().toLowerCase(),
    password: formEl.elements.password.value,
  };

  const validationError = validateRegistration(payload);
  if (validationError) {
    showError(validationError);
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Membuat akun...';

  try {
    await registerUser(payload);
    setRegisteredEmailHint(payload.email);
    setFlashMessage(
      'Akun mahasiswa berhasil dibuat. Silakan masuk di bawah ini untuk mulai mengelola tugas.',
      'success'
    );
    window.location.replace('login.html');
  } catch (err) {
    showError(err?.message || 'Pendaftaran gagal. Periksa kembali data yang Anda masukkan.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Buat Akun Mahasiswa';
  }
});
