'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError, answerHandoff, getConversationMessages, handBackConversation, sendSellerMessage, takeoverConversation } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { orderName } from '@/lib/orderLines';
import { useFeed } from '@/components/shell/FeedProvider';
import { useShop } from '@/components/shell/ShopProvider';
import { ShopStatus } from '@/components/shell/ShopStatus';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { ChatLog } from './ChatLog';
import type { ConversationMode, TranscriptMessage } from '@/lib/types';

interface Chat {
  messages: TranscriptMessage[];
  mode: ConversationMode;
  buyer: { name: string; channel: 'whatsapp' | 'telegram' };
}

const CHANNEL = { whatsapp: 'WhatsApp', telegram: 'Telegram' } as const;
const QUICK_REPLIES = ['Let me check and get back to you.', 'Thank you for your patience.'];

/**
 * One buyer's chat. Bowa answers until you take over; then you write to the buyer yourself, and
 * hand the chat back when you are done. A question Bowa couldn't answer is marked in the chat and
 * can also be answered once without taking over: the box starts with Bowa's suggested reply, and
 * Bowa carries on afterwards. Taking over keeps that suggestion as the first quick reply.
 * The messages are fetched again whenever the live feed reports a chat changed. Keyed by the
 * caller on the conversation, so switching chats resets the draft.
 */
export function Thread({ token, conversationId }: { token: string; conversationId: string }) {
  const { orders, handoffs, conversationTick, refresh } = useFeed();
  const { profile, channels } = useShop();
  const confirm = useConfirm();
  const toast = useToast();
  const [chat, setChat] = useState<Chat | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  // null until the seller types: the box then shows Bowa's suggested reply, if there is one.
  const [typed, setDraft] = useState<string | null>(null);
  // Taking over closes Bowa's question, so its suggested reply is kept here.
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getConversationMessages(token, conversationId)
      .then((res) => {
        if (cancelled) return;
        setChat(res);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, conversationId, conversationTick, reloads]);

  const back = (
    <Link href="/inbox" className="btn btn--ghost btn--icon thread-back" aria-label="Back to all chats">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </Link>
  );

  if (!chat) {
    return (
      <div className="thread">
        <header className="thread-head">
          {back}
          <div className="thread-who" />
          <ShopStatus profile={profile} channels={channels} />
        </header>
        <p className="thread-body text-sm text-muted">{failed ? 'Could not load the conversation.' : 'Loading the conversation…'}</p>
      </div>
    );
  }

  const youHaveIt = chat.mode === 'SELLER_TAKEOVER';
  const handoff = youHaveIt ? null : (handoffs.find((h) => h.conversationId === conversationId) ?? null);
  const order = orders.find((o) => o.conversationId === conversationId && o.number != null) ?? null;
  const quickReplies = suggestion ? [suggestion, ...QUICK_REPLIES] : QUICK_REPLIES;
  const firstName = chat.buyer.name.split(' ')[0] || chat.buyer.name;
  const draft = typed ?? handoff?.suggestedReply ?? '';

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setReloads((n) => n + 1);
      await refresh();
      return true;
    } catch (err) {
      // The server words a failed send for the seller (e.g. WhatsApp's 24-hour rule); the generic
      // "service isn't responding" copy would hide the reason they need.
      setActionError(err instanceof ApiError && err.code === 'UPSTREAM_ERROR' ? err.message : sellerMessage(err, failure));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleTakeover() {
    const ok = await confirm({
      title: 'Take this chat over?',
      body: 'Bowa will stop replying to this buyer, and you can write to them right here. You can hand the chat back whenever you like.',
      confirmLabel: "Yes, I'll handle it",
    });
    if (!ok) return;
    setSuggestion(handoff?.suggestedReply ?? null);
    await run(() => takeoverConversation(token, conversationId), 'Could not take over that chat.');
  }

  async function handleHandBack() {
    const ok = await confirm({ title: 'Hand this chat back?', body: 'Bowa will answer this buyer from now on.', confirmLabel: 'Hand back' });
    if (!ok) return;
    if (await run(() => handBackConversation(token, conversationId), 'Could not hand that chat back.')) {
      toast({ tone: 'success', text: 'Handed back to Bowa.' });
    }
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || busy) return;
    const send = handoff ? () => answerHandoff(token, handoff._id, text) : () => sendSellerMessage(token, conversationId, text);
    if (await run(send, 'Could not send that message.')) setDraft(handoff ? null : '');
  }

  return (
    <div className="thread">
      <header className="thread-head">
        {back}
        <div className="thread-who">
          <h2 className="truncate">{chat.buyer.name}</h2>
          <p className="truncate">
            {CHANNEL[chat.buyer.channel]}
            {order && (
              <>
                {' · '}
                <Link href={`/orders?order=${order._id}`}>{orderName(order)}</Link>
              </>
            )}
          </p>
        </div>
        {youHaveIt ? (
          <button type="button" className="btn btn--secondary" disabled={busy} onClick={handleHandBack}>
            Hand back to Bowa
          </button>
        ) : (
          <button type="button" className="btn btn--primary" disabled={busy} onClick={handleTakeover}>
            Take over
          </button>
        )}
        <ShopStatus profile={profile} channels={channels} />
      </header>

      <div className="thread-body">
        {chat.messages.length === 0 ? (
          <p className="text-sm text-muted">No messages to show yet.</p>
        ) : (
          <ChatLog messages={chat.messages} buyerName={chat.buyer.name} />
        )}
        {handoff && <p className="thread-marker">Bowa couldn&apos;t answer this and passed it to you</p>}
      </div>

      <footer className={`thread-foot${youHaveIt || handoff ? '' : ' thread-foot--note'}`}>
        {actionError && <Alert variant="danger" inline>{actionError}</Alert>}
        {youHaveIt || handoff ? (
          <>
            <p className="thread-hint">
              {youHaveIt ? 'You\u2019re replying. Bowa is paused in this chat.' : 'Send one answer and Bowa carries on. Take over to keep chatting yourself.'}
            </p>
            {youHaveIt && (
              <div className="quick-replies">
                {quickReplies.map((reply) => (
                  <button key={reply} type="button" className="quick-reply" onClick={() => setDraft(reply)}>
                    {reply}
                  </button>
                ))}
              </div>
            )}
            <div className="composer">
              <textarea
                rows={2}
                aria-label={`Reply to ${firstName}`}
                placeholder={`Write a reply to ${firstName}`}
                maxLength={4000}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void handleSend();
                }}
              />
              <button type="button" className="btn btn--primary" disabled={busy || !draft.trim()} onClick={handleSend}>
                Send
              </button>
            </div>
          </>
        ) : (
          <p>Bowa is replying in this chat. Take over to write to the buyer yourself.</p>
        )}
      </footer>
    </div>
  );
}
