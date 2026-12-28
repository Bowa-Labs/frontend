'use client';

import { PayoutSection } from '@/components/onboarding/PayoutSection';
import { StepFooter, StepHeading } from './WizardShell';

/** Payment details: the bank account buyer payments settle to. Required before the shop can open. */
export function PayoutStep({ token, payoutDone, refresh, onBack, onNext }: { token: string; payoutDone: boolean; refresh: () => Promise<void>; onBack: () => void; onNext: () => void }) {
  return (
    <div className="step step--card step--560">
      <StepHeading title="Add your payment details">Buyer payments are sent to this bank account. Your shop can&apos;t open until it&apos;s set.</StepHeading>
      <PayoutSection bare token={token} payoutConfigured={payoutDone} onChanged={() => void refresh()} submitLabel={payoutDone ? undefined : 'Save and continue'} onSaved={payoutDone ? undefined : onNext} />
      <StepFooter onBack={onBack}>
        {payoutDone && (
          <button type="button" className="btn btn--primary btn--lg" onClick={onNext}>
            Continue
          </button>
        )}
      </StepFooter>
    </div>
  );
}
