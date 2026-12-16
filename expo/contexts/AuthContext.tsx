import createContextHook from '@nkzw/create-context-hook';
import { useState, useCallback, useMemo, useEffect } from 'react';
import { apiFetch, setAdminToken, loadStoredToken } from '@/services/api';

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<{ email: string } | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await loadStoredToken();
        if (token) {
          const s = await apiFetch<{ admin: boolean }>('/api/session');
          if (!cancelled && s.admin) {
            setUser({ email: 'happyartghana@gmail.com' });
            setIsAuthenticated(true);
          } else if (!s.admin) {
            await setAdminToken(null);
          }
        }
      } catch (error) {
        console.log('[Auth] Session check failed:', error);
      } finally {
        if (!cancelled) setAuthInitialized(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await apiFetch<{ token: string; email: string }>('/api/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await setAdminToken(res.token);
      setUser({ email: res.email });
      setIsAuthenticated(true);
      return true;
    } catch (error: any) {
      console.log('[Auth] Login failed:', error?.message);
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    await setAdminToken(null);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const checkAuthStatus = useCallback(async () => {}, []);

  return useMemo(
    () => ({ isAuthenticated, user, authInitialized, login, logout, checkAuthStatus }),
    [isAuthenticated, user, authInitialized, login, logout, checkAuthStatus]
  );
});
