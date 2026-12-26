'use client';

import { useEffect } from 'react';
import { captureInstallPrompt } from '@/lib/pwaInstall';

export function ServiceWorkerRegistration() {
  useEffect(() => {
    captureInstallPrompt();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  return null;
}
