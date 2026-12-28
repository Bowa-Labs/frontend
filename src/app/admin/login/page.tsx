'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminLogin, ApiError } from '@/lib/apiClient';
import { useAdminToken } from '@/lib/useAdminToken';
import { Alert } from '@/components/ui/Alert';

export default function AdminLoginPage() {
  const router = useRouter();
  const { token, setToken, hydrated } = useAdminToken();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && token) router.replace('/admin');
  }, [hydrated, token, router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { sessionToken, email: signedInAs } = await adminLogin(email.trim(), password);
      localStorage.setItem('shoply_admin_email', signedInAs ?? email.trim());
      setToken(sessionToken);
      router.replace('/admin');
    } catch (err) {
      // The backend's own message is safe to show here ("Wrong email or password.") — this page is
      // for the team, so the seller-facing sellerMessage() copy ("enter your shop key") would be wrong.
      setError(err instanceof ApiError && err.status !== 400 && err.status !== 401 ? err.message : err instanceof ApiError ? 'That email or password is wrong. Try again.' : "Couldn't reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="ad-login">
      <div className="ad-login-card">
        <span className="ad-brand">
          <img src="/bowa-mark.png" alt="" width={24} height={24} />
          <strong>Bowa</strong>
        </span>
        <h1>Sign in</h1>
        {error && <Alert variant="danger">{error}</Alert>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label className="field-label" htmlFor="admin-email">
              Email
            </label>
            <input id="admin-email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="admin-password">
              Password
            </label>
            <input id="admin-password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn--primary btn--block" disabled={submitting || !email.trim() || !password}>
            {submitting ? 'Signing in…' : 'Continue'}
          </button>
        </form>
      </div>
    </main>
  );
}
