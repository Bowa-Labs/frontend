'use client';

import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { buildInbox } from '@/lib/queue';
import { useFeedData, type FeedData } from '@/lib/useFeedData';
import { AlertEffects } from './AlertEffects';
import { useShop } from './ShopProvider';

const FeedContext = createContext<FeedData | null>(null);

export function useFeed(): FeedData {
  const value = useContext(FeedContext);
  if (!value) throw new Error('useFeed must be used inside the signed-in app (the (app) layout).');
  return value;
}

/** Buyers waiting on the seller (questions and taken-over chats), the number on the Inbox tab. Parcels to send belong to Orders. */
export function useInboxCount(): number {
  const { handoffs, conversations } = useFeed();
  return useMemo(() => buildInbox(handoffs, conversations).length, [handoffs, conversations]);
}

/** Paid orders waiting to be sent, the number on the Orders tab. */
export function useToSendCount(): number {
  const { orders } = useFeed();
  return useMemo(() => orders.filter((o) => o.status === 'PAID').length, [orders]);
}

/**
 * One live feed of orders and assistant questions for the whole signed-in app. It lives in the
 * (app) layout, next to ShopProvider, so there is a single stream and a single copy of the data:
 * moving between Inbox and Orders no longer drops the connection and refetches, and an order that
 * arrives while the seller is on any page is already there when they switch.
 *
 * The orders API only serves an open shop (it answers 403 to anyone else, and so does the stream),
 * so nothing is requested until the shop's profile says it is open.
 */
export function FeedProvider({ children }: { children: ReactNode }) {
  const { token, profile } = useShop();
  const feed = useFeedData(profile?.status === 'LIVE' ? token : null);
  return (
    <FeedContext.Provider value={feed}>
      <AlertEffects />
      {children}
    </FeedContext.Provider>
  );
}
