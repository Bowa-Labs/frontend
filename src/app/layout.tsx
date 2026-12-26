import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { ServiceWorkerRegistration } from '@/components/ServiceWorkerRegistration';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { ConfirmProvider } from '@/components/ui/ConfirmProvider';
import { THEME_INIT_SCRIPT } from '@/lib/theme';

// Self-hosted by next/font (no runtime request to Google). Geist is the UI text face, Geist Mono is
// for links and codes.
const geist = Geist({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});
const geistMono = Geist_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
});
export const metadata: Metadata = {
  title: { default: 'Bowa — your shop', template: '%s · Bowa' },
  description: 'Your products, your orders, and anything Bowa needs you for.',
  applicationName: 'Bowa',
  appleWebApp: { capable: true, title: 'Bowa', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Required for env(safe-area-inset-*) to resolve — every current iPhone
  // has a notch/Dynamic Island and a home indicator the fixed nav must clear.
  viewportFit: 'cover',
  // Follows the device; Settings can force Light or Dark (see lib/theme.ts and tokens.css).
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0e10' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ServiceWorkerRegistration />
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
