import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SESSION_EXPIRED_EVENT } from '../services/api.js';
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../services/auth.js';

const AuthContext = createContext(null);

function getProfileCacheKey(userId) {
  return `edutrack_profile_${userId}`;
}

function readCachedProfile(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(getProfileCacheKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(user) {
  if (!user?.id || typeof window === 'undefined') return;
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
    // Ignore storage quota errors in private browsing.
  }
}

function clearCachedProfile(userId) {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      window.sessionStorage.removeItem(getProfileCacheKey(userId));
    }
  } catch {
    // Ignore storage errors.
  }
}

// /api/me.php returns id, name, and role from $_SESSION; merge cached login fields when present.
function mergeUserWithCache(sessionUser) {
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

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');

  const refreshSession = useCallback(async () => {
    try {
      const response = await fetchCurrentUser();
      if (response?.user) {
        const merged = mergeUserWithCache(response.user);
        setUser(merged);
        return merged;
      }
      setUser(null);
      return null;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetchCurrentUser();
        if (active && response?.user) {
          setUser(mergeUserWithCache(response.user));
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setInitializing(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleSessionExpired(event) {
      setUser((prev) => {
        if (prev?.id) clearCachedProfile(prev.id);
        return null;
      });
      setSessionNotice(
        event?.detail?.message || 'Your PHP session expired. Sign in again to continue.'
      );
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, []);

  const login = useCallback(async (email, password) => {
    const response = await loginUser({ email, password });
    const loggedInUser = response?.user || null;
    if (loggedInUser) {
      writeCachedProfile(loggedInUser);
      const merged = mergeUserWithCache(loggedInUser);
      setUser(merged);
      setSessionNotice('');
      return merged;
    }
    return null;
  }, []);

  const register = useCallback(async (payload) => {
    return registerUser(payload);
  }, []);

  const logout = useCallback(async () => {
    const currentId = user?.id;
    try {
      await logoutUser();
    } finally {
      clearCachedProfile(currentId);
      setUser(null);
    }
  }, [user?.id]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user?.id),
      initializing,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
      refreshSession,
    }),
    [user, initializing, sessionNotice, clearSessionNotice, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
