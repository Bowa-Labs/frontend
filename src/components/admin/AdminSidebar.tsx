'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { NavIcon } from '@/components/shell/navItems';
import { useAdmin } from './AdminProvider';
import { ADMIN_NAV, isAdminNavActive } from './adminNav';

/** "omar@bowa.africa" is shown as "Omar": the sign-in has no separate display name. */
export function adminName(email: string | null): string {
  const local = (email ?? 'admin').split('@')[0] ?? 'admin';
  return local.charAt(0).toUpperCase() + local.slice(1);
}

/** The desktop left rail. Phones get the tab bar instead (shown/hidden in layout.css). */
export function AdminSidebar() {
  const pathname = usePathname();
  const { overview, email, signOut } = useAdmin();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const name = adminName(email);
  const needs = overview?.queue.total ?? 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="ad-brand">
          <img src="/bowa-mark.png" alt="" width={24} height={24} />
          <strong>Bowa</strong>
        </span>
      </div>

      <nav className="sidebar-nav" aria-label="Main">
        {ADMIN_NAV.map((item) => (
          <Link key={item.key} href={item.href} className="navlink" aria-current={isAdminNavActive(pathname, item.href) ? 'page' : undefined}>
            <NavIcon path={item.icon} />
            <span>{item.label}</span>
            {item.key === 'needs' && needs > 0 && (
              <span className="navlink-badge badge badge--accent" aria-label={`${needs} need you`}>
                {needs}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <div className="ad-account" ref={ref}>
        {open && (
          <div className="ad-menu" role="menu">
            <p className="ad-menu-email">{email ?? 'Signed in'}</p>
            <button type="button" role="menuitem" className="ad-menu-item" onClick={() => setOpen(false)}>
              Account settings
            </button>
            <button type="button" role="menuitem" className="ad-menu-item" onClick={signOut}>
              Sign out
            </button>
          </div>
        )}
        <button type="button" className="ad-account-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="avatar avatar--soft" aria-hidden="true">
            {name.charAt(0)}
          </span>
          <span className="ad-account-text">
            <span className="ad-account-name">{name}</span>
            <span className="text-xs text-muted">Admin</span>
          </span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 15l6-6 6 6" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
