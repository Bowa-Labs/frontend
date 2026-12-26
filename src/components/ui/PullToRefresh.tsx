'use client';

import { useEffect } from 'react';
import { PULL_THRESHOLD, usePullToRefresh } from '@/lib/usePullToRefresh';

const CHIP = 44;
const RADIUS = 18;
const CIRC = 2 * Math.PI * RADIUS;

/**
 * Pull down from the top of the page on a phone to reload that page's data. A round chip with a
 * ring that fills as the finger pulls; at the threshold it closes and tints, then pins under the
 * top bar and spins while the data loads. The page is pushed down to make room and settles back.
 * No text: the status role carries the meaning for screen readers.
 */
export function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const { pull, refreshing } = usePullToRefresh(onRefresh);
  const offset = refreshing ? PULL_THRESHOLD : pull;
  const progress = Math.min(1, pull / PULL_THRESHOLD);
  const armed = !refreshing && progress >= 1;
  const dragging = pull > 0 && !refreshing;

  // The page content is pushed down by the same amount; main reads it from this variable.
  useEffect(() => {
    document.documentElement.style.setProperty('--ptr-offset', `${offset}px`);
    document.documentElement.toggleAttribute('data-ptr-dragging', dragging);
  }, [offset, dragging]);
  useEffect(
    () => () => {
      document.documentElement.style.removeProperty('--ptr-offset');
      document.documentElement.removeAttribute('data-ptr-dragging');
    },
    [],
  );

  if (offset <= 0) return null;
  const state = refreshing ? 'refreshing' : armed ? 'armed' : 'pulling';
  return (
    <div className="ptr" data-state={state} data-dragging={dragging} style={{ ['--ptr-y' as string]: `${offset / 2 - CHIP / 2}px`, opacity: refreshing ? 1 : Math.max(0.2, progress) }} role="status" aria-label={refreshing ? 'Refreshing' : 'Pull to refresh'}>
      <span className="ptr-chip">
        <svg viewBox="0 0 44 44" width={CHIP} height={CHIP} aria-hidden="true">
          <circle
            className="ptr-ring"
            cx="22"
            cy="22"
            r={RADIUS}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            transform="rotate(-90 22 22)"
            strokeDasharray={refreshing ? `${CIRC * 0.3} ${CIRC}` : CIRC}
            strokeDashoffset={refreshing ? 0 : CIRC * (1 - progress)}
          />
        </svg>
      </span>
    </div>
  );
}
