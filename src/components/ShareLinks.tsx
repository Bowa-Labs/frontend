'use client';

import { CHANNEL_KIND } from '@/lib/labels';
import { useToast } from '@/components/ui/ToastProvider';
import { ChannelIcon } from '@/components/ui/BrandIcons';
import { CopyButton } from '@/components/ui/CopyButton';
import type { ChannelSummary } from '@/lib/types';

/**
 * The links buyers use to message the shop, with Copy and Share for each. Shown in the setup wizard
 * and on Home, so it lives in one place. Share opens the phone's native share sheet and falls back
 * to copying the link on anything without one.
 */
export function ShareLinks({ shopName, channels }: { shopName: string; channels: ChannelSummary[] }) {
  const toast = useToast();
  const links = channels.filter((c) => c.buyerLink != null);

  async function handleShare(link: string) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shopName, text: `Message ${shopName} to order:`, url: link });
      } catch {
        // The seller closing the share sheet isn't an error.
      }
      return;
    }
    await navigator.clipboard.writeText(link).catch(() => undefined);
    toast({ tone: 'success', text: 'Link copied.' });
  }

  if (links.length === 0) {
    return <p className="text-muted">Your link will show up here once a chat app is connected.</p>;
  }

  return (
    <div className="link-list">
      {links.map((channel) => (
        <div key={channel.routingId} className="link-item">
          <span className="link-label">Your {CHANNEL_KIND[channel.kind]} link</span>
          <div className="link-row">
            <div className="link-bar">
              <ChannelIcon kind={channel.kind} size={24} />
              <span className="link-text">{channel.buyerLink!.replace(/^https?:\/\//, '')}</span>
              <CopyButton value={channel.buyerLink!} label="Copy" copiedLabel="Copied" icon className="link-copy" />
            </div>
            <button type="button" className="link-share" aria-label={`Share your ${CHANNEL_KIND[channel.kind]} link`} onClick={() => handleShare(channel.buyerLink!)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12M7 8l5-5 5 5" />
                <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
              </svg>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
