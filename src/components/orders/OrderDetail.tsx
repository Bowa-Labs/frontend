'use client';

import { useState } from 'react';
import Link from 'next/link';
import { dispatchOrder, deliverOrder } from '@/lib/apiClient';
import { displayPhone, formatMoney, telHref } from '@/lib/format';
import { sellerMessage } from '@/lib/errorMessage';
import { ORDER_STATUS, STOCK_LOST_ALERT } from '@/lib/labels';
import { lineSummary, orderName } from '@/lib/orderLines';
import { clockTime, dayLabel } from '@/lib/time';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { Alert } from '@/components/ui/Alert';
import type { FeedOrder } from '@/lib/types';

/** When the order reached `status`, from its history (the payment time is stored separately and is the more exact one). */
function reachedAt(order: FeedOrder, status: FeedOrder['status'] | 'PLACED'): string | null {
  if (status === 'PLACED') return order.createdAt;
  if (status === 'PAID' && order.payment.paidAt) return order.payment.paidAt;
  return order.statusHistory.find((h) => h.to === status)?.at ?? null;
}

const CHANNEL_LABEL = { telegram: 'Telegram', whatsapp: 'WhatsApp' } as const;

function stamp(iso: string): string {
  return `${dayLabel(iso)}, ${clockTime(iso)}`;
}

const STEPS: Array<{ status: FeedOrder['status'] | 'PLACED'; label: string }> = [
  { status: 'PLACED', label: 'Ordered' },
  { status: 'PAID', label: 'Paid' },
  { status: 'DISPATCHED', label: 'Sent' },
  { status: 'DELIVERED', label: 'Delivered' },
];

/**
 * Everything about one order, with the actions the seller can take on it. Shown in the Orders popup.
 */
export function OrderDetail({
  order,
  token,
  onPatched,
  onClose,
}: {
  order: FeedOrder;
  token: string;
  onPatched: (order: FeedOrder) => void;
  onClose: () => void;
}) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const statusInfo = ORDER_STATUS[order.status];
  const closed = order.status === 'CANCELLED' || order.status === 'EXPIRED';
  const phone = order.delivery.phone || order.buyer.phone;

  async function run(action: () => Promise<{ order: FeedOrder }>) {
    setBusy(true);
    setActionError(null);
    try {
      const res = await action();
      onPatched(res.order);
    } catch (err) {
      setActionError(sellerMessage(err, 'Could not update that order.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleDispatch() {
    const ok = await confirm({ title: 'Mark this as sent?', body: 'Only do this once the item is on its way to the buyer.', confirmLabel: "Yes, it's sent" });
    if (ok) await run(() => dispatchOrder(token, order._id));
  }

  async function handleDeliver() {
    const ok = await confirm({ title: 'Mark this as delivered?', body: 'This closes the order.', confirmLabel: 'Yes, delivered' });
    if (ok) await run(() => deliverOrder(token, order._id));
  }

  const pin = order.delivery.location ?? null;
  const placed = order.createdAt;
  // The first step not reached yet is the one the order is waiting on.
  const nextStep = STEPS.find((step) => !reachedAt(order, step.status));

  return (
    <div className="popup">
      <header className="popup-head">
        <div className="popup-head-text">
          <div className="cluster">
            <h2>{orderName(order)}</h2>
            <span className={`badge badge--${statusInfo.tone}`}>{statusInfo.chip}</span>
          </div>
          <p className="text-sm text-muted">{stamp(placed)} · Taken by Bowa{order.channel ? ` on ${CHANNEL_LABEL[order.channel]}` : ''}</p>
        </div>
        <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div className="popup-body">
      <section className="order-section">
        <p className="label">Items</p>
        <ul className="order-lines">
          {order.lines.map((line) => (
            <li key={line.variant.variantId} className="order-line">
              <span className="order-line-main">
                <span className="order-line-name">{line.item.nameSnapshot}</span>
                <span className="text-sm text-muted">{lineSummary(line)}</span>
              </span>
              <span className="tabular order-line-total">{formatMoney(line.lineTotal, order.currency)}</span>
            </li>
          ))}
        </ul>
        {order.deliveryFee > 0 && (
          <div className="order-sum">
            <span>Delivery</span>
            <span className="tabular">{formatMoney(order.deliveryFee, order.currency)}</span>
          </div>
        )}
        <div className="order-sum order-sum--total">
          <span>Total</span>
          <span className="tabular">{formatMoney(order.total, order.currency)}</span>
        </div>
      </section>

      {order.fulfillmentRisk === 'STOCK_LOST' && <Alert variant="danger">{STOCK_LOST_ALERT}</Alert>}
      {order.status === 'AWAITING_PAYMENT' && <p className="note note--warning">{statusInfo.hint}</p>}

      <section className="order-section order-boxes">
        <div>
          <p className="label">Buyer</p>
          <p className="order-box-main">{order.delivery.name || order.buyer.name || 'Buyer'}</p>
          {order.channel && <p className="order-box-sub">{CHANNEL_LABEL[order.channel]}</p>}
          <a href={telHref(phone)} className="order-box-link">
            {displayPhone(phone)}
          </a>
        </div>
        <div>
          <p className="label">Delivery</p>
          <p className="order-box-main">{order.delivery.area || pin?.name || (pin ? 'Shared location' : 'Not given')}</p>
          {order.delivery.address || pin?.address ? <p className="order-box-sub">{order.delivery.address || pin?.address}</p> : null}
          {order.delivery.notes ? <p className="order-box-sub">{order.delivery.notes}</p> : null}
        </div>
      </section>

      {!closed && (
        <section className="order-section">
          <ol className="order-steps" aria-label="Order progress">
            {STEPS.map((step) => {
              const at = reachedAt(order, step.status);
              const isNext = step === nextStep;
              return (
                <li key={step.status} className="order-step" data-done={at ? 'true' : 'false'} data-next={isNext ? 'true' : 'false'}>
                  <span className="order-step-dot" aria-hidden="true">
                    {at && (
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </span>
                  <span className="order-step-label">{step.label}</span>
                  <span className="order-step-time">{at ? stamp(at) : isNext ? 'Next step' : 'Not yet'}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      </div>

      {actionError && <Alert variant="danger" inline>{actionError}</Alert>}

      <footer className="popup-foot">
        <Link href={`/inbox?conversation=${order.conversationId}`} className="btn btn--link">
          Message buyer
        </Link>
        {order.status === 'PAID' && (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={handleDispatch}>
            Mark as sent
          </button>
        )}
        {order.status === 'DISPATCHED' && (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={handleDeliver}>
            Mark as delivered
          </button>
        )}
      </footer>
    </div>
  );
}
