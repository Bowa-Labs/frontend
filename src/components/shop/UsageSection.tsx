'use client';

import { useEffect, useState } from 'react';
import { getUsage } from '@/lib/apiClient';
import { formatMoney } from '@/lib/format';
import { sellerMessage } from '@/lib/errorMessage';
import { Alert } from '@/components/ui/Alert';
import { SettingsRow } from './SettingsPanel';
import type { UsageMetric, UsageSummary, UsageTrial } from '@/lib/types';

function monthName(period: string): string {
  return new Date(`${period}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** A bar for one allowance. Turns amber from 80% so it is noticed before the limit, not after. */
function Meter({ label, metric, currency }: { label: string; metric: UsageMetric; currency: string }) {
  const { used, included } = metric;
  const percent = included ? Math.min(100, Math.round((used / included) * 100)) : null;
  const nearing = included != null && used >= Math.ceil(included * 0.8);

  return (
    <div className="meter">
      <div className="meter-head">
        <span className="meter-label">{label}</span>
        <b className="tabular">{included == null ? used : `${used} of ${included}`}</b>
      </div>
      {percent != null && (
        <div className="meter-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={included ?? undefined} aria-valuenow={Math.min(used, included ?? used)}>
          <div className={`meter-fill${nearing ? ' meter-fill--warning' : ''}`} style={{ width: `${percent}%` }} />
        </div>
      )}
      {metric.over > 0 && (
        <p className="text-sm text-secondary">
          {metric.over} over your plan — {formatMoney(metric.overageMinor, currency)} extra.
        </p>
      )}
    </div>
  );
}

const TRIAL_ENDED_WHY: Record<NonNullable<UsageTrial['endReason']>, string> = {
  ORDERS: 'You’ve reached your trial’s order limit.',
  CHATS: 'You’ve reached your trial’s buyer chat limit.',
  DAYS: 'Your trial’s 45 days are up.',
};

/**
 * This month's orders and buyer chats against what the shop's plan includes. Shown, never enforced:
 * going over switches nothing off, it just costs the extra.
 */
export function UsageSection({ token }: { token: string }) {
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    // Wrapped, as useFeedData's own initial load is, because the lint rule cannot see that state
    // is only set once the request has answered.
    function start() {
      getUsage(token).then(setUsage).catch(setError);
    }
    start();
  }, [token]);

  if (error != null) return <Alert variant="danger">{sellerMessage(error, 'Could not load your usage.')}</Alert>;
  if (!usage) return <p className="text-muted">Loading…</p>;

  const { trial, plan } = usage;
  return (
    <>
      {trial?.ended && (
        <Alert variant="danger">
          <strong>Your free trial has ended.</strong> {trial.endReason ? TRIAL_ENDED_WHY[trial.endReason] : ''} New buyers are now passed to you to answer
          yourself. Message the Bowa team to choose a plan and switch Bowa back on.
        </Alert>
      )}
      <div className="set-card">
        <SettingsRow
          title={plan ? plan.name : 'Free trial'}
          note={
            plan
              ? `${formatMoney(plan.priceMinor, usage.currency)} a month · ${monthName(usage.period)}`
              : trial?.ended
                ? 'Ended'
                : trial?.startedAt
                  ? `${trial.daysLeft} ${trial.daysLeft === 1 ? 'day' : 'days'} left`
                  : 'Starts with your first buyer message'
          }
        />
        <div className="set-body set-meters">
          <Meter label={trial ? 'Buyer conversations' : 'Buyer conversations this month'} metric={usage.chats} currency={usage.currency} />
          <Meter label={trial ? 'Orders taken' : 'Orders taken this month'} metric={usage.orders} currency={usage.currency} />
        </div>
      </div>
      {usage.overageTotalMinor > 0 && (
        <p>
          <strong>Extra this month: {formatMoney(usage.overageTotalMinor, usage.currency)}</strong>
        </p>
      )}
      <p className="text-sm text-muted">
        An order is a payment that cleared. A buyer conversation is one buyer, counted once a month.{' '}
        {trial
          ? 'Your trial ends at 15 orders, 100 buyer conversations or 45 days from your first buyer message, whichever comes first.'
          : 'Going over your plan never stops your shop. Extra orders and conversations are just priced.'}
      </p>
    </>
  );
}
