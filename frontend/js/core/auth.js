import { SESSION_EXPIRED_EVENT, apiRequest } from './api.js';

const FLASH_STORAGE_KEY = 'edutrack_flash_notice';
const SESSION_NOTICE_KEY = 'edutrack_session_notice';
const REGISTERED_EMAIL_KEY = 'edutrack_registered_email';

function getProfileCacheKey(userId) {
  return `edutrack_profile_${userId}`;
}

function readCachedProfile(userId) {
  if (!userId) return null;
  try {
    const raw = window.sessionStorage.getItem(getProfileCacheKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(user) {
  if (!user?.id) return;
  try {
    window.sessionStorage.setItem(
      getProfileCacheKey(user.id),
      JSON.stringify({
        email: user.email || '',
        student_id: user.student_id || '',
        program_study: user.program_study || '',
      })
    );
  } catch {
    // Abaikan jika penyimpanan sesi tidak tersedia.
  }
}

function clearCachedProfile(userId) {
  if (!userId) return;
  try {
    window.sessionStorage.removeItem(getProfileCacheKey(userId));
  } catch {
    // Abaikan galat penyimpanan.
  }
}

export function mergeUserWithCache(sessionUser) {
  if (!sessionUser?.id) return null;
  const cached = readCachedProfile(sessionUser.id);
  return {
    id: String(sessionUser.id),
    name: String(sessionUser.name || ''),
    role: String(sessionUser.role || 'student'),
    email: sessionUser.email || cached?.email || '',
    student_id: sessionUser.student_id || cached?.student_id || '',
    program_study: sessionUser.program_study || cached?.program_study || '',
  };
}

export function setFlashMessage(message, variant = 'success') {
  try {
    window.sessionStorage.setItem(
      FLASH_STORAGE_KEY,
      JSON.stringify({ message, variant })
    );
  } catch {
    // Abaikan.
  }
}

export function consumeFlashMessage() {
  try {
    const raw = window.sessionStorage.getItem(FLASH_STORAGE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(FLASH_STORAGE_KEY);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setRegisteredEmailHint(email) {
  try {
    window.sessionStorage.setItem(REGISTERED_EMAIL_KEY, email);
  } catch {
    // Abaikan.
  }
}

export function consumeRegisteredEmailHint() {
  try {
    const val = window.sessionStorage.getItem(REGISTERED_EMAIL_KEY) || '';
    window.sessionStorage.removeItem(REGISTERED_EMAIL_KEY);
    return val;
  } catch {
    return '';
  }
}

export function consumeSessionNotice() {
  try {
    const val = window.sessionStorage.getItem(SESSION_NOTICE_KEY) || '';
    window.sessionStorage.removeItem(SESSION_NOTICE_KEY);
    return val;
  } catch {
    return '';
  }
}

export async function registerUser(payload) {
  return apiRequest('register.php', {
    method: 'POST',
    body: {
      name: payload.name,
      email: payload.email,
      password: payload.password,
      student_id: payload.student_id,
      program_study: payload.program_study,
    },
    notifyUnauthorized: false,
  });
}

export async function loginUser(credentials) {
  const response = await apiRequest('login.php', {
    method: 'POST',
    body: {
      email: credentials.email,
      password: credentials.password,
    },
    notifyUnauthorized: false,
  });

  if (response?.user) {
    writeCachedProfile(response.user);
    return mergeUserWithCache(response.user);
  }

  return null;
}

export async function logoutUser(currentUserId = '') {
  try {
    await apiRequest('logout.php', {
      method: 'POST',
      notifyUnauthorized: false,
    });
  } finally {
    if (currentUserId) {
      clearCachedProfile(currentUserId);
    }
  }
}

export async function fetchCurrentUser() {
  const response = await apiRequest('me.php', {
    method: 'GET',
    notifyUnauthorized: false,
  });
  return response?.user ? mergeUserWithCache(response.user) : null;
}

export async function checkApiHealth() {
  return apiRequest('health.php', {
    method: 'GET',
    notifyUnauthorized: false,
  });
}

let sessionExpiryListenerAttached = false;

export function attachSessionExpiryRedirect() {
  if (sessionExpiryListenerAttached) return;
  sessionExpiryListenerAttached = true;

  window.addEventListener(SESSION_EXPIRED_EVENT, (event) => {
    const message =
      event?.detail?.message || 'Sesi PHP Anda telah berakhir. Silakan masuk kembali.';
    try {
      window.sessionStorage.setItem(SESSION_NOTICE_KEY, message);
    } catch {
      // Abaikan.
    }
    const currentTarget = `${window.location.pathname}${window.location.search}`;
    const targetUrl = `login.html?from=${encodeURIComponent(currentTarget)}`;
    window.location.replace(targetUrl);
  });
}

export async function requireAuth() {
  attachSessionExpiryRedirect();
  try {
    const user = await fetchCurrentUser();
    if (user?.id) {
      return user;
    }
  } catch {
    // Akan diarahkan ke halaman masuk.
  }

  const currentTarget = `${window.location.pathname}${window.location.search}`;
  window.location.replace(`login.html?from=${encodeURIComponent(currentTarget)}`);
  return null;
}

export async function redirectIfAuthenticated() {
  try {
    const user = await fetchCurrentUser();
    if (user?.id) {
      window.location.replace('dashboard.html');
      return true;
    }
  } catch {
    // Belum login.
  }
  return false;
}
