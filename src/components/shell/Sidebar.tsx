'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wordmark } from '@/components/ui/Wordmark';
import { useInboxCount, useToSendCount } from './FeedProvider';
import { NAV, NavIcon, isNavActive } from './navItems';

/** The desktop left rail. Phones get the TabBar instead (shown/hidden in layout.css). */
export function Sidebar() {
  const pathname = usePathname();
  const waiting = useInboxCount();
  const toSend = useToSendCount();

  return (
    <aside className="sidebar sidebar--seller">
      <div className="sidebar-brand">
        <Wordmark size="sm" href="/orders" />
      </div>

      <nav className="sidebar-nav" aria-label="Main">
        {NAV.map((item) => (
          <Link key={item.key} href={item.href} className="navlink" aria-current={isNavActive(pathname, item.href) ? 'page' : undefined}>
            <NavIcon path={item.icon} />
            <span>{item.label}</span>
            {item.key === 'orders' && toSend > 0 && (
              <span className="navlink-badge" aria-label={`${toSend} to send`}>
                {toSend}
              </span>
            )}
            {item.key === 'inbox' && waiting > 0 && (
              <span className="navlink-badge" aria-label={`${waiting} waiting on you`}>
                {waiting}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
