'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signupSeller } from '@/lib/apiClient';
import { authMessage } from '@/lib/errorMessage';
import { useSessionToken } from '@/lib/useSessionToken';
import { PasswordField } from '@/components/auth/PasswordField';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Alert } from '@/components/ui/Alert';

const MIN_PASSWORD_LENGTH = 8; // mirrors backend/src/lib/password.ts

export default function SignupPage() {
  const router = useRouter();
  const { token, hydrated } = useSessionToken();
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the confirmation email is on its way. There is no session yet: the link in the email
  // opens the shop (see /verify-email).
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && token) router.replace('/orders');
  }, [hydrated, token, router]);

  const canSubmit = shopName.trim() !== '' && email.trim() !== '' && password.length >= MIN_PASSWORD_LENGTH;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await signupSeller({ email: email.trim(), password, shopName: shopName.trim() });
      setSentTo(email.trim());
    } catch (err) {
      setError(authMessage(err, 'Could not create your shop.'));
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <AuthLayout variant="signup" title="Check your inbox" subtitle="One more step to open your shop.">
        <div className="stack">
          <p>
            We sent a link to <strong>{sentTo}</strong>. Open it to confirm your email and start setting up your shop.
          </p>
          <p className="text-secondary">It can take a minute to arrive. Check your spam folder too. The link works for 24 hours.</p>
          <p className="auth-switch">
            Wrong address? <button type="button" className="btn btn--link" onClick={() => setSentTo(null)}>Go back</button>
          </p>
          <p className="auth-switch">
            Already confirmed? <Link href="/login">Sign in</Link>
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout variant="signup" title="Create your shop" subtitle="It takes a few minutes. You can finish setting up after.">
      {error && <Alert variant="danger">{error}</Alert>}

      <form onSubmit={handleSubmit} className="stack">
        <div className="field">
          <label className="field-label" htmlFor="signup-shop-name">
            Shop name
          </label>
          <input
            id="signup-shop-name"
            className="input"
            type="text"
            value={shopName}
            onChange={(event) => setShopName(event.target.value)}
            placeholder="e.g. Ama's Boutique"
            autoFocus
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            className="input"
            type="email"
            inputMode="email"
            placeholder="you@example.com"
            autoComplete="username"
            autoCapitalize="none"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <PasswordField
          id="signup-password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        />
        <button type="submit" className="btn btn--primary btn--lg" disabled={submitting || !canSubmit}>
          {submitting ? 'Creating…' : 'Create my shop'}
        </button>
      </form>

      <p className="auth-switch">
        Already have a shop? <Link href="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
