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

export type Device = 'iphone' | 'ipad' | 'android' | 'mac' | 'windows' | 'other';
export type Browser = 'safari' | 'chrome' | 'edge' | 'firefox' | 'samsung' | 'other';
export interface Platform {
  device: Device;
  browser: Browser;
}

/** The device and browser this page is open in, best-effort from the user agent. */
export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as a Mac, with a touch screen.
  const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  let device: Device = 'other';
  if (/iPhone|iPod/.test(ua)) device = 'iphone';
  else if (/iPad/.test(ua) || touchMac) device = 'ipad';
  else if (/Android/.test(ua)) device = 'android';
  else if (/Macintosh|Mac OS X/.test(ua)) device = 'mac';
  else if (/Windows/.test(ua)) device = 'windows';

  let browser: Browser = 'other';
  if (/SamsungBrowser/.test(ua)) browser = 'samsung';
  else if (/EdgiOS|EdgA|Edg\//.test(ua)) browser = 'edge';
  else if (/FxiOS|Firefox/.test(ua)) browser = 'firefox';
  else if (/CriOS|Chrome/.test(ua)) browser = 'chrome';
  else if (/Safari/.test(ua)) browser = 'safari';
  return { device, browser };
}

export function isInstalledApp(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function current(): InstallState {
  if (isInstalledApp()) return 'installed';
  if (deferred) return 'prompt';
  return isIos() ? 'ios' : 'manual';
}

/**
 * What to do when notifications are blocked, for the way Bowa is open. An installed Mac Safari app
 * is its own app with its own permission, separate from Safari's website settings, and macOS also
 * has the last say in System Settings; so allowing it in Safari alone isn't enough.
 */
export function blockedHelp({ device, browser }: Platform, installed: boolean): string {
  if (device === 'mac' && browser === 'safari' && installed) {
    return 'Notifications are blocked for the Bowa app on this Mac. Open System Settings, go to Notifications, choose Bowa, switch on Allow notifications, then quit and reopen Bowa. Allowing them in the Safari browser doesn’t count for the app.';
  }
  if (device === 'mac' && browser === 'safari') {
    return 'Notifications are blocked for Bowa in Safari. In Safari, open Settings, then Websites, then Notifications, and set Bowa to Allow. Then come back here.';
  }
  if (device === 'iphone' || device === 'ipad') {
    return 'Notifications are blocked for Bowa. Open the Settings app, tap Notifications, choose Bowa and switch on Allow Notifications. Then come back here.';
  }
  return 'Notifications are blocked for Bowa on this device. Allow them in your browser’s site settings (the icon next to the address), then come back here.';
}

export function usePwaInstall() {
  // 'manual' until the browser has been asked, so the server render and first client render agree.
  const [state, setState] = useState<InstallState>('manual');
  const [platform, setPlatform] = useState<Platform>({ device: 'other', browser: 'other' });

  useEffect(() => {
    const update = () => {
      setState(current());
      setPlatform(detectPlatform());
    };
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

  return { state, platform, install };
}
