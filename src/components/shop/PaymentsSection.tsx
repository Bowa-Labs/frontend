'use client';

import { BankMark } from '@/components/ui/BrandIcons';
import { useEffect, useState } from 'react';
import { getPayout, listBanks } from '@/lib/apiClient';
import { PayoutSection } from '@/components/onboarding/PayoutSection';
import { Sheet } from '@/components/ui/Sheet';
import { SettingsRow } from './SettingsPanel';

/** Whether buyers can pay yet, and the bank account the money goes to. */
export function PaymentsSection({ token, payoutConfigured, onChanged }: { token: string; payoutConfigured: boolean; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<{ bankName: string; line: string } | null>(null);

  // The saved payout, as one line: the bank, the number (masked) and who it is in the name of.
  useEffect(() => {
    if (!payoutConfigured || open) return;
    let cancelled = false;
    Promise.all([getPayout(token), listBanks(token).catch(() => ({ banks: [] }))])
      .then(([saved, { banks }]) => {
        if (cancelled || !saved.configured) return;
        const bank = banks.find((b) => b.code === saved.bankCode);
        const digits = saved.accountNumber;
        const masked = digits.length > 4 ? `•••• ${digits.slice(-4)}` : digits;
        const holder = saved.accountName ?? saved.businessName;
        setSummary({ bankName: bank?.name ?? 'Bank account', line: [masked, holder].filter(Boolean).join(' · ') });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, payoutConfigured, open]);

  return (
    <>
      <div className="set-card">
        <SettingsRow title="Buyer payments" note="Buyers pay by Mobile Money or card">
          <span className={`badge ${payoutConfigured ? 'badge--done' : 'badge--warning'}`}>{payoutConfigured ? 'Connected' : 'Not set up'}</span>
        </SettingsRow>
      </div>
      <h3 className="set-label">Payout account</h3>
      <div className="set-card">
        <SettingsRow icon={payoutConfigured ? <BankMark name={summary?.bankName ?? 'Bank'} /> : undefined} title={payoutConfigured ? (summary?.bankName ?? 'Bank details saved') : 'No payout account yet'} note={payoutConfigured ? summary?.line : 'Add your bank account to get paid'}>
          <button type="button" className={`btn btn--${payoutConfigured ? 'ghost' : 'primary'}`} onClick={() => setOpen(true)}>
            {payoutConfigured ? 'Change' : 'Add'}
          </button>
        </SettingsRow>
      </div>
      <p className="field-hint">Buyer payments land here. Changing it can take a day to confirm.</p>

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
