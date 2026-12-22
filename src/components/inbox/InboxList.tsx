'use client';

import Link from 'next/link';
import type { InboxItem } from '@/lib/queue';
import { clockTime, dayLabel } from '@/lib/time';
import { useNow } from '@/lib/useNow';

/** "9:22" today, otherwise "Yesterday" or the date. */
function when(at: string, now: number): string {
  const day = dayLabel(at, now);
  return day === 'Today' ? clockTime(at) : day;
}

/** Who needs you. A dot marks a buyer who is waiting; each row opens that buyer's chat. */
export function InboxList({ items, selectedId }: { items: InboxItem[]; selectedId: string | null }) {
  const now = useNow(30_000);

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-title">You&apos;re all caught up.</p>
        <p>When a buyer asks something Bowa can&apos;t answer, it shows up here.</p>
      </div>
    );
  }

  return (
    <ul className="inbox-rows">
      {items.map((item) => (
        <li key={item.conversationId}>
          <Link
            href={`/inbox?conversation=${item.conversationId}`}
            className={`inbox-row${item.waiting ? ' inbox-row--waiting' : ''}`}
            aria-current={item.conversationId === selectedId ? 'true' : undefined}
          >
            <span className="inbox-row-top">
              <span className="inbox-row-dot" aria-hidden="true" />
              <span className="truncate inbox-row-name">{item.name}</span>
              <span className="inbox-row-time tabular">{now != null ? when(item.at, now) : ''}</span>
            </span>
            <span className="inbox-row-preview">{item.preview}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
