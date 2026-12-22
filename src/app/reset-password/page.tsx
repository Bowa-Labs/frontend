'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { resetPassword } from '@/lib/apiClient';
import { authMessage } from '@/lib/errorMessage';
import { PasswordField } from '@/components/auth/PasswordField';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Alert } from '@/components/ui/Alert';

const MIN_PASSWORD_LENGTH = 8; // mirrors backend/src/lib/password.ts

export default function ResetPasswordPage() {
  // The one-time token comes from the emailed link. It is read once, then removed from the address
  // bar so it does not sit in the history or get copied along with the URL.
  const token = useRef<string | null>(null);
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token.current === null) {
      token.current = new URLSearchParams(window.location.search).get('token') ?? '';
      window.history.replaceState(null, '', window.location.pathname);
    }
    setHasToken(token.current !== '');
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token.current || password.length < MIN_PASSWORD_LENGTH) return;
    setSubmitting(true);
    setError(null);
    try {
      await resetPassword(token.current, password);
      setDone(true);
    } catch (err) {
      setError(authMessage(err, 'Could not reset your password.'));
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <AuthLayout variant="login" title="Password changed" subtitle="You've been signed out everywhere.">
        <div className="stack">
          <Link href="/login" className="btn btn--primary btn--lg">
            Sign in with your new password
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (hasToken === false) {
    return (
      <AuthLayout variant="login" title="This link doesn't work" subtitle="It may be incomplete, expired, or already used.">
        <div className="stack">
          <Link href="/forgot-password" className="btn btn--primary btn--lg">
            Get a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout variant="login" title="Choose a new password" subtitle="You'll be signed out of every device.">
      {error && (
        <Alert variant="danger" action={<Link href="/forgot-password">Get a new link</Link>}>
          {error}
        </Alert>
      )}
      <form onSubmit={handleSubmit} className="stack">
        <PasswordField
          id="reset-password"
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        />
        <button type="submit" className="btn btn--primary btn--lg" disabled={submitting || hasToken === null || password.length < MIN_PASSWORD_LENGTH}>
          {submitting ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </AuthLayout>
  );
}
