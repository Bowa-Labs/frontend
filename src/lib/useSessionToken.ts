'use client';

import { useCallback, useEffect, useState } from 'react';
import { SESSION_EXPIRED_EVENT, logout } from './apiClient';

const STORAGE_KEY = 'shoply_session_token';

export function useSessionToken() {
  const [token, setTokenState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    function hydrate() {
      setTokenState(localStorage.getItem(STORAGE_KEY));
      setHydrated(true);
    }
    hydrate();
  }, []);

  // apiClient announces a 401 on a seller route; clear the token so the page falls back to login.
  useEffect(() => {
    function onExpired() {
      localStorage.removeItem(STORAGE_KEY);
      setTokenState(null);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const setToken = useCallback((next: string | null) => {
    if (next) {
      localStorage.setItem(STORAGE_KEY, next);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    setTokenState(next);
  }, []);

  // Signing out ends this device's session on the server too, not just in the browser. Best effort:
  // if the request fails the token still leaves this device, and it expires on its own.
  const signOut = useCallback(() => {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) void logout(current).catch(() => undefined);
    setToken(null);
  }, [setToken]);

  return { token, setToken, signOut, hydrated };
}
