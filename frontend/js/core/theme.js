const THEME_STORAGE_KEY = 'edutrack_theme';

function getSystemTheme() {
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function getSavedTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

export function getActiveTheme() {
  return getSavedTheme() || getSystemTheme();
}

export function applyTheme(theme) {
  const effective = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', effective);
  document.documentElement.setAttribute('data-bs-theme', effective);
  return effective;
}

export function initTheme() {
  const current = applyTheme(getActiveTheme());
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', () => {
      if (!getSavedTheme()) {
        applyTheme(getSystemTheme());
        updateThemeButtons();
      }
    });
  }
  return current;
}

export function toggleTheme() {
  const next = getActiveTheme() === 'dark' ? 'light' : 'dark';
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Abaikan.
  }
  applyTheme(next);
  updateThemeButtons();
  return next;
}

export function updateThemeButtons() {
  const isDark = getActiveTheme() === 'dark';
  const buttons = document.querySelectorAll('[data-theme-toggle]');
  for (const btn of buttons) {
    btn.textContent = isDark ? 'Tema Terang' : 'Tema Gelap';
    btn.setAttribute(
      'aria-label',
      isDark ? 'Beralih ke tema terang' : 'Beralih ke tema gelap'
    );
  }
}
