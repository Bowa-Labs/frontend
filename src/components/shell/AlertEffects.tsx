'use client';

import { useEffect, useMemo, useRef } from 'react';
import { alertSoundEnabled, playAlertSound, unlockAlertSound } from '@/lib/alertSound';
import { buildInbox } from '@/lib/queue';
import { useFeed } from './FeedProvider';

const BASE_TITLE_KEY = 'data-base-title';

/**
 * What a seller notices without looking at the page: a chime when a new paid order or a waiting
 * buyer arrives, and the count of things needing them in the browser tab's title and on the
 * installed app's icon. (Push covers the app being closed; this covers it being open.)
 * Renders nothing. Lives inside FeedProvider.
 */
export function AlertEffects() {
  const { orders, handoffs, conversations, loading } = useFeed();
  const toSend = useMemo(() => orders.filter((o) => o.status === 'PAID'), [orders]);
  const waiting = useMemo(() => buildInbox(handoffs, conversations).filter((i) => i.waiting), [handoffs, conversations]);
  const count = toSend.length + waiting.length;

  // The browser only allows sound after the seller has touched the page once.
  useEffect(() => {
    const unlock = () => unlockAlertSound();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Chime for anything not seen before. The first load only records what is already there.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (loading) return;
    const ids = [...toSend.map((o) => `order:${o._id}`), ...waiting.map((i) => `${i.kind}:${i.conversationId}`)];
    const previous = seen.current;
    seen.current = new Set(ids);
    if (previous && ids.some((id) => !previous.has(id)) && alertSoundEnabled()) playAlertSound();
  }, [loading, toSend, waiting]);

  // "(3) Bowa" in the tab, and the number on the app icon where the browser supports it.
  useEffect(() => {
    const root = document.documentElement;
    if (!root.getAttribute(BASE_TITLE_KEY)) root.setAttribute(BASE_TITLE_KEY, document.title.replace(/^\(\d+\)\s*/, ''));
    const base = root.getAttribute(BASE_TITLE_KEY) ?? document.title;
    document.title = count > 0 ? `(${count}) ${base}` : base;
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (count > 0) nav.setAppBadge?.(count).catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});
  }, [count]);

  return null;
}
