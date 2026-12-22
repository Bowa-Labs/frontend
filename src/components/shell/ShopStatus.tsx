import Link from 'next/link';
import type { ChannelSummary, SellerProfile } from '@/lib/types';

/**
 * The top right of every screen: whether Bowa is answering buyers, and which shop this is.
 * "Online" is worked out from the shop being open with a connected chat app; nothing pings Bowa.
 */
export function ShopStatus({ profile, channels }: { profile: SellerProfile | null; channels: ChannelSummary[] }) {
  if (!profile) return null;
  const online = profile.status === 'LIVE' && profile.active && channels.some((c) => c.active);

  return (
    <div className="shop-status">
      <span className="shop-status-online">
        <span className={`shop-status-dot${online ? ' shop-status-dot--on' : ''}`} aria-hidden="true" />
        {online ? 'Bowa is online' : 'Bowa is offline'}
      </span>
      <Link href="/shop" className="shop-chip" aria-label={`${profile.shopName}, shop settings`}>
        <span className="shop-chip-name truncate">{profile.shopName}</span>
        <span className="shop-chip-avatar" aria-hidden="true">
          {profile.shopName.trim().charAt(0).toUpperCase()}
        </span>
      </Link>
    </div>
  );
}
