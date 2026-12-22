'use client';

import { useState } from 'react';
import { PayoutSection } from '@/components/onboarding/PayoutSection';
import { Sheet } from '@/components/ui/Sheet';
import { SettingsRow } from './SettingsPanel';

/** Whether buyers can pay yet, and the bank account the money goes to. */
export function PaymentsSection({ token, payoutConfigured, onChanged }: { token: string; payoutConfigured: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="set-card">
        <SettingsRow title="Buyer payments" note="Buyers pay by Mobile Money or card">
          <span className={`badge ${payoutConfigured ? 'badge--done' : 'badge--warning'}`}>{payoutConfigured ? 'Connected' : 'Not set up'}</span>
        </SettingsRow>
        <SettingsRow title="Payout account" note={payoutConfigured ? 'Bank details saved' : 'Add your bank account to get paid'}>
          <button type="button" className={`btn btn--${payoutConfigured ? 'secondary' : 'primary'}`} onClick={() => setOpen(true)}>
            {payoutConfigured ? 'Change' : 'Add'}
          </button>
        </SettingsRow>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Payout account">
        <div className="stack">
          <h2>Payout account</h2>
          {open && <PayoutSection bare token={token} payoutConfigured={payoutConfigured} onChanged={onChanged} />}
          <button type="button" className="btn btn--ghost self-start" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </Sheet>
    </>
  );
}
