import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Bowa — your shop',
    short_name: 'Bowa',
    description: 'Your products, your orders, and anything Bowa needs you for.',
    // Straight to Orders, skipping the '/' redirect hop.
    start_url: '/orders',
    scope: '/',
    display: 'standalone',
    lang: 'en-GH',
    dir: 'ltr',
    categories: ['business', 'shopping'],
    background_color: '#fafafa',
    theme_color: '#2457f5',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
    shortcuts: [
      { name: 'Orders', short_name: 'Orders', url: '/orders' },
      { name: 'Inbox', short_name: 'Inbox', url: '/inbox' },
      { name: 'Products', short_name: 'Products', url: '/catalog' },
    ],
  };
}
