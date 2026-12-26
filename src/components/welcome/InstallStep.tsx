'use client';

import { usePwaInstall } from '@/lib/pwaInstall';
import { InstallCard } from '@/components/InstallCard';
import { StepFooter, StepHeading } from './WizardShell';

/**
 * Install Bowa as an app on this device. Comes before alerts because on iPhone notifications only
 * work from the installed app. Skippable; Settings has the same card for installing on another device.
 */
export function InstallStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const { state } = usePwaInstall();
  const done = state === 'installed';

  return (
    <div className="step step--620">
      <StepHeading title="Install Bowa on this device">
        Open your shop in one tap, like any other app, and get order alerts even when it’s closed.
      </StepHeading>

      <div className="card stack">
        <InstallCard />
      </div>

      <StepFooter onBack={onBack}>
        <button type="button" className={`btn btn--lg ${done ? 'btn--primary' : 'btn--secondary'}`} onClick={onNext}>
          {done ? 'Continue' : 'Skip for now'}
        </button>
      </StepFooter>
    </div>
  );
}
