'use client';

import { useEffect, useState } from 'react';
import { Sheet } from '@/components/ui/Sheet';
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

/** What each plan costs and includes, as the Bowa team will quote it. Mirrors backend/src/config/plans.ts. */
const PLAN_CHOICES = [
  { name: 'Starter', priceMinor: 40_000, detail: '40 orders · 240 buyer chats a month' },
  { name: 'Growth', priceMinor: 100_000, detail: '120 orders · 720 buyer chats a month' },
  { name: 'Pro', priceMinor: 225_000, detail: '300 orders · 1,500 buyer chats a month' },
  { name: 'Scale', priceMinor: 420_000, detail: '600 orders · 3,000 buyer chats a month' },
];
const STARTER_PRICE_MINOR = 40_000;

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
  const [choosing, setChoosing] = useState(false);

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
                ? `Ended. A plan is ${formatMoney(STARTER_PRICE_MINOR, usage.currency)} a month.`
                : trial?.startedAt
                  ? `${trial.daysLeft} ${trial.daysLeft === 1 ? 'day' : 'days'} left. After that: ${formatMoney(STARTER_PRICE_MINOR, usage.currency)} a month.`
                  : `Starts with your first buyer message. After that: ${formatMoney(STARTER_PRICE_MINOR, usage.currency)} a month.`
          }
        >
          <button type="button" className={`btn btn--${trial ? 'primary' : 'secondary'}`} onClick={() => setChoosing(true)}>
            {trial ? 'Choose a plan' : 'Change plan'}
          </button>
        </SettingsRow>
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
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Choose a plan">
        <div className="stack">
          <h2>Choose a plan</h2>
          <p className="text-secondary">Reach out to the Bowa team with the plan you want and we will switch it on for you. Your shop keeps running while we do.</p>
          <ul className="set-card">
            {PLAN_CHOICES.map((choice) => (
              <li key={choice.name} className="set-row">
                <div className="set-row-text">
                  <p className="set-row-title">{choice.name}</p>
                  <p className="set-row-note">{choice.detail}</p>
                </div>
                <b className="tabular">{formatMoney(choice.priceMinor, usage.currency)} a month</b>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn--primary self-start" onClick={() => setChoosing(false)}>
            Got it
          </button>
        </div>
      </Sheet>
    </>
  );
}
