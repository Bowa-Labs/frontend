'use client';

import { useState } from 'react';
import Link from 'next/link';
import { forgotPassword } from '@/lib/apiClient';
import { authMessage } from '@/lib/errorMessage';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Alert } from '@/components/ui/Alert';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(authMessage(err, 'Could not send the email. Try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout variant="login" title="Check your inbox" subtitle="If that email has an account, a reset link is on its way.">
        <div className="stack">
          <p className="text-secondary">The link works once, for 30 minutes. It can take a minute to arrive, and it may land in spam.</p>
          <p className="auth-switch">
            <Link href="/login">Back to sign in</Link>
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout variant="login" title="Forgot your password?" subtitle="Enter your email and we'll send you a link to choose a new one.">
      {error && <Alert variant="danger">{error}</Alert>}
      <form onSubmit={handleSubmit} className="stack">
        <div className="field">
          <label className="field-label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
            className="input"
            type="email"
            inputMode="email"
            placeholder="you@example.com"
            autoComplete="username"
            autoCapitalize="none"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoFocus
          />
        </div>
        <button type="submit" className="btn btn--primary btn--lg" disabled={submitting || !email.trim()}>
          {submitting ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-switch">
        <Link href="/login">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}
