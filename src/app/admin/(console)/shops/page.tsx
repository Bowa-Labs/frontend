'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/Alert';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useAdmin } from '@/components/admin/AdminProvider';
import { ApiError, listAdminSellers } from '@/lib/apiClient';
import { adminMessage } from '@/lib/adminError';
import { plural, planLabel } from '@/lib/adminShops';
import { timeAgo } from '@/lib/time';
import type { AdminShopRow } from '@/lib/types';

type Tab = 'all' | 'live' | 'onboarding' | 'suspended';
const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Live' },
  { key: 'onboarding', label: 'Setting up' },
  { key: 'suspended', label: 'Suspended' },
];
const STATUS_LABEL: Record<string, string> = { LIVE: 'Live', ONBOARDING: 'Setting up', SUSPENDED: 'Suspended' };
const statusTag = (status: string) => (status === 'LIVE' ? 'ad-tag ad-tag--live' : status === 'SUSPENDED' ? 'ad-tag ad-tag--danger' : 'ad-tag');

export default function AdminShopsPage() {
  const router = useRouter();
  const { token, signOut, overview } = useAdmin();
  const [shops, setShops] = useState<AdminShopRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      setShops((await listAdminSellers(token)).sellers);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return signOut();
      setError(err);
    }
  }, [token, signOut]);

  useEffect(() => {
    function run() {
      void load();
    }
    run();
  }, [load]);

  const needy = useMemo(() => new Set((overview?.attention ?? []).map((a) => a.shopId)), [overview]);
  const open = useMemo(() => (shops ?? []).filter((s) => s.status !== 'DELETED'), [shops]);
  const count = (t: Tab) => (t === 'all' ? open.length : open.filter((s) => s.status === t.toUpperCase()).length);
  const q = query.trim().toLowerCase();
  const rows = open.filter((s) => (tab === 'all' || s.status === tab.toUpperCase()) && (!q || s.shopName.toLowerCase().includes(q) || (s.email ?? '').toLowerCase().includes(q)));

  return (
    <div className="ad-page">
      <header className="ad-head">
        <div>
          <h1 className="ad-title">Shops</h1>
          <p className="ad-sub">{shops ? `${plural(open.length, 'shop')}, newest first.` : 'Loading…'}</p>
        </div>
      </header>

      {error != null && (
        <Alert variant="danger" action={<button type="button" className="btn btn--secondary btn--sm" onClick={() => void load()}>Try again</button>}>
          {adminMessage(error, 'Could not load the shops.')}
        </Alert>
      )}
      {!shops && error == null && <PageSkeleton />}

      {shops && (
        <>
          <div className="ad-tabs" role="tablist" aria-label="Shop status">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" className="ad-tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
                {t.label}
                <span className="ad-tab-count">{count(t.key)}</span>
              </button>
            ))}
            <input className="input ad-search" type="search" placeholder="Search by shop or email" aria-label="Search by shop or email" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          <div className="ad-card">
            {(
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>Shop</th>
                    <th>Status</th>
                    <th>Plan</th>
                    <th className="num">Chats</th>
                    <th className="num">Orders</th>
                    <th>Last buyer chat</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="ad-empty">
                        <b>No shops match</b>
                        Try another tab or clear the search.
                      </td>
                    </tr>
                  )}
                  {rows.map((shop) => (
                    <tr key={shop.id} data-href={`/admin/shops/${shop.id}`} onClick={() => router.push(`/admin/shops/${shop.id}`)}>
                      <td>
                        <p className="ad-row-title">
                          {needy.has(shop.id) && <span className="ad-dot" role="img" aria-label="Needs you" />}
                          {shop.shopName}
                        </p>
                        <p className="ad-row-note">{shop.email ?? 'No email'}</p>
                      </td>
                      <td>
                        <span className={statusTag(shop.status)}>{STATUS_LABEL[shop.status] ?? shop.status}</span>
                      </td>
                      <td className={shop.plan ? undefined : 'ad-muted'}>{shop.plan ? planLabel(shop.plan) : 'Free trial'}</td>
                      <td className="num">{shop.chats.toLocaleString()}</td>
                      <td className="num">{shop.orders.toLocaleString()}</td>
                      <td className="ad-muted">{shop.lastBuyerChatAt ? timeAgo(shop.lastBuyerChatAt) : 'None yet'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
