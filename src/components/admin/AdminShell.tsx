'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { NavIcon } from '@/components/shell/navItems';
import { OfflineBanner } from '@/components/shell/OfflineBanner';
import { useAdmin } from './AdminProvider';
import { AdminSidebar } from './AdminSidebar';
import { ADMIN_NAV, isAdminNavActive } from './adminNav';

/** The team's signed-in frame: the sidebar console on desktop, a tab bar on a phone, and the page. */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { overview, signOut } = useAdmin();

  return (
    <div className="app-shell">
      <a href="#main" className="btn btn--secondary visually-hidden">
        Skip to content
      </a>
      <AdminSidebar />
      <div className="app-main">
        <OfflineBanner />
        <main id="main">{children}</main>
      </div>
      <nav className="tabbar" aria-label="Main">
        {ADMIN_NAV.map((item) => (
          <Link key={item.key} href={item.href} className="tabbar-item" aria-current={isAdminNavActive(pathname, item.href) ? 'page' : undefined}>
            <NavIcon path={item.icon} />
            <span>{item.label}</span>
            {item.key === 'needs' && overview && overview.queue.total > 0 && (
              <span className="tabbar-badge" aria-label={`${overview.queue.total} need you`}>
                {overview.queue.total}
              </span>
            )}
          </Link>
        ))}
        <button type="button" className="tabbar-item" onClick={signOut}>
          <span>Sign out</span>
        </button>
      </nav>
    </div>
  );
}
