'use client';

import { useState } from 'react';
import { formatMoney } from '@/lib/format';
import { summarize } from '@/lib/summary';
import { useNow } from '@/lib/useNow';
import type { ChatsRepliedToday, FeedOrder } from '@/lib/types';

/** The top of Orders, one compact row: what is ready to send, what was paid today and how many chats were replied to (tap the number for the Bowa / you split). */
export function GreetingBand({ orders, chatsReplied }: { orders: FeedOrder[]; chatsReplied: ChatsRepliedToday | null }) {
  const now = useNow(60_000);
  const [showSplit, setShowSplit] = useState(false);
  // Nothing date-based can be worded until the clock is known (see useNow).
  if (now == null) return <div className="band" aria-hidden="true" />;

  const s = summarize(orders, now);
  const toSend = orders.filter((o) => o.status === 'PAID').length;
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.';
  const headline = toSend === 0 ? 'Nothing to send right now.' : `${toSend} ${toSend === 1 ? 'order' : 'orders'} ready to send.`;

  return (
    <section className="band" aria-label="Today">
      <p className="band-headline">
        {headline} {greeting}
      </p>
      <div className="band-figures">
        <div className="band-side">
          <p className="band-label">Paid today</p>
          <p className="band-amount tabular">{formatMoney(s.paidToday, s.currency)}</p>
        </div>
        {chatsReplied && (
          <div className="band-side">
            <p className="band-label">Chats replied today</p>
            <button
              type="button"
              className="band-amount band-amount--button tabular"
              aria-expanded={showSplit}
              aria-controls="band-chats-split"
              onClick={() => setShowSplit((v) => !v)}
            >
              {chatsReplied.total}
            </button>
            {showSplit && (
              <p id="band-chats-split" className="band-small">
                Bowa {chatsReplied.byBowa} · you {chatsReplied.bySeller}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
