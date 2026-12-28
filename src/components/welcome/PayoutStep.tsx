'use client';

import { PayoutSection } from '@/components/onboarding/PayoutSection';
import { StepFooter, StepHeading } from './WizardShell';

/** Payment details: the bank account buyer payments settle to. Required before the shop can open. */
export function PayoutStep({ token, payoutDone, refresh, onBack, onNext }: { token: string; payoutDone: boolean; refresh: () => Promise<void>; onBack: () => void; onNext: () => void }) {
  return (
    <div className="step step--card step--560">
      <StepHeading title="Add your payment details">Buyer payments are sent to this bank account. Your shop can&apos;t open until it&apos;s set.</StepHeading>
      <PayoutSection bare token={token} payoutConfigured={payoutDone} onChanged={() => void refresh()} hideSubmit formId="payout-form" onSaved={onNext} />
      <StepFooter onBack={onBack}>
        <button type="submit" form="payout-form" className="btn btn--primary btn--lg">
          Continue
        </button>
      </StepFooter>
    </div>
  );
}
