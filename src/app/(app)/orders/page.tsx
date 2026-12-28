'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiError } from '@/lib/apiClient';
import { formatMoney } from '@/lib/format';
import { ORDER_STATUS } from '@/lib/labels';
import { sellerMessage } from '@/lib/errorMessage';
import { orderItem, orderPhoto, orderTitle } from '@/lib/orderLines';
import { clockTime, dayLabel, timeAgoShort } from '@/lib/time';
import { useOnboarding } from '@/lib/useOnboarding';
import { useNow } from '@/lib/useNow';
import { Page } from '@/components/shell/Page';
import { PageHeader } from '@/components/shell/PageHeader';
import { useShop } from '@/components/shell/ShopProvider';
import { useFeed } from '@/components/shell/FeedProvider';
import { OrderDetail } from '@/components/orders/OrderDetail';
import { GreetingBand } from '@/components/orders/GreetingBand';
import { FinishSetup } from '@/components/orders/FinishSetup';
import { PullToRefresh } from '@/components/ui/PullToRefresh';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Alert } from '@/components/ui/Alert';
import { Sheet } from '@/components/ui/Sheet';
import type { FeedOrder } from '@/lib/types';

type OrderFilter = 'all' | 'send' | 'unpaid' | 'done';

const FILTERS: Array<{ key: OrderFilter; label: string; test: (o: FeedOrder) => boolean }> = [
  { key: 'all', label: 'All', test: () => true },
  { key: 'send', label: 'To send', test: (o) => o.status === 'PAID' },
  { key: 'unpaid', label: 'Waiting for payment', test: (o) => o.status === 'AWAITING_PAYMENT' },
  { key: 'done', label: 'Delivered', test: (o) => o.status === 'DELIVERED' },
];

/** Every word typed has to appear in the order: a buyer's name, "1047" or "#1047". */
function matchesSearch(o: FeedOrder, query: string): boolean {
  const text = [o.number != null ? `#${o.number}` : '', o.delivery.name, o.buyer.name, o.buyer.phone, o.delivery.phone].filter(Boolean).join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

/** "Today, 10:05" */
function placedAt(o: FeedOrder, now: number): string {
  return `${dayLabel(o.createdAt, now)}, ${clockTime(o.createdAt)}`;
}

function buyerName(o: FeedOrder): string {
  return o.delivery.name || o.buyer.name || 'Buyer';
}

/** "Efua · Osu": the buyer and where they are. An order placed with a map pin has no typed area, so leave it out rather than print a gap. */
function buyerWhere(o: FeedOrder): string {
  return [buyerName(o), o.delivery.area].filter(Boolean).join(' · ');
}

/** A paid order whose stock has gone can't just be sent, so it says so instead of "To send". */
function StatusBadge({ order }: { order: FeedOrder }) {
  if (order.fulfillmentRisk === 'STOCK_LOST') return <span className="badge badge--danger">Sold out</span>;
  return <span className={`badge badge--${ORDER_STATUS[order.status].tone}`}>{ORDER_STATUS[order.status].chip}</span>;
}

function OrdersContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { token, profile, refresh: refreshShop } = useShop();
  const setup = useOnboarding(token);
  const now = useNow(30_000);
  const { orders, chatsReplied, loading, error, pendingUpdates, applyPending, refresh, reload, patchOrder } = useFeed();
  // Home links here with ?filter=unpaid for "waiting for payment"; anything unrecognised means All.
  const [filter, setFilter] = useState<OrderFilter>(() => FILTERS.find((f) => f.key === params.get('filter'))?.key ?? 'all');
  // The popup follows ?order=<id> (the search box and links point there), and the seller can also
  // open one by clicking. A new value in the URL wins; it is read during render rather than in an
  // effect so the popup opens on the same pass.
  const [query, setQuery] = useState('');
  const paramId = params.get('order');
  const [lastParam, setLastParam] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  if (paramId !== lastParam) {
    setLastParam(paramId);
    if (paramId) setOpenId(paramId);
  }

  // The orders API only serves an open shop and answers 403 to anyone else. That's a seller who
  // hasn't finished setup — send them there rather than showing an error. (The shared feed doesn't
  // even ask until the profile says the shop is open, so the profile is the usual way to know.)
  const shopNotOpen = (error instanceof ApiError && error.code === 'FORBIDDEN') || (profile != null && profile.status !== 'LIVE');
  useEffect(() => {
    if (shopNotOpen) router.replace('/welcome');
  }, [shopNotOpen, router]);

  const real = orders.filter((o) => o.status !== 'DRAFT');
  const test = FILTERS.find((f) => f.key === filter)!.test;
  const shown = real.filter((o) => test(o) && matchesSearch(o, query));
  const open = real.find((o) => o._id === openId) ?? null;

  // The sidebar's "to send" badge counts orders, so it has to hear about a change made here.
  function handlePatched(order: FeedOrder) {
    // Actions answer without the chat app; keep what the open order already knew.
    patchOrder(open && open._id === order._id ? { ...open, ...order } : order);
    void refreshShop();
  }

  function close() {
    setOpenId(null);
    if (paramId) router.replace('/orders');
  }

  return (
    <Page width="design">
      <PullToRefresh onRefresh={reload} />
      <div className="stack">
        <PageHeader title="Orders" />

        {error != null && (
          <Alert variant="danger" action={<button className="btn btn--secondary btn--sm" onClick={() => refresh()}>Try again</button>}>
            {sellerMessage(error, 'Could not load your orders.')}
          </Alert>
        )}
        {pendingUpdates > 0 && (
          <button type="button" className="btn btn--secondary btn--block" onClick={applyPending}>
            {pendingUpdates} new update{pendingUpdates === 1 ? '' : 's'} — Show
          </button>
        )}
        {!(loading && orders.length === 0) && <GreetingBand orders={orders} chatsReplied={chatsReplied} />}

        {token && profile && setup.state && (
          <FinishSetup token={token} profile={profile} state={setup.state} channels={setup.channels} refresh={setup.refresh} />
        )}

        <div className="tabs-row">
          <div className="tabs" role="group" aria-label="Filter orders">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className="tab" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
                {f.label} <span className="pill-count">{real.filter(f.test).length}</span>
              </button>
            ))}
          </div>
          <label className="tabs-search">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              className="input"
              aria-label="Search orders"
              placeholder="Search by buyer or order number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        {loading && orders.length === 0 ? (
          <PageSkeleton />
        ) : shown.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">{real.length === 0 ? 'No orders yet.' : 'No orders here.'}</p>
            <p>{real.length === 0 ? 'When a buyer orders through your chat, it shows up here.' : query ? 'Nothing matches that search.' : 'Try another filter.'}</p>
          </div>
        ) : (
          <>
              <section className="order-list" aria-label="Orders">
                <div className="order-row order-row--head" aria-hidden="true">
                  <span>Order</span>
                  <span>Buyer</span>
                  <span>Item</span>
                  <span className="order-num">Total</span>
                  <span>Status</span>
                  <span>Date</span>
                </div>
                <ul className="order-rows">
                  {shown.map((o) => (
                    <li key={o._id}>
                      <button type="button" className="order-row" onClick={() => setOpenId(o._id)}>
                        <span className="order-id tabular">{o.number != null ? `#${o.number}` : '—'}</span>
                        <span className="order-buyer truncate">{buyerName(o)}</span>
                        <span className="truncate">{orderItem(o)}</span>
                        <span className="order-num order-total tabular">{formatMoney(o.total, o.currency)}</span>
                        <span>
                          <StatusBadge order={o} />
                        </span>
                        <span className="order-when">{now != null ? placedAt(o, now) : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <ul className="order-cards">
                {shown.map((o) => (
                  <li key={o._id}>
                    <button type="button" className="order-card" onClick={() => setOpenId(o._id)}>
                      <span className="tile tile--48" aria-hidden="true">
                        {orderPhoto(o) ? (
                          // eslint-disable-next-line @next/next/no-img-element -- seller-uploaded R2 URL, not a local/optimizable asset
                          <img src={orderPhoto(o) ?? ''} alt="" />
                        ) : (
                          <svg viewBox="0 0 48 48" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 18h24l2.5 22h-29L12 18z" />
                            <path d="M18 18a6 6 0 0 1 12 0" />
                          </svg>
                        )}
                      </span>
                      <span className="order-main">
                        <span className="truncate order-name">{orderTitle(o)}</span>
                        <span className="truncate order-sub">
                          {o.number != null ? `#${o.number} · ` : ''}{buyerWhere(o)} · {formatMoney(o.total, o.currency)}
                        </span>
                        <StatusBadge order={o} />
                      </span>
                      <span className="queue-row-side">
                        <span className="queue-row-time tabular">{now != null ? timeAgoShort(o.createdAt, now) : ''}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
          </>
        )}
      </div>

      <Sheet open={open != null} onClose={close} title="Order details" wide>
        {open && token && <OrderDetail key={open._id} order={open} token={token} onPatched={handlePatched} onClose={close} />}
      </Sheet>
    </Page>
  );
}

export default function OrdersPage() {
  // useSearchParams needs a Suspense boundary so the page can still be prerendered.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrdersContent />
    </Suspense>
  );
}
