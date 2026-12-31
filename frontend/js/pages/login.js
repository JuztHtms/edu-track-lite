import {
  consumeFlashMessage,
  consumeRegisteredEmailHint,
  consumeSessionNotice,
  loginUser,
  redirectIfAuthenticated,
} from '../core/auth.js';
import { isValidEmail } from '../core/validation.js';
import { renderNoticeBanner } from '../ui/components.js';
import { getQueryParam } from '../ui/dom.js';
import { bindDismissibleBanners, renderAuthShellHeader } from '../ui/layout.js';

renderAuthShellHeader();

const alertsEl = document.getElementById('login-alerts');
const formEl = document.getElementById('login-form');
const emailInput = document.getElementById('login-email');
const passwordInput = document.getElementById('login-password');
const submitBtn = document.getElementById('login-submit');

bindDismissibleBanners(alertsEl);

function resolveSafeRedirect() {
  const fromParam = getQueryParam('from').trim();
  if (!fromParam) return 'dashboard.html';
  // Cegah open redirect ke domain eksternal.
  if (fromParam.startsWith('http://') || fromParam.startsWith('https://') || fromParam.startsWith('//')) {
    return 'dashboard.html';
  }
  if (fromParam.includes('login.html')) {
    return 'dashboard.html';
  }
  return fromParam;
}

function renderAlerts({ sessionNotice = '', flash = null, error = '' }) {
  const blocks = [];
  if (sessionNotice) {
    blocks.push(renderNoticeBanner({ variant: 'warn', message: sessionNotice, dismissible: true }));
  }
  if (flash?.message) {
    blocks.push(
      renderNoticeBanner({
        variant: flash.variant || 'success',
        message: flash.message,
        dismissible: true,
      })
    );
  }
  if (error) {
    blocks.push(renderNoticeBanner({ variant: 'error', message: error }));
  }
  alertsEl.innerHTML = blocks.join('');
}

async function init() {
  const redirected = await redirectIfAuthenticated();
  if (redirected) return;

  const registeredEmail = consumeRegisteredEmailHint();
  if (registeredEmail && emailInput) {
    emailInput.value = registeredEmail;
  }

  const sessionNotice = consumeSessionNotice();
  const flash = consumeFlashMessage();
  renderAlerts({ sessionNotice, flash });
}

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  renderAlerts({});

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!email || !password) {
    renderAlerts({ error: 'Masukkan alamat email dan kata sandi Anda.' });
    emailInput.focus();
    return;
  }

  if (!isValidEmail(email)) {
    renderAlerts({ error: 'Format alamat email tidak valid.' });
    emailInput.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Sedang masuk...';

  try {
    await loginUser({ email, password });
    window.location.replace(resolveSafeRedirect());
  } catch (err) {
    renderAlerts({
      error: err?.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.',
    });
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Masuk';
  }
});

init();
