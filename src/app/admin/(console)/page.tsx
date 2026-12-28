'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert } from '@/components/ui/Alert';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useAdmin } from '@/components/admin/AdminProvider';
import { ConnectWhatsAppPanel, PlanPanel } from '@/components/admin/AdminPanels';
import { daysSince, plural, shortStamp, usd } from '@/lib/adminShops';
import { adminMessage } from '@/lib/adminError';
import { formatMoney } from '@/lib/format';
import { ATTENTION, SETUP_STEP } from '@/lib/labels';
import type { AdminAttentionItem } from '@/lib/types';

const STEP_AT = { profile: 'profile', channel: 'Chat app connected', owner: 'Owner linked', catalog: 'Products added', payout: 'Payout set', activated: 'Live' } as const;

/** One line saying what is wrong with a shop, for the list. */
function detailOf(item: AdminAttentionItem): string {
  const trial = item.trial;
  switch (item.kind) {
    case 'TRIAL_LIMIT_REACHED': {
      if (trial && trial.orders.used >= trial.orders.limit) return `${trial.orders.used} of ${trial.orders.limit} orders used. The bot now hands buyers to the seller.`;
      if (trial) return `${trial.chats.used} of ${trial.chats.limit} chats used. The bot now hands buyers to the seller.`;
      return 'The trial limit is reached.';
    }
    case 'OVER_PLAN': {
      const chatsOver = item.chatsIncluded !== null && item.chats > item.chatsIncluded;
      const used = chatsOver ? `${item.chats.toLocaleString()} of ${item.chatsIncluded?.toLocaleString()} chats` : `${item.orders.toLocaleString()} of ${item.ordersIncluded?.toLocaleString()} orders`;
      return `${used}. ${formatMoney(item.overageMinor)} overage owed.`;
    }
    case 'WHATSAPP_REQUESTED':
      return `Asked ${item.whatsappRequestedAt ? shortStamp(item.whatsappRequestedAt) : 'recently'}. No number connected.`;
    case 'STUCK_IN_SETUP': {
      const open = item.setup.firstOpen;
      return `${plural(daysSince(item.createdAt), 'day')} at “${open ? (open === 'profile' ? SETUP_STEP.profile : STEP_AT[open]) : 'setup'}”.`;
    }
    case 'TRIAL_ENDING': {
      if (!trial) return 'The trial is ending.';
      const chatsNear = trial.chats.used >= Math.ceil(trial.chats.limit * 0.8);
      const counter = chatsNear ? `${trial.chats.used} of ${trial.chats.limit} chats used` : `${trial.orders.used} of ${trial.orders.limit} orders used`;
      return `${counter}. Ends in ${plural(trial.daysLeft, 'day')}.`;
    }
  }
}

const ACTION: Record<AdminAttentionItem['kind'], string> = {
  TRIAL_LIMIT_REACHED: 'Set plan',
  OVER_PLAN: 'Review plan',
  WHATSAPP_REQUESTED: 'Connect WhatsApp',
  STUCK_IN_SETUP: 'Open shop',
  TRIAL_ENDING: 'Set plan',
};

function ageOf(item: AdminAttentionItem): string {
  if (item.kind === 'OVER_PLAN') return 'this month';
  const from = item.kind === 'WHATSAPP_REQUESTED' && item.whatsappRequestedAt ? item.whatsappRequestedAt : item.createdAt;
  if (item.kind === 'TRIAL_ENDING' && item.trial) return plural(item.trial.daysLeft, 'day');
  return plural(daysSince(from), 'day');
}

export default function NeedsYouPage() {
  const router = useRouter();
  const { token, overview, overviewError, refreshOverview } = useAdmin();
  const [panel, setPanel] = useState<{ kind: 'plan' | 'wa'; item: AdminAttentionItem } | null>(null);

  if (!overview) {
    return overviewError ? (
      <div className="ad-page">
        <Alert variant="danger" action={<button type="button" className="btn btn--secondary btn--sm" onClick={() => void refreshOverview()}>Try again</button>}>
          {adminMessage(overviewError, 'Could not load this page.')}
        </Alert>
      </div>
    ) : (
      <div className="ad-page">
        <PageSkeleton />
      </div>
    );
  }

  const { totals, previous } = overview;
  const monthName = new Date(`${overview.period}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const lastMonth = new Date(`${previous.period}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const change = previous.orders > 0 ? Math.round(((totals.orders - previous.orders) / previous.orders) * 100) : null;
  const items = overview.attention;

  function act(item: AdminAttentionItem) {
    if (item.kind === 'WHATSAPP_REQUESTED') return setPanel({ kind: 'wa', item });
    if (item.kind === 'STUCK_IN_SETUP') return router.push(`/admin/shops/${item.shopId}`);
    setPanel({ kind: 'plan', item });
  }

  return (
    <div className="ad-page">
      <header className="ad-head">
        <div>
          <h1 className="ad-title">Needs you</h1>
          <p className="ad-sub">{items.length === 0 ? 'Nothing needs you right now.' : `${plural(items.length, 'shop')}, most urgent first.`}</p>
        </div>
      </header>

      <section className="ad-card ad-stats" aria-label="This month">
        <div className="ad-stat">
          <p className="ad-stat-label">Recurring revenue</p>
          <p className="ad-stat-value">{formatMoney(totals.recurringMinor).replace('GH₵ ', 'GH₵')}</p>
          <p className="ad-stat-note">{plural(overview.shops.paying, 'paying shop')}</p>
        </div>
        <div className="ad-stat">
          <p className="ad-stat-label">Orders in {monthName}</p>
          <p className="ad-stat-value">{totals.orders.toLocaleString()}</p>
          <p className="ad-stat-note">{change === null ? `None in ${lastMonth}` : `${change >= 0 ? '+' : ''}${change}% on ${lastMonth}`}</p>
        </div>
        <div className="ad-stat">
          <p className="ad-stat-label">Model cost</p>
          <p className="ad-stat-value">{usd(totals.llmCostUsd)}</p>
          <p className="ad-stat-note">{totals.costPerOrderUsd === null ? 'No orders yet' : `${usd(totals.costPerOrderUsd, 3)} per order`}</p>
        </div>
      </section>

      {items.length > 0 && (
        <section className="ad-card" aria-label="Shops that need you">
          {items.map((item) => {
            const tone = ATTENTION[item.kind].tone;
            return (
              <div key={`${item.shopId}-${item.kind}`} className="ad-row">
                <div className="ad-row-main">
                  <p className="ad-row-title">{item.shopName}</p>
                  <p className={tone === 'danger' ? 'ad-reason--danger' : 'ad-reason--warning'}>{ATTENTION[item.kind].label}</p>
                  <p className="ad-row-note">{detailOf(item)}</p>
                </div>
                <div className="ad-row-side">
                  <span>{ageOf(item)}</span>
                  <button type="button" className="ad-btn" onClick={() => act(item)}>
                    {ACTION[item.kind]}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {panel?.kind === 'plan' && (
        <PlanPanel
          token={token}
          shopId={panel.item.shopId}
          shopName={panel.item.shopName}
          current={panel.item.plan}
          onClose={() => setPanel(null)}
          onDone={() => {
            setPanel(null);
            void refreshOverview();
          }}
        />
      )}
      {panel?.kind === 'wa' && (
        <ConnectWhatsAppPanel
          token={token}
          shopId={panel.item.shopId}
          shopName={panel.item.shopName}
          requestedAt={panel.item.whatsappRequestedAt}
          onClose={() => setPanel(null)}
          onDone={() => {
            setPanel(null);
            void refreshOverview();
          }}
        />
      )}
    </div>
  );
}
