'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useSessionToken } from '@/lib/useSessionToken';

// The front door. Signed-in sellers go to Home (which sends a shop that isn't open yet on to setup),
// everyone else to login. The team's
// tooling lives under /admin and is not linked from anywhere a seller can see.
export default function HomeRedirect() {
  const router = useRouter();
  const { token, hydrated } = useSessionToken();

  useEffect(() => {
    if (hydrated) router.replace(token ? '/orders' : '/login');
  }, [hydrated, token, router]);

  return (
    <div className="page">
      <PageSkeleton />
    </div>
  );
}
