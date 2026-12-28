'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { adminViewAsShop, connectSellerWhatsApp, setAdminShopPlan, setAdminShopStatus } from '@/lib/apiClient';
import { adminMessage } from '@/lib/adminError';
import { formatMoney } from '@/lib/format';
import { PLAN_DETAILS, PLAN_NAME, SUSPENSION_REASON } from '@/lib/labels';
import type { PlanTier, SuspensionReason } from '@/lib/types';
import { AdminPanel, ReasonSelect } from './AdminPanel';

interface PanelProps {
  token: string;
  shopId: string;
  shopName: string;
  onClose: () => void;
  onDone: () => void;
}

const TIERS = Object.keys(PLAN_NAME) as PlanTier[];

const SUSPEND_MESSAGE: Record<SuspensionReason, string> = {
  UNPAID_INVOICE: 'Your Bowa shop is paused because a payment didn’t go through. Reply here and we’ll sort it out.',
  POLICY_VIOLATION: 'Your Bowa shop is paused because it broke our rules. Reply here and we’ll explain.',
  SELLER_REQUEST: 'Your Bowa shop is paused as you asked. Reply here whenever you want it back on.',
  OTHER: 'Your Bowa shop is paused. Reply here and we’ll explain.',
};

function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<unknown>, fallback = "Couldn't reach the server.") {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      setError(adminMessage(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

/** Puts a shop on a plan, or back on the free trial. */
export function PlanPanel({ token, shopId, shopName, current, onClose, onDone }: PanelProps & { current: PlanTier | null }) {
  const [choice, setChoice] = useState<PlanTier | null>(current);
  const [reason, setReason] = useState('Seller asked');
  const { busy, error, run } = useAction();

  return (
    <AdminPanel
      title="Change plan"
      intro={`${shopName}. Going over a plan is never blocked. Extras are billed per item.`}
      onClose={onClose}
      actions={
        <>
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            disabled={busy || choice === current}
            onClick={async () => {
              if (await run(() => setAdminShopPlan(token, shopId, choice, reason || undefined))) onDone();
            }}
          >
            {busy ? 'Saving…' : 'Save plan'}
          </button>
        </>
      }
    >
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="ad-choices" role="radiogroup" aria-label="Plan">
        <button type="button" role="radio" aria-checked={choice === null} className="ad-choice" onClick={() => setChoice(null)}>
          <span>
            Free trial
            <small>15 orders, 100 chats or 45 days</small>
          </span>
          <b>Free</b>
        </button>
        {TIERS.map((tier) => (
          <button key={tier} type="button" role="radio" aria-checked={choice === tier} className="ad-choice" onClick={() => setChoice(tier)}>
            <span>
              {PLAN_NAME[tier]}
              <small>
                {PLAN_DETAILS[tier].orders} orders, {PLAN_DETAILS[tier].chats} chats
              </small>
            </span>
            <b>{formatMoney(PLAN_DETAILS[tier].priceMinor)}</b>
          </button>
        ))}
      </div>
      <p className="ad-panel-note">Takes effect now. This month&rsquo;s usage carries over.</p>
      <ReasonSelect options={['Seller asked', 'Trial ended', 'Usage grew', 'Correction']} value={reason} onChange={setReason} />
    </AdminPanel>
  );
}

/** Pauses a shop. A reason is required, and the message to the seller is optional. */
export function SuspendPanel({ token, shopId, shopName, onClose, onDone }: PanelProps) {
  const [reason, setReason] = useState<SuspensionReason>('UNPAID_INVOICE');
  const [message, setMessage] = useState(SUSPEND_MESSAGE.UNPAID_INVOICE);
  const { busy, error, run } = useAction();
  const keys = Object.keys(SUSPENSION_REASON) as SuspensionReason[];

  return (
    <AdminPanel
      title="Suspend shop"
      intro={
        <>
          <p>{shopName}</p>
          <p className="ad-warn">The bot stops replying and buyers are told the shop is unavailable. The seller can still sign in to see their data.</p>
        </>
      }
      onClose={onClose}
      actions={
        <>
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--danger"
            disabled={busy}
            onClick={async () => {
              const note = message.trim() || undefined;
              if (await run(() => setAdminShopStatus(token, shopId, { status: 'SUSPENDED', reason, note, notifySeller: Boolean(note) }))) onDone();
            }}
          >
            {busy ? 'Suspending…' : 'Suspend shop'}
          </button>
        </>
      }
    >
      {error && <Alert variant="danger">{error}</Alert>}
      <label className="ad-label" htmlFor="ad-suspend-reason">
        Reason
      </label>
      <select
        id="ad-suspend-reason"
        className="select ad-select"
        value={reason}
        onChange={(e) => {
          const next = e.target.value as SuspensionReason;
          setReason(next);
          setMessage(SUSPEND_MESSAGE[next]);
        }}
      >
        {keys.map((key) => (
          <option key={key} value={key}>
            {SUSPENSION_REASON[key]}
          </option>
        ))}
      </select>
      <label className="ad-label" htmlFor="ad-suspend-message">
        Message to the seller
      </label>
      <textarea id="ad-suspend-message" className="textarea" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
    </AdminPanel>
  );
}

/** Brings a paused shop back. */
export function ReinstatePanel({ token, shopId, shopName, onClose, onDone }: PanelProps) {
  const [reason, setReason] = useState('Payment received');
  const { busy, error, run } = useAction();

  return (
    <AdminPanel
      title="Reinstate shop"
      intro={
        <>
          <p>{shopName}</p>
          <p>The bot starts replying again right away. Buyers who wrote while it was off will not get automatic replies. The seller is told in their own chat.</p>
        </>
      }
      onClose={onClose}
      actions={
        <>
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            disabled={busy}
            onClick={async () => {
              if (await run(() => setAdminShopStatus(token, shopId, { status: 'LIVE', reason: reason || undefined, notifySeller: true }))) onDone();
            }}
          >
            {busy ? 'Reinstating…' : 'Reinstate shop'}
          </button>
        </>
      }
    >
      {error && <Alert variant="danger">{error}</Alert>}
      <ReasonSelect options={['Payment received', 'Suspended by mistake', 'Issue resolved']} value={reason} onChange={setReason} />
    </AdminPanel>
  );
}

/** Signs this browser in as the seller for 30 minutes. */
export function ViewAsPanel({ token, shopId, shopName, onClose, onOpened }: Omit<PanelProps, 'onDone'> & { onOpened: (sessionToken: string) => void }) {
  const [reason, setReason] = useState('Seller asked for help');
  const { busy, error, run } = useAction();

  return (
    <AdminPanel
      title="View as shop"
      intro={
        <>
          <p>{shopName}</p>
          <p>You will be signed in as the seller for 30 minutes, with full access. Sign out of the shop to come back. Everything you do is recorded.</p>
        </>
      }
      onClose={onClose}
      actions={
        <>
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn--primary"
            disabled={busy}
            onClick={async () => {
              let opened: string | null = null;
              if (await run(async () => (opened = (await adminViewAsShop(token, shopId, reason || undefined)).sessionToken), "Couldn't open the shop view.") && opened) onOpened(opened);
            }}
          >
            {busy ? 'Opening…' : 'Open seller view'}
          </button>
        </>
      }
    >
      {error && <Alert variant="danger">{error}</Alert>}
      <ReasonSelect options={['Seller asked for help', 'Investigating an error', 'Setting up for them']} value={reason} onChange={setReason} />
    </AdminPanel>
  );
}

/** Connects the seller's WhatsApp number with the Meta details the team holds. */
export function ConnectWhatsAppPanel({ token, shopId, shopName, requestedAt, onClose, onDone }: PanelProps & { requestedAt: string | null }) {
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const ready = phoneNumberId.trim() !== '' && wabaId.trim() !== '' && accessToken.trim() !== '';

  return (
    <AdminPanel
      title="Connect WhatsApp"
      intro={`${shopName}.${requestedAt ? ` Asked on ${new Date(requestedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}.` : ''}`}
      onClose={onClose}
      actions={
        link ? (
          <button type="button" className="ad-btn ad-btn--primary" onClick={onDone}>
            Done
          </button>
        ) : (
          <>
            <button type="button" className="ad-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="ad-btn ad-btn--primary"
              disabled={busy || !ready}
              onClick={async () => {
                let result: { ownerBindingUrl: string | null } | null = null;
                const ok = await run(async () => {
                  result = await connectSellerWhatsApp(token, shopId, { phoneNumberId: phoneNumberId.trim(), wabaId: wabaId.trim(), accessToken: accessToken.trim() });
                });
                if (ok) setLink((result as { ownerBindingUrl: string | null } | null)?.ownerBindingUrl ?? 'Connected.');
              }}
            >
              {busy ? 'Connecting…' : 'Connect WhatsApp'}
            </button>
          </>
        )
      }
    >
      {error && <Alert variant="danger">{error}</Alert>}
      {link ? (
        <>
          <Alert variant="success">WhatsApp is connected.</Alert>
          {link.startsWith('http') && (
            <>
              <span className="ad-label">Owner link (valid 30 minutes)</span>
              <p className="ad-row-note">Send this to the seller so alerts reach their phone.</p>
              <code className="text-sm">{link}</code>
            </>
          )}
        </>
      ) : (
        <>
          <p className="ad-panel-note">The number must not be on another WhatsApp account.</p>
          <label className="ad-label" htmlFor="ad-wa-phone">
            Phone number ID
          </label>
          <input id="ad-wa-phone" className="input" value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} />
          <label className="ad-label" htmlFor="ad-wa-waba">
            WhatsApp Business account ID
          </label>
          <input id="ad-wa-waba" className="input" value={wabaId} onChange={(e) => setWabaId(e.target.value)} />
          <label className="ad-label" htmlFor="ad-wa-token">
            Access token
          </label>
          <input id="ad-wa-token" className="input" type="password" autoComplete="off" value={accessToken} onChange={(e) => setAccessToken(e.target.value)} />
        </>
      )}
    </AdminPanel>
  );
}
