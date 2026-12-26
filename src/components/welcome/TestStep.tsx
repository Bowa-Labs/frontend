'use client';

import { ShareLinks } from '@/components/ShareLinks';
import { StepFooter, StepHeading } from './WizardShell';
import type { ChannelSummary } from '@/lib/types';

export function TestStep({ shopName, channels, onBack, onNext }: { token: string; shopName: string; channels: ChannelSummary[]; onBack: () => void; onNext: () => void }) {
  return (
    <div className="step step--620">
      <StepHeading title="Share your shop">Get the link buyers use to message your shop.</StepHeading>

      <div className="card stack">
        <h2>Your shop link</h2>
        <p className="text-secondary">Share this anywhere your buyers are: your Instagram bio, WhatsApp status, or a direct message.</p>
        <ShareLinks shopName={shopName} channels={channels} />
      </div>

      <StepFooter onBack={onBack}>
        <button type="button" className="btn btn--primary btn--lg" onClick={onNext}>
          Continue
        </button>
      </StepFooter>
    </div>
  );
}
