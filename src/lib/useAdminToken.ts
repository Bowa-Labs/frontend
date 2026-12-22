'use client';

import { useCallback, useEffect, useState } from 'react';

// A separate key from the seller's `shoply_session_token` on purpose: an admin session and a seller
// session are different accounts and one must never be read as the other.
const STORAGE_KEY = 'shoply_admin_token';

export function useAdminToken() {
  const [token, setTokenState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    function hydrate() {
      setTokenState(localStorage.getItem(STORAGE_KEY));
      setHydrated(true);
    }
    hydrate();
  }, []);

  const setToken = useCallback((next: string | null) => {
    if (next) {
      localStorage.setItem(STORAGE_KEY, next);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    setTokenState(next);
  }, []);

  return { token, setToken, hydrated };
}
