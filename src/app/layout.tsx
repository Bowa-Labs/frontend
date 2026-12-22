import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { ServiceWorkerRegistration } from '@/components/ServiceWorkerRegistration';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { ConfirmProvider } from '@/components/ui/ConfirmProvider';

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
  // Light mode only for now — see tokens.css. Revisit once a real theme toggle exists.
  colorScheme: 'light',
  themeColor: '#fafafa',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body>
        <ServiceWorkerRegistration />
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
