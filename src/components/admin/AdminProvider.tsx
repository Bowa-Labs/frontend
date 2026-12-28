'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { adminLogout, ApiError, getAdminOverview } from '@/lib/apiClient';
import type { AdminOverview } from '@/lib/types';

const POLL_MS = 60_000;

interface AdminContextValue {
  token: string;
  /** The signed-in team member's email, kept from sign-in so the account menu can show it. */
  email: string | null;
  /** The overview for this month. Null until the first load. The sidebar's counts and the Overview page both read it. */
  overview: AdminOverview | null;
  overviewError: unknown;
  refreshOverview: () => Promise<void>;
  signOut: () => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const value = useContext(AdminContext);
  if (!value) throw new Error('useAdmin must be used inside <AdminProvider>');
  return value;
}

/**
 * What every admin page shares: the session token, the sign-out, and the overview, polled once a
 * minute so the sidebar's "Needs you" counts stay fresh. An expired admin session (they last 8 hours)
 * signs out here, once, for every page. Signing out also ends the session on the server.
 */
export function AdminProvider({ token, setToken, children }: { token: string; setToken: (token: string | null) => void; children: ReactNode }) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewError, setOverviewError] = useState<unknown>(null);
  const [email] = useState<string | null>(() => (typeof window === 'undefined' ? null : localStorage.getItem('shoply_admin_email')));

  const refreshOverview = useCallback(async () => {
    try {
      setOverview(await getAdminOverview(token));
      setOverviewError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setToken(null);
        return;
      }
      setOverviewError(err);
    }
  }, [token, setToken]);

  useEffect(() => {
    function load() {
      void refreshOverview();
    }
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [refreshOverview]);

  // Safe to call with a session the server already dropped: logging out twice is a no-op there.
  const signOut = useCallback(() => {
    void adminLogout(token).catch(() => undefined);
    localStorage.removeItem('shoply_admin_email');
    setToken(null);
  }, [token, setToken]);

  const value = useMemo<AdminContextValue>(
    () => ({ token, email, overview, overviewError, refreshOverview, signOut }),
    [token, email, overview, overviewError, refreshOverview, signOut],
  );
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
