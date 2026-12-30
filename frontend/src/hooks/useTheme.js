import { useCallback, useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'edutrack_theme';

function getSystemTheme() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function getSavedTheme() {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

export function useTheme() {
  const [savedOverride, setSavedOverride] = useState(() => getSavedTheme());
  const [systemTheme, setSystemTheme] = useState(() => getSystemTheme());

  const theme = savedOverride || systemTheme;

  useEffect(() => {
    if (savedOverride) {
      document.documentElement.setAttribute('data-theme', savedOverride);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [savedOverride]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setSavedOverride(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);

  return { theme, toggleTheme };
}
