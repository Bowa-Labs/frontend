'use client';

import { useState } from 'react';
import { usePushNotifications } from '@/lib/usePushNotifications';
import { blockedHelp, detectPlatform, isInstalledApp } from '@/lib/pwaInstall';
import { playTestChime, unlockAlertSound } from '@/lib/alertSound';
import { sellerMessage } from '@/lib/errorMessage';
import { Alert } from '@/components/ui/Alert';
import { StepFooter, StepHeading } from './WizardShell';

const PROBLEM: Record<string, string> = {
  unavailable: 'Notifications aren’t switched on for Bowa yet. Until they are, you’ll see new orders when you open Bowa.',
  unsupported: 'This browser can’t show notifications. You’ll see new orders when you open Bowa.',
};

/**
 * Where a seller turns on alerts for the device in their hand: orders and buyers who need them now
 * arrive here, not in their chat app. On iPhone that means adding Bowa to the Home Screen first.
 * Skippable: they can turn alerts on later in Settings → Notifications, and until then they see orders
 * when they open Bowa. They are not asked to link their own chat app; that only comes up if they switch on chat alerts.
 */
export function AlertsStep({ token, onBack, onNext }: { token: string; onBack: () => void; onNext: () => void }) {
  const { state, busy, diagnostic, enable, test } = usePushNotifications(token);
  const [error, setError] = useState<unknown>(null);
  const [tested, setTested] = useState<'idle' | 'arrived' | 'missing'>('idle');

  async function run(action: () => Promise<void>) {
    setError(null);
    unlockAlertSound();
    try {
      await action();
    } catch (err) {
      setError(err);
    }
  }

  const on = state === 'on';
  const problem = state === 'blocked' ? `${blockedHelp(detectPlatform(), isInstalledApp())}${diagnostic ? ` (${diagnostic})` : ''} Until then, you’ll see new orders when you open Bowa.` : PROBLEM[state];

  return (
    <div className="step step--620">
      <StepHeading title="Get alerts on this device">
        When an order is paid or a buyer needs you, Bowa tells you here, even with the app closed. You won’t need to watch your chat app.
      </StepHeading>

      <div className="card stack">
        {error != null && <Alert variant="danger">{sellerMessage(error, 'Something went wrong. Try again.')}</Alert>}

        {state === 'needs-install' && (
          <div className="stack stack--sm">
            <h2>Add Bowa to your Home Screen first</h2>
            <p className="text-secondary">On iPhone, alerts only work once Bowa is installed. Tap the Share button in Safari, choose “Add to Home Screen”, then open Bowa from your Home Screen and sign in again. This step will be waiting.</p>
          </div>
        )}
        {problem && <Alert variant="warning">{problem}</Alert>}

        {(state === 'off' || state === 'on') && (
          <div className="stack stack--sm">
            <h2>{on ? 'Alerts are on for this device' : 'Turn on alerts'}</h2>
            {!on && <p className="text-secondary">Your device will ask for permission. Tap Allow.</p>}
            {!on && (
              <button type="button" className="btn btn--primary btn--lg" disabled={busy} onClick={() => run(enable)}>
                {busy ? 'Turning on…' : 'Turn on alerts'}
              </button>
            )}
            {on && (
              <>
                <p className="text-secondary">Send yourself one now and check it arrives. If it doesn’t, try the Home Screen app or check your device’s battery settings aren’t stopping Bowa.</p>
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      void playTestChime();
                      const { delivered } = await test();
                      setTested(delivered > 0 ? 'arrived' : 'missing');
                    })
                  }
                >
                  {tested === 'idle' ? 'Send a test alert' : 'Send another'}
                </button>
                {tested === 'arrived' && <p className="sent-note">Sent. Did it show up on this device? You’re set.</p>}
                {tested === 'missing' && <Alert variant="warning">It didn’t go through. Try turning alerts off and on again in Settings.</Alert>}
              </>
            )}
          </div>
        )}
        {state === 'loading' && <p className="text-secondary">Checking…</p>}
      </div>

      <StepFooter onBack={onBack}>
        <button type="button" className={`btn btn--lg ${on ? 'btn--primary' : 'btn--secondary'}`} onClick={onNext}>
          {on ? 'Continue' : 'Skip for now'}
        </button>
      </StepFooter>
    </div>
  );
}
