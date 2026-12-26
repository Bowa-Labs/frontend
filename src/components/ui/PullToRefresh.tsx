'use client';

import { PULL_THRESHOLD, usePullToRefresh } from '@/lib/usePullToRefresh';

/**
 * Pull down from the top of the page on a phone to reload that page's data. Renders only the small
 * spinner; the page itself stays where it is.
 */
export function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const { pull, refreshing } = usePullToRefresh(onRefresh);
  if (pull <= 0 && !refreshing) return null;
  const progress = Math.min(1, pull / PULL_THRESHOLD);
  return (
    <div className="ptr" style={{ transform: `translateY(${pull}px)`, opacity: refreshing ? 1 : progress }} role="status" aria-live="polite">
      <span
        className="ptr-spinner"
        data-spinning={refreshing}
        style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
        aria-hidden="true"
      />
      <span className="visually-hidden">{refreshing ? 'Refreshing' : 'Pull to refresh'}</span>
    </div>
  );
}
