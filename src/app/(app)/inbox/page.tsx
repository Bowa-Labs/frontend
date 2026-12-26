'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { sellerMessage } from '@/lib/errorMessage';
import { buildInbox } from '@/lib/queue';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useShop } from '@/components/shell/ShopProvider';
import { useFeed } from '@/components/shell/FeedProvider';
import { ShopStatus } from '@/components/shell/ShopStatus';
import { InboxList } from '@/components/inbox/InboxList';
import { Thread } from '@/components/inbox/Thread';
import { PullToRefresh } from '@/components/ui/PullToRefresh';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Alert } from '@/components/ui/Alert';

function InboxContent() {
  const router = useRouter();
  const param = useSearchParams().get('conversation');
  const isWide = useMediaQuery('(min-width: 900px)');
  const { token, profile, channels } = useShop();
  const { handoffs, conversations, loading, error, pendingUpdates, applyPending, refresh, reload } = useFeed();

  // Chats only exist for a shop that is open (see the Orders page).
  const shopNotOpen = profile != null && profile.status !== 'LIVE';
  useEffect(() => {
    if (shopNotOpen) router.replace('/welcome');
  }, [shopNotOpen, router]);

  const items = buildInbox(handoffs, conversations);

  // Wide screens show a chat beside the list. The first one is picked once and kept, so a new
  // question arriving (or this one being answered) doesn't swap the chat under the seller.
  const [first, setFirst] = useState<string | null>(null);
  if (isWide && !param && !first && items[0]) setFirst(items[0].conversationId);
  // A phone shows the list until the seller opens a chat.
  const selected = param ?? (isWide ? first : null);

  const ready = profile?.status === 'LIVE' && !(loading && handoffs.length === 0 && conversations.length === 0);

  return (
    <div className="inbox">
      {!selected && <PullToRefresh onRefresh={reload} />}
      {(isWide || !selected) && (
        <section className="inbox-list" aria-label="Chats">
          <header className="inbox-head">
            <h1>Inbox</h1>
            <p>Questions Bowa couldn&apos;t answer</p>
          </header>
          {error != null && (
            <Alert variant="danger" action={<button className="btn btn--secondary btn--sm" onClick={() => refresh()}>Try again</button>}>
              {sellerMessage(error, 'Could not load your chats.')}
            </Alert>
          )}
          {pendingUpdates > 0 && (
            <button type="button" className="btn btn--secondary btn--block" onClick={applyPending}>
              {pendingUpdates} new update{pendingUpdates === 1 ? '' : 's'} — Show
            </button>
          )}
          {ready ? <InboxList items={items} selectedId={selected} /> : <PageSkeleton />}
        </section>
      )}
      {selected && token && ready ? (
        <section className="inbox-chat" aria-label="Chat">
          <Thread key={selected} token={token} conversationId={selected} />
        </section>
      ) : (
        isWide && (
          <section className="inbox-chat" aria-label="Chat">
            <div className="thread">
              <header className="thread-head">
                <div className="thread-who" />
                <ShopStatus profile={profile} channels={channels} />
              </header>
              <p className="inbox-empty">{ready ? 'Nothing is waiting for you.' : ''}</p>
            </div>
          </section>
        )
      )}
    </div>
  );
}

export default function InboxPage() {
  // useSearchParams needs a Suspense boundary so the page can still be prerendered.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InboxContent />
    </Suspense>
  );
}
