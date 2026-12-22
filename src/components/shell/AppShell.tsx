'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Wordmark } from '@/components/ui/Wordmark';
import { OfflineBanner } from './OfflineBanner';
import { VerifyEmailBanner } from './VerifyEmailBanner';
import { useShop } from './ShopProvider';
import { ShopStatus } from './ShopStatus';
import { Sidebar } from './Sidebar';
import { TabBar } from './TabBar';

/**
 * The signed-in frame: sidebar (desktop) or tab bar (phone), a top bar with the shop's
 * status, and the page. Rendered once by the (app) layout, so it stays put while pages change.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { profile, channels } = useShop();
  const pathname = usePathname();
  // The Inbox fills the screen: the shop's status sits in the chat's header there instead of in
  // the top bar.
  const isInbox = pathname === '/inbox';

  return (
    <div className={`app-shell${isInbox ? ' app-shell--fill' : ''}`}>
      <a href="#main" className="btn btn--secondary visually-hidden">
        Skip to content
      </a>
      <Sidebar />
      <div className="app-main">
        <header className="topbar topbar--seller">
          <span className="topbar-brand">
            <Wordmark size="sm" href="/orders" />
          </span>
          <div className="topbar-actions">
            <ShopStatus profile={profile} channels={channels} />
          </div>
        </header>
        <OfflineBanner />
        <VerifyEmailBanner />
        <main id="main">{children}</main>
      </div>
      <TabBar />
    </div>
  );
}
