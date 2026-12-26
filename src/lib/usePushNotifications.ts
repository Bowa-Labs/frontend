'use client';

import { useCallback, useEffect, useState } from 'react';
import { getPushStatus, setChatAlerts as saveChatAlerts, removePushSubscription, savePushSubscription, sendTestPush } from '@/lib/apiClient';

/**
 * Where this browser stands on notifications, in the order a seller experiences it:
 *  - 'loading'      still checking
 *  - 'unavailable'  the server has no push keys (alerts arrive as chat messages only)
 *  - 'unsupported'  this browser cannot do web push at all
 *  - 'needs-install' iPhone/iPad in Safari: push only works once Shoply is added to the Home Screen
 *  - 'blocked'      the seller said no to the browser's permission prompt
 *  - 'off'          can be turned on
 *  - 'on'           this device is subscribed
 */
export type PushState = 'loading' | 'unavailable' | 'unsupported' | 'needs-install' | 'blocked' | 'off' | 'on';

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isInstalled(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** The key arrives URL-safe base64; the browser wants raw bytes. */
function keyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function usePushNotifications(token: string) {
  const [state, setState] = useState<PushState>('loading');
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The permission as the page and the push manager each report it; shown when notifications are blocked.
  const [diagnostic, setDiagnostic] = useState('');
  // Whether alerts also go to the seller's chat app; null until the server has said.
  const [chatAlerts, setChatAlertsState] = useState<boolean | null>(null);

  const check = useCallback(async () => {
    const status = await getPushStatus(token);
    setChatAlertsState(status.chatAlerts);
    if (!status.enabled || !status.publicKey) return setState('unavailable');
    setPublicKey(status.publicKey);

    const capable = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (!capable) return setState(isIos() && !isInstalled() ? 'needs-install' : 'unsupported');
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) return setState('on');

    // Two places can say "no": the page's Notification.permission and the push manager's own
    // permission. In an installed Safari app on a Mac they can disagree (the page still says
    // 'denied' while push is allowed), so only call it blocked when push itself says denied.
    const pushPermission = await registration.pushManager.permissionState({ userVisibleOnly: true }).catch(() => null);
    setDiagnostic(`page: ${Notification.permission}, push: ${pushPermission ?? 'unknown'}`);
    if (pushPermission === 'denied' || (pushPermission == null && Notification.permission === 'denied')) return setState('blocked');
    setState('off');
  }, [token]);

  useEffect(() => {
    // Checks on mount. The state is only set after the server and the browser have answered, never
    // synchronously — wrapped in a function, as useFeedData's own initial load is, because the
    // lint rule cannot see that. A failed check just leaves the section saying it is unavailable.
    function start() {
      check().catch(() => setState('unavailable'));
    }
    start();
  }, [check]);

  // Someone who was sent to system or browser settings to allow notifications comes back to this
  // page: look again, so "blocked" clears without a reload.
  useEffect(() => {
    function recheck() {
      if (document.visibilityState === 'visible') check().catch(() => {});
    }
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    return () => {
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('focus', recheck);
    };
  }, [check]);

  const enable = useCallback(async () => {
    if (!publicKey) return;
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      // Ask first, but don't give up on the page's answer alone: if it says 'denied' while push
      // permission is not denied, go on and subscribe, which is what actually decides.
      const asked = await Notification.requestPermission().catch(() => Notification.permission);
      const pushPermission = await registration.pushManager.permissionState({ userVisibleOnly: true }).catch(() => null);
      if (asked !== 'granted' && pushPermission !== 'granted' && pushPermission !== 'prompt') {
        setDiagnostic(`page: ${asked}, push: ${pushPermission ?? 'unknown'}`);
        return setState(asked === 'denied' || pushPermission === 'denied' ? 'blocked' : 'off');
      }
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        try {
          subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) });
        } catch (err) {
          if (err instanceof DOMException && err.name === 'NotAllowedError') {
            setDiagnostic(`page: ${asked}, push: ${pushPermission ?? 'unknown'}, subscribe: not allowed`);
            return setState('blocked');
          }
          throw err;
        }
      }
      await savePushSubscription(token, subscription.toJSON());
      setState('on');
    } finally {
      setBusy(false);
    }
  }, [publicKey, token]);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await removePushSubscription(token, subscription.endpoint);
        await subscription.unsubscribe();
      }
      setState('off');
    } finally {
      setBusy(false);
    }
  }, [token]);

  const test = useCallback(() => sendTestPush(token), [token]);

  const setChatAlerts = useCallback(
    async (on: boolean) => {
      setBusy(true);
      try {
        setChatAlertsState((await saveChatAlerts(token, on)).chatAlerts);
      } finally {
        setBusy(false);
      }
    },
    [token],
  );

  return { state, busy, diagnostic, enable, disable, test, chatAlerts, setChatAlerts };
}
