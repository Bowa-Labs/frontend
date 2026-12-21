import type { NextConfig } from "next";

// Headers every page gets. There is deliberately no Content-Security-Policy yet: the app has no
// HTML-injection sinks (no dangerouslySetInnerHTML, no third-party scripts), and a CSP that works
// with Next's inline scripts needs per-request nonces. Revisit it if a third-party script is added
// or sessions move to cookies. These are the cheap ones that cost nothing and break nothing.
const securityHeaders = [
  // Stops the browser guessing a file's type from its content (a script served as an image, say).
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // The dashboard is never meant to sit inside another site's frame (clickjacking).
  { key: 'X-Frame-Options', value: 'DENY' },
  // Never send the address to another site. This also covers the emailed links
  // (/verify-email, /reset-password), whose one-time token is in the address until the page strips it.
  { key: 'Referrer-Policy', value: 'no-referrer' },
  // The app uses none of these browser features, so a page (or an injected script) cannot ask for them.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  // Tells browsers to use https for a year once they have seen the site over https. Ignored on http,
  // so it is harmless in local dev. No includeSubDomains: other subdomains are not ours to promise for.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];

const nextConfig: NextConfig = {
  // The "X-Powered-By: Next.js" header tells a visitor which framework to look up exploits for.
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
