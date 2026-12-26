'use client';

import { formatMoney } from '@/lib/format';
import { summarize } from '@/lib/summary';
import { useNow } from '@/lib/useNow';
import type { ChatsRepliedToday, FeedOrder } from '@/lib/types';

/** The top of Orders: today's date, what is ready to send, what was paid today and how many chats were replied to. */
export function GreetingBand({ orders, chatsReplied }: { orders: FeedOrder[]; chatsReplied: ChatsRepliedToday | null }) {
  const now = useNow(60_000);
  // Nothing date-based can be worded until the clock is known (see useNow).
  if (now == null) return <div className="band" aria-hidden="true" />;

  const s = summarize(orders, now);
  const toSend = orders.filter((o) => o.status === 'PAID').length;
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning.' : hour < 18 ? 'Good afternoon.' : 'Good evening.';
  const headline = toSend === 0 ? 'Nothing to send right now.' : `${toSend} ${toSend === 1 ? 'order' : 'orders'} ready to send.`;

  return (
    <section className="band" aria-label="Today">
      <div className="band-main">
        <p className="band-label">{new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}</p>
        <p className="band-headline">
          {headline} {greeting}
        </p>
        {s.waitingCount > 0 && (
          <p className="band-small">
            {s.waitingCount === 1 ? '1 order is' : `${s.waitingCount} orders are`} waiting for payment.
          </p>
        )}
      </div>
      <div className="band-figures">
        <div className="band-side">
          <p className="band-label">Paid today</p>
          <p className="band-amount tabular">{formatMoney(s.paidToday, s.currency)}</p>
        </div>
        {chatsReplied && (
          <div className="band-side">
            <p className="band-label">Chats replied today</p>
            <p className="band-amount tabular">{chatsReplied.total}</p>
            <p className="band-small">
              Bowa {chatsReplied.byBowa} · you {chatsReplied.bySeller}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
