// The three places the team goes, shared by the sidebar and the phone tab bar.

export const ADMIN_NAV = [
  { key: 'needs', href: '/admin', label: 'Needs you', icon: 'M4 13l2.5-7h11L20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6zM4 13h4.500l1 2h5l1-2H20' },
  { key: 'shops', href: '/admin/shops', label: 'Shops', icon: 'M4 9l1.5-5h13L20 9a2.5 2.5 0 0 1-4 2 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4-2zM5 12v8h14v-8' },
  { key: 'money', href: '/admin/money', label: 'Money', icon: 'M5 20V10M12 20V4M19 20v-7' },
] as const;

/** "/admin" is only Needs you itself; every other item owns the paths beneath it. */
export function isAdminNavActive(pathname: string | null, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
}
