'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/Alert';
import { CopyButton } from '@/components/ui/CopyButton';
import { MenuButton } from '@/components/ui/MenuButton';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useAdmin } from '@/components/admin/AdminProvider';
import { ConnectWhatsAppPanel, PlanPanel, ReinstatePanel, SuspendPanel, ViewAsPanel } from '@/components/admin/AdminPanels';
import { ApiError, getAdminShop, refreshAdminOwnerBinding } from '@/lib/apiClient';
import { adminMessage } from '@/lib/adminError';
import { fullDay, plural, shortDay, shortStamp } from '@/lib/adminShops';
import { formatMoney } from '@/lib/format';
import { CHANNEL_KIND, PLAN_NAME, SUSPENSION_REASON } from '@/lib/labels';
import { timeAgo, timeLeft } from '@/lib/time';
import { useSessionToken } from '@/lib/useSessionToken';
import type { AdminShopDetail, ChannelSummary, SetupStepKey } from '@/lib/types';

type PanelKind = 'plan' | 'suspend' | 'reinstate' | 'view' | 'wa';

const STEP_LABEL: Record<SetupStepKey, string> = {
  profile: 'Shop details',
  channel: 'Chat app connected',
  owner: 'Owner linked',
  catalog: 'Products added',
  payout: 'Payout set',
  activated: 'Shop opened',
};

export default function AdminShopPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, signOut, refreshOverview } = useAdmin();
  const { setToken: setSellerToken } = useSessionToken();

  const [shop, setShop] = useState<AdminShopDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [panel, setPanel] = useState<PanelKind | null>(null);
  const [showSteps, setShowSteps] = useState(false);

  const load = useCallback(async () => {
    try {
      setShop(await getAdminShop(token, id));
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return signOut();
      setError(err);
    }
  }, [token, id, signOut]);

  useEffect(() => {
    function run() {
      void load();
    }
    run();
  }, [load]);

  // Anything that changes the shop also changes the sidebar's count.
  const changed = useCallback(async () => {
    setPanel(null);
    await Promise.all([load(), refreshOverview()]);
  }, [load, refreshOverview]);

  if (error) {
    return (
      <div className="ad-page">
        <Alert variant="danger" action={<button type="button" className="btn btn--secondary btn--sm" onClick={() => void load()}>Try again</button>}>
          {error instanceof ApiError && error.status === 404 ? 'No such shop.' : adminMessage(error, 'Could not load this shop.')}
        </Alert>
        <Link href="/admin/shops" className="ad-back">
          Shops
        </Link>
      </div>
    );
  }
  if (!shop) {
    return (
      <div className="ad-page">
        <PageSkeleton />
      </div>
    );
  }

  const closed = shop.status === 'DELETED';
  const suspended = shop.status === 'SUSPENDED';
  const trial = shop.trial;
  const { usage } = shop;
  const ordersNow = trial ? trial.orders.used : usage.orders.used;
  const ordersCap = trial ? trial.orders.limit : usage.orders.included;
  const chatsNow = trial ? trial.chats.used : usage.chats.used;
  const chatsCap = trial ? trial.chats.limit : usage.chats.included;
  const over = !trial && ((ordersCap != null && ordersNow > ordersCap) || (chatsCap != null && chatsNow > chatsCap));
  const limitHit = trial && (trial.ended || ordersNow >= trial.orders.limit || chatsNow >= trial.chats.limit);
  const trialEnding = trial && !limitHit && trial.startedAt && trial.daysLeft <= 7;
  const next = shop.checklist.find((c) => !c.done && c.key !== 'activated');
  const live = shop.checklist.find((c) => c.key === 'activated')?.done;
  const tagClass = shop.status === 'LIVE' ? 'ad-tag ad-tag--live' : suspended ? 'ad-tag ad-tag--danger' : 'ad-tag';
  const tagText = shop.status === 'LIVE' ? 'Live' : suspended ? 'Suspended' : shop.status === 'ONBOARDING' ? 'Setting up' : shop.status;

  const history = [...shop.history, ...(shop.activatedAt ? [{ at: shop.activatedAt, text: 'Shop went live' }] : []), { at: shop.createdAt, text: 'Signed up' }].sort((a, b) => b.at.localeCompare(a.at));

  const banner = (() => {
    if (suspended) return null;
    if (limitHit) return { danger: true, title: 'Trial limit reached', text: `${ordersNow} of ${trial.orders.limit} orders used. The bot now hands buyers to the seller.`, action: 'Set plan', kind: 'plan' as const };
    if (over) return { danger: true, title: 'Over plan', text: `${chatsCap != null && chatsNow > chatsCap ? `${chatsNow.toLocaleString()} of ${chatsCap.toLocaleString()} chats` : `${ordersNow.toLocaleString()} of ${(ordersCap ?? 0).toLocaleString()} orders`}. ${formatMoney(usage.overageTotalMinor, usage.currency).replace('GH₵ ', 'GH₵')} overage owed.`, action: 'Review plan', kind: 'plan' as const };
    if (trialEnding && trial) return { danger: false, title: 'Trial ending', text: `Ends in ${plural(trial.daysLeft, 'day')}. ${trial.orders.used} of ${trial.orders.limit} orders used.`, action: 'Set plan', kind: 'plan' as const };
    if (shop.whatsappRequestedAt && !shop.channels.some((c) => c.kind === 'whatsapp')) return { danger: false, title: 'Asked for WhatsApp', text: `Asked ${shortStamp(shop.whatsappRequestedAt)}. No number connected.`, action: 'Connect WhatsApp', kind: 'wa' as const };
    return null;
  })();

  return (
    <div className="ad-page">
      <Link href="/admin/shops" className="ad-back">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Shops
      </Link>
      <header className="ad-head">
        <div>
          <div className="ad-name">
            <h1 className="ad-title">{shop.shopName}</h1>
            <span className={tagClass}>{tagText}</span>
          </div>
          <p className="ad-sub ad-sub--wide">{shop.email ?? 'No email'} · signed up {fullDay(shop.createdAt)}</p>
        </div>
        <div className="ad-flex">
          <MenuButton
            label="More"
            items={[
              { label: 'View as shop', onSelect: () => setPanel('view'), disabled: closed },
              suspended ? { label: 'Reinstate shop', onSelect: () => setPanel('reinstate') } : { label: 'Suspend shop', onSelect: () => setPanel('suspend'), disabled: closed, danger: true },
              { label: shop.plan ? 'Change plan' : 'Choose a plan', onSelect: () => setPanel('plan'), disabled: closed },
            ]}
            icon={<span className="ad-more">More</span>}
          />
        </div>
      </header>

      {suspended && shop.suspension && (
        <div className="ad-banner ad-banner--danger">
          <div>
            <p className="ad-banner-title">Suspended on {shortDay(shop.suspension.at)}</p>
            <p className="ad-row-note">
              {SUSPENSION_REASON[shop.suspension.reason]}. By {shop.suspension.byEmail}. Buyers are told the shop is unavailable.
            </p>
          </div>
          <button type="button" className="ad-btn" onClick={() => setPanel('reinstate')}>
            Reinstate shop
          </button>
        </div>
      )}
      {banner && (
        <div className={`ad-banner${banner.danger ? ' ad-banner--danger' : ''}`}>
          <div>
            <p className="ad-banner-title">{banner.title}</p>
            <p className="ad-row-note">{banner.text}</p>
          </div>
          <button type="button" className="ad-btn ad-btn--primary" onClick={() => setPanel(banner.kind)}>
            {banner.action}
          </button>
        </div>
      )}

      <h2 className="ad-section-title">Usage this month</h2>
      <section className="ad-card">
        <div className="ad-row">
          <div className="ad-row-main">
            <p className="ad-row-title">{trial ? 'Free trial' : shop.plan ? PLAN_NAME[shop.plan] : 'No plan'}</p>
            <p className="ad-row-note">
              {trial ? (trial.startedAt ? `${plural(trial.daysLeft, 'day')} left` : 'Starts at the first buyer message') : usage.plan ? `${formatMoney(usage.plan.priceMinor, usage.currency).replace('GH₵ ', 'GH₵')} a month` : 'No plan set'}
            </p>
          </div>
          <button type="button" className="ad-btn" onClick={() => setPanel('plan')} disabled={closed}>
            Change plan
          </button>
        </div>
        <div className="ad-meters">
          <Meter label="Orders" noun="orders" used={ordersNow} cap={ordersCap} />
          <Meter label="Chats" noun="chats" used={chatsNow} cap={chatsCap} />
        </div>
      </section>

      <h2 className="ad-section-title">Chat apps</h2>
      <ChatApps shop={shop} token={token} onChanged={load} onConnect={() => setPanel('wa')} />

      <h2 className="ad-section-title">Setup</h2>
      <section className="ad-card">
        {live && !showSteps ? (
          <div className="ad-row">
            <div className="ad-flex">
              <span className="ad-check" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
              <div className="ad-row-main">
                <p className="ad-row-title">Setup complete</p>
                <p className="ad-row-note">{shop.activatedAt ? `Live since ${fullDay(shop.activatedAt)}` : 'Live'}</p>
              </div>
            </div>
            <button type="button" className="ad-link" onClick={() => setShowSteps(true)}>
              Show steps
            </button>
          </div>
        ) : (
          <>
            {shop.checklist
              .filter((c) => c.key !== 'activated')
              .map((step) => (
                <div key={step.key} className="ad-row">
                  <div className="ad-flex">
                    <span className={`ad-check${step.done ? '' : ' ad-check--open'}${!step.done && next?.key === step.key ? ' ad-check--next' : ''}`} aria-hidden="true">
                      {step.done && <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                    </span>
                    <p className="ad-row-title">{STEP_LABEL[step.key]}</p>
                  </div>
                  {!step.done && next?.key === step.key && <span className="ad-reason--warning">Next</span>}
                  <span className="visually-hidden">{step.done ? 'Done' : 'Not done'}</span>
                </div>
              ))}
            {live && (
              <div className="ad-row">
                <span />
                <button type="button" className="ad-link" onClick={() => setShowSteps(false)}>
                  Hide steps
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <h2 className="ad-section-title">Account</h2>
      <section className="ad-card">
        <Fact label="Owner email" value={shop.email ?? '—'} />
        <Fact label="Last buyer chat" value={shop.lastBuyerChatAt ? timeAgo(shop.lastBuyerChatAt) : 'None yet'} />
        <Fact label="Payout account" value={shop.checklist.find((c) => c.key === 'payout')?.done ? 'Set' : 'Not set'} />
      </section>

      {history.length > 0 && (
        <>
          <h2 className="ad-section-title">History</h2>
          <section className="ad-card">
            {history.map((h) => (
              <div key={`${h.at}-${h.text}`} className="ad-row">
                <p>{h.text}</p>
                <span className="ad-row-side">{fullDay(h.at)}</span>
              </div>
            ))}
          </section>
        </>
      )}

      {panel === 'plan' && <PlanPanel token={token} shopId={shop.id} shopName={shop.shopName} current={shop.plan} onClose={() => setPanel(null)} onDone={() => void changed()} />}
      {panel === 'suspend' && <SuspendPanel token={token} shopId={shop.id} shopName={shop.shopName} onClose={() => setPanel(null)} onDone={() => void changed()} />}
      {panel === 'reinstate' && <ReinstatePanel token={token} shopId={shop.id} shopName={shop.shopName} onClose={() => setPanel(null)} onDone={() => void changed()} />}
      {panel === 'wa' && <ConnectWhatsAppPanel token={token} shopId={shop.id} shopName={shop.shopName} requestedAt={shop.whatsappRequestedAt} onClose={() => setPanel(null)} onDone={() => void changed()} />}
      {panel === 'view' && (
        <ViewAsPanel
          token={token}
          shopId={shop.id}
          shopName={shop.shopName}
          onClose={() => setPanel(null)}
          onOpened={(sessionToken) => {
            setSellerToken(sessionToken);
            router.push('/orders');
          }}
        />
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="ad-row">
      <span className="ad-row-note">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Meter({ label, noun, used, cap }: { label: string; noun: string; used: number; cap: number | null }) {
  const share = cap && cap > 0 ? used / cap : 0;
  const over = cap != null && used > cap;
  return (
    <div className="ad-meter">
      <p className="ad-row-note">{label}</p>
      <p className="ad-meter-value">
        <b className={over ? 'ad-reason--danger' : undefined}>{used.toLocaleString()}</b>
        {cap != null && <span className="ad-row-note"> of {cap.toLocaleString()} {noun}</span>}
      </p>
      <div className={`ad-bar${over ? ' ad-bar--over' : ''}`}>
        <span style={{ inlineSize: `${Math.min(100, share * 100)}%` }} />
      </div>
    </div>
  );
}

function ChatApps({ shop, token, onChanged, onConnect }: { shop: AdminShopDetail; token: string; onChanged: () => Promise<void>; onConnect: () => void }) {
  // A link issued here, kept on screen so it can be copied: the page's own copy only shows live ones.
  const [issued, setIssued] = useState<Record<string, ChannelSummary>>({});
  const [issuing, setIssuing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasWhatsApp = shop.channels.some((c) => c.kind === 'whatsapp');

  async function issue(routingId: string) {
    setIssuing(routingId);
    setError(null);
    try {
      const summary = await refreshAdminOwnerBinding(token, shop.id, routingId);
      setIssued((prev) => ({ ...prev, [routingId]: summary }));
      await onChanged();
    } catch (err) {
      setError(adminMessage(err, "Couldn't reach the server."));
    } finally {
      setIssuing(null);
    }
  }

  return (
    <section className="ad-card">
      {error && <Alert variant="danger">{error}</Alert>}
      {shop.channels.map((channel) => {
        const link = issued[channel.routingId]?.ownerBindingUrl ?? channel.ownerBindingUrl;
        const linked = channel.sellerContactId != null;
        const expires = channel.ownerBindingExpiresAt && !linked ? timeLeft(channel.ownerBindingExpiresAt) : null;
        return (
          <div key={channel.routingId} className="ad-row">
            <div className="ad-row-main">
              <p className="ad-row-title">{CHANNEL_KIND[channel.kind]}</p>
              <p className="ad-row-note">
                {channel.displayName ?? ''}
                {channel.displayName && !linked ? ' · ' : ''}
                {!linked && (channel.active ? 'Not receiving alerts, owner not linked' : 'Not active')}
                {!linked && expires && (link ? ` · link ${expires.text}` : ' · the last link expired')}
              </p>
              {link && (
                <div className="ad-flex">
                  <code className="text-sm truncate admin-link">{link}</code>
                  <CopyButton value={link} label="Copy link" />
                </div>
              )}
            </div>
            {linked && channel.active && <span className="ad-tag ad-tag--live">Connected</span>}
            {!linked && (
              <button type="button" className="ad-btn" disabled={issuing === channel.routingId} onClick={() => void issue(channel.routingId)}>
                {issuing === channel.routingId ? 'Issuing…' : 'Issue new link'}
              </button>
            )}
          </div>
        );
      })}
      {!hasWhatsApp && (
        <div className="ad-row">
          <p className="ad-row-note">{shop.whatsappRequestedAt ? `WhatsApp requested ${timeAgo(shop.whatsappRequestedAt)}` : 'WhatsApp is not connected'}</p>
          <button type="button" className="ad-btn" onClick={onConnect}>
            Connect WhatsApp
          </button>
        </div>
      )}
    </section>
  );
}
