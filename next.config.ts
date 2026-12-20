import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The emailed links carry a one-time token in the address. Never let it leak to another site in a
  // Referer header (the pages also strip it from the address bar as soon as they have read it).
  async headers() {
    return ['/verify-email', '/reset-password'].map((source) => ({
      source,
      headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
    }));
  },
};

export default nextConfig;
