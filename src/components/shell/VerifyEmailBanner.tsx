'use client';

import { useState } from 'react';
import { resendVerification } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { Alert } from '@/components/ui/Alert';
import { useShop } from './ShopProvider';

/**
 * A reminder, never a gate: while the seller's email is unconfirmed (an older account, or an address
 * they just changed) nothing in the app is blocked. They can wave it away for now; it comes back the
 * next time the app opens, until the address is confirmed.
 */
export function VerifyEmailBanner() {
  const { token, profile, refresh } = useShop();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (!profile || !profile.email || profile.emailVerified || dismissed) return null;

  async function resend() {
    setBusy(true);
    setNote(null);
    try {
      const { alreadyVerified } = await resendVerification(token);
      if (alreadyVerified) await refresh();
      else setNote('Sent. Check your inbox (and spam).');
    } catch (err) {
      setNote(sellerMessage(err, 'Could not send it. Try again in a minute.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Alert
      variant="info"
      flat
      onDismiss={() => setDismissed(true)}
      action={
        <button type="button" className="btn btn--link btn--sm" onClick={resend} disabled={busy}>
          {busy ? 'Sending…' : 'Resend the email'}
        </button>
      }
    >
      {note ?? `Confirm your email. We sent a link to ${profile.email}.`}
    </Alert>
  );
}
