import type { FeedConversation, FeedHandoff } from './types';

/**
 * The inbox list: the buyers who need the seller themselves. Two kinds, and each leaves the list
 * once it has been dealt with:
 * - a question Bowa couldn't answer (a buyer is waiting);
 * - a chat you have taken over (you are the one answering that buyer).
 *
 * Parcels to send are not here — they live in Orders.
 */
export interface InboxItem {
  kind: 'question' | 'chat';
  conversationId: string;
  name: string;
  preview: string;
  at: string;
  /** The buyer is waiting for you to write. */
  waiting: boolean;
}

function time(iso: string): number {
  return new Date(iso).getTime();
}

export function buildInbox(handoffs: FeedHandoff[], conversations: FeedConversation[]): InboxItem[] {
  const questions: InboxItem[] = [...handoffs]
    .sort((a, b) => time(b.askedAt) - time(a.askedAt))
    .map((h) => ({ kind: 'question', conversationId: h.conversationId, name: h.buyerName, preview: h.buyerQuestion, at: h.askedAt, waiting: true }));

  // A buyer who wrote after you last did is waiting on you, so those chats come first.
  const chats: InboxItem[] = [...conversations]
    .sort((a, b) => Number(b.waitingOnSeller) - Number(a.waitingOnSeller) || time(chatAt(b)) - time(chatAt(a)))
    .map((c) => ({
      kind: 'chat',
      conversationId: c._id,
      name: c.buyerName,
      preview: c.lastBuyerMessage?.text || 'Waiting for the buyer',
      at: chatAt(c),
      waiting: c.waitingOnSeller,
    }));

  // One list: every buyer still waiting on you, then the chats where you have the last word.
  return [...questions, ...chats].sort((a, b) => Number(b.waiting) - Number(a.waiting));
}

function chatAt(conversation: FeedConversation): string {
  return conversation.lastBuyerMessage?.at ?? conversation.takeoverStartedAt ?? new Date(0).toISOString();
}
