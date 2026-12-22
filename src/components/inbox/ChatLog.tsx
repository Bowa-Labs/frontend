'use client';

import { useEffect, useRef } from 'react';
import { clockTime, dayLabel } from '@/lib/time';
import type { TranscriptMessage } from '@/lib/types';

/** "Efua · 9:08", with the day when it wasn't today. */
function byline(who: string, at: string): string {
  const day = dayLabel(at);
  return [who, day === 'Today' ? clockTime(at) : `${day}, ${clockTime(at)}`].join(' · ');
}

/** The messages of one buyer chat, oldest first, newest at the bottom. */
export function ChatLog({ messages, buyerName }: { messages: TranscriptMessage[]; buyerName: string }) {
  const endRef = useRef<HTMLDivElement>(null);
  const names = { buyer: buyerName.split(' ')[0] || buyerName, assistant: 'Bowa', seller: 'You' };

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  return (
    <div className="chat" role="log" aria-label="Conversation with the buyer">
      {messages.map((m, i) => (
        <div key={`${m.at}-${i}`} className={`chat-row chat-row--${m.role}`}>
          <p className="chat-bubble">
            {m.hasMedia && <span className="chat-media">Sent a photo</span>}
            {m.text}
          </p>
          <span className="chat-byline">
            {m.role === 'assistant' && (
              // eslint-disable-next-line @next/next/no-img-element -- a small static mark
              <img src="/bowa-mark.png" alt="" width={14} height={14} />
            )}
            {byline(names[m.role], m.at)}
          </span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
