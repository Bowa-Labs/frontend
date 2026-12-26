'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_BASE_URL, getChatsRepliedToday, getFeedTicket, getHandoffs, getOrders, getTakenOverConversations } from './apiClient';
import type { ChatsRepliedToday, FeedConversation, FeedHandoff, FeedOrder } from './types';

// Enough recent orders for Home's day totals and the Orders list, without paging.
const FEED_ORDER_LIMIT = 200;

// Safety net for anything the live stream misses (a dropped connection, a laptop that slept).
const POLL_MS = 60_000;
const RECONNECT_BASE_MS = 1_000;
const RECONNECT_MAX_MS = 30_000;

interface FeedSnapshot {
  orders: FeedOrder[];
  handoffs: FeedHandoff[];
  conversations: FeedConversation[];
  chatsReplied: ChatsRepliedToday | null;
}

// A refetch triggered by a live event applies immediately only when it's safe to move cards
// under the seller's finger — no reply textarea focused and no confirm dialog open. Otherwise
// the new data is staged and a "N new updates" pill offers to apply it.
function safeToApplyNow(): boolean {
  if (document.querySelector('dialog[open]')) return false;
  const active = document.activeElement;
  if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) return false;
  return true;
}

/**
 * The seller's orders, assistant questions and taken-over chats, kept live.
 *
 * Live updates come from a server-sent-events stream that only says "something changed"; each
 * event triggers a refetch. The stream is not trusted to stay up on its own:
 * - A browser EventSource reconnects by itself after a dropped connection, but NOT after an HTTP
 *   error (too many tabs open, a restart returning 502). That case is reconnected here with backoff.
 * - Every reconnect refetches once, since events sent while it was down are gone.
 * - The feed also refetches when the tab becomes visible or the network returns, and once a minute
 *   while visible, so a single missed event repairs itself.
 *
 * Use it through FeedProvider so the whole signed-in app shares one stream and one copy of the data.
 */
export function useFeedData(token: string | null) {
  const [orders, setOrders] = useState<FeedOrder[]>([]);
  const [handoffs, setHandoffs] = useState<FeedHandoff[]>([]);
  const [conversations, setConversations] = useState<FeedConversation[]>([]);
  // null until known, or when the count could not be fetched: the banner then simply leaves it out.
  const [chatsReplied, setChatsReplied] = useState<ChatsRepliedToday | null>(null);
  // Goes up on every live "a chat changed" event, so an open chat view knows to fetch its messages again.
  const [conversationTick, setConversationTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // The raw error, not a pre-extracted message — sellerMessage() needs the ApiError's `code`.
  const [error, setError] = useState<unknown>(null);
  const [pendingUpdates, setPendingUpdates] = useState(0);
  const pendingSnapshot = useRef<FeedSnapshot | null>(null);
  // Only the newest request's answer is used, so a slow older response can't overwrite a newer one.
  const requestSeq = useRef(0);
  const loadedOnce = useRef(false);

  const applyPending = useCallback(() => {
    const snapshot = pendingSnapshot.current;
    if (!snapshot) return;
    setOrders(snapshot.orders);
    setHandoffs(snapshot.handoffs);
    setConversations(snapshot.conversations);
    setChatsReplied(snapshot.chatsReplied);
    pendingSnapshot.current = null;
    setPendingUpdates(0);
  }, []);

  const load = useCallback(
    async (isBackgroundRefresh: boolean, applyNow = false) => {
      if (!token) return;
      const mine = ++requestSeq.current;
      // Until the first load has landed the seller sees a skeleton, not stale content, so there is
      // nothing to protect from moving: apply directly even if the trigger was a live event.
      const background = isBackgroundRefresh && loadedOnce.current;
      if (background) setRefreshing(true);
      else setLoading(true);
      try {
        const [ordersRes, handoffsRes, conversationsRes, statsRes] = await Promise.all([
          getOrders(token, undefined, FEED_ORDER_LIMIT),
          getHandoffs(token),
          getTakenOverConversations(token),
          // A nice-to-have figure: if it fails the rest of the feed still loads.
          getChatsRepliedToday(token).catch(() => null),
        ]);
        if (mine !== requestSeq.current) return; // a newer request has started; its answer wins
        const snapshot: FeedSnapshot = { orders: ordersRes.orders, handoffs: handoffsRes.handoffs, conversations: conversationsRes.conversations, chatsReplied: statsRes?.chatsReplied ?? null };
        if (background && !applyNow && !safeToApplyNow()) {
          pendingSnapshot.current = snapshot;
          setPendingUpdates((n) => n + 1);
        } else {
          pendingSnapshot.current = null;
          setPendingUpdates(0);
          setOrders(snapshot.orders);
          setHandoffs(snapshot.handoffs);
          setConversations(snapshot.conversations);
          setChatsReplied(snapshot.chatsReplied);
        }
        loadedOnce.current = true;
        setError(null);
      } catch (err) {
        if (mine !== requestSeq.current) return;
        setError(err);
      } finally {
        if (mine === requestSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [token],
  );

  const refresh = useCallback(() => load(false), [load]);
  // Pull-to-refresh: the seller asked for it, so keep what is on screen (no skeleton) and apply the answer straight away.
  const reload = useCallback(() => load(true, true), [load]);

  useEffect(() => {
    if (!token) return;
    function initial() {
      load(false);
    }
    initial();
  }, [token, load]);

  // The live stream, with reconnects.
  useEffect(() => {
    if (!token) return;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let droppedSinceLastOpen = false;
    let stopped = false;

    const onEvent = () => load(true);

    function retryLater() {
      const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** failures);
      failures += 1;
      retryTimer = setTimeout(connect, delay);
    }

    async function connect() {
      if (stopped) return;
      // EventSource cannot send an Authorization header, so trade the session for a one-time ticket
      // and put only that in the URL. Each (re)connect needs a fresh one.
      let ticket: string;
      try {
        ticket = (await getFeedTicket(token ?? '')).ticket;
      } catch {
        if (!stopped) retryLater();
        return;
      }
      if (stopped) return;
      const next = new EventSource(`${DEFAULT_BASE_URL}/feed/sse?ticket=${encodeURIComponent(ticket)}`);
      source = next;
      next.addEventListener('order', onEvent);
      next.addEventListener('handoff', onEvent);
      // A chat was taken over, handed back, or a message was added to one you are handling.
      next.addEventListener('conversation', () => {
        setConversationTick((n) => n + 1);
        load(true);
      });
      // Sent after a gap in the live stream (the server lost its place): anything could have changed.
      next.addEventListener('resync', onEvent);
      next.onopen = () => {
        // Events sent while we were disconnected are gone — catch up once.
        if (droppedSinceLastOpen) load(true);
        droppedSinceLastOpen = false;
        failures = 0;
      };
      next.onerror = () => {
        droppedSinceLastOpen = true;
        // CONNECTING means the browser is already retrying a dropped connection. CLOSED means it
        // gave up (an HTTP error such as 429 or 502), so retry ourselves.
        if (next.readyState !== EventSource.CLOSED || stopped) return;
        next.close();
        retryLater();
      };
    }

    void connect();
    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, [token, load]);

  // Safety net: refetch when the tab comes back, the network returns, and once a minute while visible.
  useEffect(() => {
    if (!token) return;
    function refetchIfVisible() {
      if (document.visibilityState === 'visible') load(true);
    }
    document.addEventListener('visibilitychange', refetchIfVisible);
    window.addEventListener('online', refetchIfVisible);
    const timer = setInterval(refetchIfVisible, POLL_MS);
    return () => {
      document.removeEventListener('visibilitychange', refetchIfVisible);
      window.removeEventListener('online', refetchIfVisible);
      clearInterval(timer);
    };
  }, [token, load]);

  // Staged updates apply on their own once the seller leaves the field they were typing in, so the
  // "new updates" pill can't sit there looking stuck.
  useEffect(() => {
    function applyIfSettled() {
      // focusout fires before the next element takes focus; look again once it has.
      setTimeout(() => {
        if (pendingSnapshot.current && safeToApplyNow()) applyPending();
      }, 0);
    }
    document.addEventListener('focusout', applyIfSettled);
    return () => document.removeEventListener('focusout', applyIfSettled);
  }, [applyPending]);

  // Lets a mutation's own response patch one order in place instead of a full list refetch.
  const patchOrder = useCallback((order: FeedOrder) => {
    setOrders((current) => current.map((o) => (o._id === order._id ? order : o)));
  }, []);

  return { orders, handoffs, conversations, chatsReplied, conversationTick, loading, refreshing, error, pendingUpdates, applyPending, refresh, reload, patchOrder };
}

export type FeedData = ReturnType<typeof useFeedData>;
