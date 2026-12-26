'use client';

import { useState } from 'react';
import { usePwaInstall, type Platform } from '@/lib/pwaInstall';
import { Alert } from '@/components/ui/Alert';

/**
 * Put Bowa on this device's Home Screen or desktop: opens like an app, and on iPhone it is the only
 * way notifications work at all. Says what to do for this browser, or that it is already installed.
 * Used in setup and in Settings, so a seller who signs in on another device can install there too.
 */
export function InstallCard() {
  const { state, platform, install } = usePwaInstall();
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

  return <ManualSteps platform={platform} />;
}

type Step = { title: string; hint?: string };

/** The steps for this device and browser. Each browser hides "install" somewhere different. */
function stepsFor({ device, browser }: Platform): { intro?: string; steps: Step[] } {
  const safariIphone: Step[] = [
    { title: 'Tap the reader button', hint: 'The small icon at the left of the address bar (it looks like a page with lines).' },
    { title: 'Tap Share' },
    { title: 'Tap View More' },
    { title: 'Tap Add to Home Screen, then Add' },
  ];

  if (device === 'iphone' || device === 'ipad') {
    if (browser !== 'safari') {
      return {
        intro: `Installing works from Safari on ${device === 'ipad' ? 'iPad' : 'iPhone'}. Open this page in Safari first (copy the address, or tap the browser’s share button and pick Open in Safari), then:`,
        steps: device === 'ipad' ? [{ title: 'Tap Share' }, { title: 'Tap Add to Home Screen, then Add' }] : safariIphone,
      };
    }
    return { steps: device === 'ipad' ? [{ title: 'Tap the Share button', hint: 'At the top of the screen.' }, { title: 'Tap Add to Home Screen, then Add' }] : safariIphone };
  }
  if (device === 'mac' && browser === 'safari') {
    return { steps: [{ title: 'Click Share', hint: 'The square with an arrow in the Safari toolbar.' }, { title: 'Click Add to Dock, then Add' }] };
  }
  if (browser === 'chrome' && (device === 'mac' || device === 'windows' || device === 'other')) {
    return {
      steps: [
        { title: 'Click the three dots', hint: 'In the top right corner of Chrome.' },
        { title: 'Click Cast, save, and share' },
        { title: 'Click Install Bowa, then Install' },
      ],
    };
  }
  if (browser === 'edge' && device !== 'android') {
    return { steps: [{ title: 'Click the three dots', hint: 'In the top right corner of Edge.' }, { title: 'Click Apps' }, { title: 'Click Install this site as an app, then Install' }] };
  }
  if (device === 'android') {
    if (browser === 'samsung') return { steps: [{ title: 'Tap the menu', hint: 'The three lines at the bottom right.' }, { title: 'Tap Add page to, then Home screen' }] };
    if (browser === 'firefox') return { steps: [{ title: 'Tap the three dots' }, { title: 'Tap Install' }] };
    return { steps: [{ title: 'Tap the three dots', hint: 'In the top right corner.' }, { title: 'Tap Install app (or Add to Home screen)' }, { title: 'Tap Install' }] };
  }
  return { intro: 'This browser can’t install Bowa. Open this page in Chrome or Safari, or Edge on Windows, then follow the steps there.', steps: [] };
}

function ManualSteps({ platform }: { platform: Platform }) {
  const { intro, steps } = stepsFor(platform);
  return (
    <div className="stack stack--sm">
      {intro && <p className="text-secondary">{intro}</p>}
      {steps.length > 0 && (
        <ol className="stack steps-list">
          {steps.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              {step.hint && <p className="field-hint">{step.hint}</p>}
            </li>
          ))}
        </ol>
      )}
      {steps.length > 0 && <p className="field-hint">Then open Bowa from where it was added and sign in. The installed app keeps its own sign-in.</p>}
    </div>
  );
}
