'use client';

import { useState } from 'react';
import { usePwaInstall } from '@/lib/pwaInstall';
import { Alert } from '@/components/ui/Alert';

/**
 * Put Bowa on this device's Home Screen or desktop: opens like an app, and on iPhone it is the only
 * way notifications work at all. Says what to do for this browser, or that it is already installed.
 * Used in setup and in Settings, so a seller who signs in on another device can install there too.
 */
export function InstallCard() {
  const { state, install } = usePwaInstall();
  const [busy, setBusy] = useState(false);

  if (state === 'installed') return <Alert variant="success">Bowa is installed on this device.</Alert>;

  if (state === 'prompt') {
    return (
      <div className="stack stack--sm">
        <p className="text-secondary">Add Bowa to this device to open it like any other app, straight from your Home Screen or desktop.</p>
        <button
          type="button"
          className="btn btn--primary self-start"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await install();
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Installing…' : 'Install Bowa'}
        </button>
      </div>
    );
  }

  if (state === 'ios') {
    return (
      <ol className="stack steps-list">
        <li>
          <strong>Open this page in Safari</strong>
          <p className="field-hint">Installing only works from Safari on iPhone and iPad.</p>
        </li>
        <li>
          <strong>Tap the Share button</strong>
          <p className="field-hint">The square with an arrow, at the bottom of the screen.</p>
        </li>
        <li>
          <strong>Choose “Add to Home Screen”, then tap Add</strong>
        </li>
        <li>
          <strong>Open Bowa from your Home Screen and sign in</strong>
          <p className="field-hint">The app on your Home Screen keeps its own sign-in.</p>
        </li>
      </ol>
    );
  }

  return (
    <p className="text-secondary">
      Open your browser’s menu and choose “Install app” or “Add to Home screen”. If you don’t see it, this browser can’t install Bowa. Chrome on Android, or Safari on iPhone, will.
    </p>
  );
}
