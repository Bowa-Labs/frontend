'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { verifyEmail } from '@/lib/apiClient';
import { authMessage } from '@/lib/errorMessage';
import { useSessionToken } from '@/lib/useSessionToken';
import { AuthLayout } from '@/components/auth/AuthLayout';

type State = { kind: 'working' } | { kind: 'confirmed'; signedIn: boolean } | { kind: 'failed'; message: string };

/**
 * Where the link in a confirmation email lands. The signup link also opens the new shop: the
 * response carries its first session, and we send the seller on to setup. The link is spent on the
 * first call, so the call must happen exactly once (a second one would only answer "already
 * confirmed", with no session) — hence the ref, which survives development double-renders.
 */
export default function VerifyEmailPage() {
  const router = useRouter();
  const { token: signedInToken, setToken, hydrated } = useSessionToken();
  const started = useRef(false);
  const [state, setState] = useState<State>({ kind: 'working' });

  useEffect(() => {
    if (!hydrated || started.current) return;
    started.current = true;

    // Read the one-time token once, then take it out of the address bar.
    const linkToken = new URLSearchParams(window.location.search).get('token') ?? '';
    window.history.replaceState(null, '', window.location.pathname);
    const call = linkToken ? verifyEmail(linkToken) : Promise.reject(new Error('missing token'));
    call
      .then((result) => {
        if (result.sessionToken) {
          setToken(result.sessionToken);
          router.replace('/welcome');
          return;
        }
        setState({ kind: 'confirmed', signedIn: signedInToken !== null });
      })
      .catch((err: unknown) => setState({ kind: 'failed', message: linkToken ? authMessage(err, 'Could not confirm your email.') : 'This link is incomplete. Open it again from the email, or ask for a new one.' }));
  }, [hydrated, router, setToken, signedInToken]);

  if (state.kind === 'working') {
    return <AuthLayout variant="signup" title="Confirming your email…" subtitle="One moment." />;
  }

  if (state.kind === 'confirmed') {
    return (
      <AuthLayout variant="login" title="Email confirmed" subtitle="Thanks. That's all we needed.">
        <div className="stack">
          <Link href={state.signedIn ? '/orders' : '/login'} className="btn btn--primary btn--lg">
            {state.signedIn ? 'Go to your shop' : 'Sign in'}
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout variant="login" title="This link doesn't work" subtitle={state.message}>
      <div className="stack">
        <p className="text-secondary">Signed up but haven&apos;t confirmed yet? Try signing in: we&apos;ll send you a fresh link.</p>
        <Link href="/login" className="btn btn--primary btn--lg">
          Go to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
