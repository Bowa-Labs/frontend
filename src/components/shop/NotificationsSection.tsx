'use client';

import { useState } from 'react';
import { alertSoundEnabled, playAlertSound, setAlertSoundEnabled, unlockAlertSound } from '@/lib/alertSound';
import { usePushNotifications } from '@/lib/usePushNotifications';
import { sellerMessage } from '@/lib/errorMessage';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { SettingsRow } from './SettingsPanel';

/**
 * Where alerts reach the seller: a notification on THIS phone or browser (works with Bowa closed),
 * a chime while Bowa is open, and — only if they want it — a message in their own chat app as well.
 * With no device switched on, the chat message is still sent, so nobody goes without alerts.
 */
export function NotificationsSection({ token }: { token: string }) {
  const toast = useToast();
  const { state, busy, enable, disable, test, chatAlerts, setChatAlerts } = usePushNotifications(token);
  const [error, setError] = useState<unknown>(null);
  const [sound, setSound] = useState(alertSoundEnabled);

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
        <SettingsRow title="Sound in Bowa" note="A short chime when an order or a buyer needs you and Bowa is open on this device.">
          <button
            type="button"
            role="switch"
            className="switch switch--lg"
            aria-checked={sound}
            aria-label="Sound in Bowa"
            onClick={() => {
              const next = !sound;
              setSound(next);
              setAlertSoundEnabled(next);
              if (next) {
                unlockAlertSound();
                playAlertSound();
              }
            }}
          />
        </SettingsRow>
        <SettingsRow
          title="Also message my chat app"
          note={
            state === 'on'
              ? 'Send each alert to your WhatsApp or Telegram too. Off, you only hear from Bowa itself.'
              : 'Until this device has notifications on, alerts are sent to your chat app so you never miss one.'
          }
        >
          {chatAlerts != null && (
            <button
              type="button"
              role="switch"
              className="switch switch--lg"
              aria-checked={chatAlerts}
              aria-label="Also message my chat app"
              disabled={busy}
              onClick={() => run(() => setChatAlerts(!chatAlerts))}
            />
          )}
        </SettingsRow>
      </div>
    </>
  );
}
