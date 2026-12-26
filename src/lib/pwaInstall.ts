'use client';

import { useEffect, useState } from 'react';

// Installing Bowa as an app: what this browser can do about it, and the one-tap prompt when it has one.
//
//  - 'installed'  already running as the installed app
//  - 'prompt'     Chrome/Edge/Android: one tap installs it (the browser's own prompt)
//  - 'ios'        iPhone/iPad: no prompt exists, the seller has to use Safari's Share > Add to Home Screen
//  - 'manual'     any other browser: install lives in its menu
export type InstallState = 'installed' | 'prompt' | 'ios' | 'manual';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Start listening as early as possible: the browser offers the prompt once, soon after the page loads, usually before the install step is on screen. */
export function captureInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isInstalledApp(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function current(): InstallState {
  if (isInstalledApp()) return 'installed';
  if (deferred) return 'prompt';
  return isIos() ? 'ios' : 'manual';
}

export function usePwaInstall() {
  // 'manual' until the browser has been asked, so the server render and first client render agree.
  const [state, setState] = useState<InstallState>('manual');

  useEffect(() => {
    const update = () => setState(current());
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  async function install(): Promise<void> {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    notify();
  }

  return { state, install };
}
