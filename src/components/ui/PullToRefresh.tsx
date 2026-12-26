'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { PULL_THRESHOLD, usePullToRefresh, type PullPhase } from '@/lib/usePullToRefresh';

const CHIP = 44;
const RADIUS = 18;
const CIRC = 2 * Math.PI * RADIUS;
const SETTLE = 'transform 0.26s cubic-bezier(0.2, 0.8, 0.2, 1)';

/**
 * Pull down from the top of the page on a phone to reload that page's data. A round chip with a
 * ring that fills as the finger pulls; at the threshold it closes and tints, then pins under the
 * top bar and spins while the data loads. The page is pushed down to make room and settles back.
 * No text: the status role carries the meaning for screen readers.
 *
 * Everything moves with transforms written straight to the elements (no React state per touch
 * move), so it stays on the compositor and follows the finger one-to-one.
 */
export function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const chipWrap = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const settleTimer = useRef<number | undefined>(undefined);

  const render = useCallback((pull: number, phase: PullPhase) => {
    const wrap = chipWrap.current;
    const main = document.getElementById('main');
    if (!wrap) return;
    window.clearTimeout(settleTimer.current);
    const following = phase === 'pulling' || phase === 'armed';
    const progress = Math.min(1, pull / PULL_THRESHOLD);
    const shown = Math.min(pull, PULL_THRESHOLD);
    const transition = following ? 'none' : SETTLE;

    // The page makes room for the chip.
    if (main) {
      main.style.transition = transition;
      main.style.transform = phase === 'releasing' ? 'translate3d(0,0,0)' : `translate3d(0,${pull}px,0)`;
      if (phase === 'releasing') {
        settleTimer.current = window.setTimeout(() => {
          main.style.transition = '';
          main.style.transform = '';
        }, 300);
      }
    }

    // The chip sits centred in the gap, riding down with the finger until it pins.
    const y = shown / 2 - CHIP / 2;
    wrap.style.transition = following ? 'none' : `${SETTLE}, opacity 0.2s`;
    wrap.style.transform = `translate3d(0,${phase === 'releasing' ? -CHIP : y}px,0)`;
    wrap.style.opacity = phase === 'releasing' ? '0' : phase === 'refreshing' ? '1' : String(Math.max(0.2, progress));
    wrap.dataset.state = phase;
    wrap.style.visibility = phase === 'idle' ? 'hidden' : 'visible';
    wrap.setAttribute('aria-label', phase === 'refreshing' ? 'Refreshing' : 'Pull to refresh');
    if (ring.current) {
      const refreshing = phase === 'refreshing';
      ring.current.style.strokeDasharray = refreshing ? `${CIRC * 0.3} ${CIRC}` : String(CIRC);
      ring.current.style.strokeDashoffset = refreshing ? '0' : String(CIRC * (1 - progress));
    }
    if (phase === 'releasing') {
      settleTimer.current = window.setTimeout(() => {
        wrap.style.visibility = 'hidden';
        wrap.dataset.state = 'idle';
      }, 300);
    }
  }, []);

  usePullToRefresh(onRefresh, render);
  // Rendered on <body>: the page is moved with a transform, which would carry a fixed chip along with it.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  useEffect(
    () => () => {
      window.clearTimeout(settleTimer.current);
      const main = document.getElementById('main');
      if (main) {
        main.style.transition = '';
        main.style.transform = '';
      }
    },
    [],
  );

  if (!mounted) return null;
  return createPortal(
    <div className="ptr" ref={chipWrap} data-state="idle" role="status" aria-label="Pull to refresh" style={{ visibility: 'hidden' }}>
      <span className="ptr-chip">
        <svg viewBox="0 0 44 44" width={CHIP} height={CHIP} aria-hidden="true">
          <circle ref={ring} className="ptr-ring" cx="22" cy="22" r={RADIUS} fill="none" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 22 22)" strokeDasharray={CIRC} strokeDashoffset={CIRC} />
        </svg>
      </span>
    </div>,
    document.body,
  );
}
