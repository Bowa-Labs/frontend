'use client';

import { useState } from 'react';
import { alertSoundEnabled, playAlertSound, playTestChime, setAlertSoundEnabled, unlockAlertSound } from '@/lib/alertSound';
import { usePushNotifications } from '@/lib/usePushNotifications';
import { sellerMessage } from '@/lib/errorMessage';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { blockedHelp, detectPlatform, isInstalledApp } from '@/lib/pwaInstall';
import { OwnerTapPrompt } from '@/components/channels/ChannelCards';
import type { ChannelSummary } from '@/lib/types';
import { SettingsRow } from './SettingsPanel';

/**
 * Where alerts reach the seller: a notification on THIS device (works with Bowa closed),
 * a chime while Bowa is open, and — only if they want it — a message in their own chat app as well.
 * Chat alerts are off by default; turning them on asks the seller to link their chat with one tap.
 */
export function NotificationsSection({ token, channels, refresh }: { token: string; channels: ChannelSummary[]; refresh: () => Promise<void> }) {
  const toast = useToast();
  const { state, busy, diagnostic, enable, disable, test, chatAlerts, setChatAlerts } = usePushNotifications(token);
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
      void playTestChime();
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
    unavailable: 'Notifications aren’t switched on for Bowa yet. Until then, you’ll see new orders when you open Bowa.',
    unsupported: 'This browser can’t show notifications. Until then, you’ll see new orders when you open Bowa.',
    'needs-install': 'On iPhone, add Bowa to your Home Screen first: tap Share, then “Add to Home Screen”, and open Bowa from there.',
    blocked: state === 'blocked' ? `${blockedHelp(detectPlatform(), isInstalledApp())}${diagnostic ? ` (${diagnostic})` : ''}` : '',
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
              ? 'Send each alert to your WhatsApp or Telegram too. Off, you only hear from Bowa itself. Turning it on asks you to link your chat with one tap.'
              : 'Until this device has notifications on, you’ll only see new orders when you open Bowa.'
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
        {/* Chat alerts can only reach a chat the seller has linked, which takes one tap on their side. */}
        {chatAlerts && channels.filter((c) => c.active && c.sellerContactId == null).map((channel) => (
          <div key={channel.routingId} className="set-body">
            <OwnerTapPrompt token={token} channel={channel} refresh={refresh} />
          </div>
        ))}
        {chatAlerts && channels.length === 0 && (
          <div className="set-body">
            <Alert variant="info">Connect Telegram or WhatsApp in Chat apps first, then come back to finish linking it.</Alert>
          </div>
        )}
      </div>
    </>
  );
}
