// The four places a seller goes, shared by the desktop sidebar and the phone tab bar.

export type NavKey = 'orders' | 'products' | 'inbox' | 'settings';

// Products and Inbox still point at the Catalog and Home pages until those are rebuilt.
export const NAV: Array<{ key: NavKey; href: '/orders' | '/catalog' | '/inbox' | '/shop'; label: string; icon: string }> = [
  { key: 'orders', href: '/orders', label: 'Orders', icon: 'M6 3h12l2 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7zM4 7h16M9 11h6' },
  { key: 'products', href: '/catalog', label: 'Products', icon: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01' },
  { key: 'inbox', href: '/inbox', label: 'Inbox', icon: 'M3 13h5l1.5 3h5L16 13h5M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z' },
  { key: 'settings', href: '/shop', label: 'Settings', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0' },
];

export function isNavActive(pathname: string | null, href: string): boolean {
  return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
}

export function NavIcon({ path }: { path: string }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
