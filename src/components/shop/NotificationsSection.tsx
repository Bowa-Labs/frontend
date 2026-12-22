'use client';

import { useState } from 'react';
import { usePushNotifications } from '@/lib/usePushNotifications';
import { sellerMessage } from '@/lib/errorMessage';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { SettingsRow } from './SettingsPanel';

/**
 * Switches order and buyer-waiting alerts on for THIS phone or browser. The chat message to your
 * WhatsApp/Telegram still arrives as well; this is the one that reaches you with the app closed,
 * and without WhatsApp's 24-hour window.
 */
export function NotificationsSection({ token }: { token: string }) {
  const toast = useToast();
  const { state, busy, enable, disable, test } = usePushNotifications(token);
  const [error, setError] = useState<unknown>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err);
    }
  }

  async function handleTest() {
    await run(async () => {
      const { delivered } = await test();
      toast(
        delivered > 0
          ? { tone: 'success', text: 'Sent — check this device.' }
          : { text: "It didn't arrive. Try turning notifications off and on again." },
      );
    });
  }

  const note = {
    loading: 'Checking…',
    unavailable: 'Notifications aren’t switched on for Bowa yet. Alerts still arrive in your chat app.',
    unsupported: 'This browser can’t show notifications. Alerts still arrive in your chat app.',
    'needs-install': 'On iPhone, add Bowa to your Home Screen first: tap Share, then “Add to Home Screen”, and open Bowa from there.',
    blocked: 'Notifications are blocked for Bowa on this device. Allow them in your browser’s site settings, then come back here.',
    off: 'When an order is paid or a buyer needs you, even with Bowa closed',
    on: 'When an order is paid or a buyer needs you, even with Bowa closed',
  }[state];

  return (
    <>
      {error != null && <Alert variant="danger">{sellerMessage(error, 'Something went wrong.')}</Alert>}
      <div className="set-card">
        <SettingsRow title="Alerts on this device" note={note}>
          {state === 'on' && (
            <button type="button" className="btn btn--secondary" disabled={busy} onClick={handleTest}>
              Send a test
            </button>
          )}
          {(state === 'on' || state === 'off') && (
            <button
              type="button"
              role="switch"
              className="switch switch--lg"
              aria-checked={state === 'on'}
              aria-label="Alerts on this device"
              disabled={busy}
              onClick={() => run(state === 'on' ? disable : enable)}
            />
          )}
        </SettingsRow>
      </div>
    </>
  );
}
