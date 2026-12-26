'use client';

import { useEffect, useRef, useState } from 'react';

/** How far the finger must travel (after damping) before letting go refreshes. */
const THRESHOLD = 64;
/** The chip never travels further than this, however far the finger goes: it pins here. */
const MAX_PULL = 64;
/** Finger movement is damped so the pull feels elastic. */
const DAMPING = 0.5;

export type PullState = { pull: number; refreshing: boolean };

/** The nearest ancestor that scrolls vertically, or null when the page itself does. */
function scrollParent(el: Element | null): Element | null {
  for (let node = el; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/**
 * Pull down from the top of a page to reload it. Touch only, so it does nothing on a desktop, and
 * it works in the installed app where the browser's own pull-to-refresh does not exist. Starting a
 * pull inside a list that has been scrolled, a sheet or a text field never triggers it.
 */
export function usePullToRefresh(onRefresh: () => Promise<unknown>, enabled = true): PullState {
  const [state, setState] = useState<PullState>({ pull: 0, refreshing: false });
  const refreshFn = useRef(onRefresh);
  useEffect(() => {
    refreshFn.current = onRefresh;
  });

  useEffect(() => {
    if (!enabled) return;
    // Stop the browser's own pull-to-refresh (and bounce) from fighting ours.
    document.documentElement.classList.add('ptr-active');

    let startY = 0;
    let tracking = false;
    let pulled = 0;
    let busy = false;

    function onStart(e: TouchEvent) {
      tracking = false;
      pulled = 0;
      if (busy || e.touches.length !== 1) return;
      const target = e.target instanceof Element ? e.target : null;
      // Not while a dialog, a popup or a text field has the seller's attention.
      if (target?.closest('[role="dialog"], [aria-modal="true"], dialog, input, textarea, select, [contenteditable="true"], [data-no-ptr]')) return;
      const inner = scrollParent(target);
      if (inner ? inner.scrollTop > 0 : window.scrollY > 0) return;
      startY = e.touches[0].clientY;
      tracking = true;
    }

    function onMove(e: TouchEvent) {
      if (!tracking) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        // Going up: it is a normal scroll.
        if (pulled > 0) {
          pulled = 0;
          setState((s) => ({ ...s, pull: 0 }));
        }
        return;
      }
      if (e.cancelable) e.preventDefault();
      pulled = Math.min(MAX_PULL, dy * DAMPING);
      setState((s) => ({ ...s, pull: pulled }));
    }

    function onEnd() {
      if (!tracking) return;
      tracking = false;
      if (pulled < THRESHOLD) {
        pulled = 0;
        setState((s) => ({ ...s, pull: 0 }));
        return;
      }
      busy = true;
      pulled = 0;
      setState({ pull: THRESHOLD, refreshing: true });
      // Hold the spinner a moment so a fast answer doesn't just flicker.
      Promise.all([refreshFn.current().catch(() => undefined), new Promise((r) => setTimeout(r, 600))]).then(() => {
        busy = false;
        setState({ pull: 0, refreshing: false });
      });
    }

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      document.documentElement.classList.remove('ptr-active');
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, [enabled]);

  return state;
}

export const PULL_THRESHOLD = THRESHOLD;
