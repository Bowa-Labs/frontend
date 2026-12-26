'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useOnboarding } from '@/lib/useOnboarding';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { sellerMessage } from '@/lib/errorMessage';
import { CHANNEL_KIND } from '@/lib/labels';
import { Page } from '@/components/shell/Page';
import { useShop } from '@/components/shell/ShopProvider';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Alert } from '@/components/ui/Alert';
import { CopyButton } from '@/components/ui/CopyButton';
import { useToast } from '@/components/ui/ToastProvider';
import { ProfileSection } from '@/components/onboarding/ProfileSection';
import { PaymentsSection } from '@/components/shop/PaymentsSection';
import { ChatAppsCard } from '@/components/channels/ChannelCards';
import { AccountSection } from '@/components/shop/AccountSection';
import { InstallCard } from '@/components/InstallCard';
import { NotificationsSection } from '@/components/shop/NotificationsSection';
import { AppearanceSection } from '@/components/shop/AppearanceSection';
import { UsageSection } from '@/components/shop/UsageSection';
import { SettingsPanel } from '@/components/shop/SettingsPanel';
import { ShopMenu } from '@/components/shop/ShopMenu';
import type { ChannelSummary } from '@/lib/types';

const SECTIONS = [
  ['details', 'Shop details'],
  ['chat', 'Chat apps'],
  ['payments', 'Payments'],
  ['usage', 'Plan and usage'],
  ['notifications', 'Notifications'],
  ['appearance', 'Appearance'],
  ['install', 'Install the app'],
  ['link', 'Your shop link'],
  ['account', 'Account'],
] as const;

/** Where buyers start a chat: one link per connected chat app. */
function ShopLink({ channels }: { channels: ChannelSummary[] }) {
  const links = channels.filter((c) => c.buyerLink != null);
  return (
    <div className="set-card set-card--form">
      {links.length === 0 && <p className="text-muted">Your link will show up here once a chat app is connected.</p>}
      {links.map((channel) => (
        <div key={channel.routingId} className="set-link">
          <input readOnly value={channel.buyerLink!} aria-label={`${CHANNEL_KIND[channel.kind]} link`} onFocus={(e) => e.target.select()} />
          <CopyButton value={channel.buyerLink!} label="Copy link" className="btn btn--secondary" />
        </div>
      ))}
      {links.length > 0 && <p className="field-hint">Put this link in your Instagram or WhatsApp bio. Buyers who tap it start a chat with Bowa.</p>}
    </div>
  );
}

function SettingsContent() {
  const router = useRouter();
  const param = useSearchParams().get('section');
  const isWide = useMediaQuery('(min-width: 900px)');
  const toast = useToast();
  const { token, setToken, signOut, refresh: refreshShop } = useShop();
  const { profile, state, channels, loading, error, refresh: refreshSetup } = useOnboarding(token);
  // The sidebar shows the shop name and chat-app status, so a change here has to reach it too.
  const refresh = async () => {
    await Promise.all([refreshSetup(), refreshShop()]);
  };

  // One section is open at a time, named in the URL. A phone shows the list until one is picked.
  const picked = SECTIONS.find(([id]) => id === param)?.[0] ?? null;
  const section = picked ?? (isWide ? 'details' : null);
  const open = (id: string) => router.push(`/shop?section=${id}`, { scroll: false });

  function handleSignOut() {
    signOut();
    router.push('/login');
  }

  function handleDeleted() {
    setToken(null);
    toast({ text: 'Your account has been closed.' });
    router.replace('/login');
  }

  return (
    <Page width="design">
      {error != null && (
        <Alert variant="danger" action={<button className="btn btn--secondary btn--sm" onClick={() => refresh()}>Try again</button>}>
          {sellerMessage(error, 'Could not load your shop.')}
        </Alert>
      )}

      {loading && !profile ? (
        <PageSkeleton />
      ) : (
        profile &&
        state && (
          <>
            {(isWide || section == null) && <h1 className="set-title">Settings</h1>}
            {section == null ? (
              <div className="stack">
                <ShopMenu profile={profile} state={state} channels={channels} onOpen={open} />
              </div>
            ) : (
              <div className="set-layout">
                {isWide ? (
                  <nav className="set-nav" aria-label="Settings sections">
                    {SECTIONS.map(([id, label]) => (
                      <button key={id} type="button" aria-current={section === id ? 'true' : undefined} onClick={() => open(id)}>
                        {label}
                      </button>
                    ))}
                  </nav>
                ) : (
                  <button type="button" className="btn btn--ghost btn--sm self-start" onClick={() => router.push('/shop', { scroll: false })}>
                    ‹ Settings
                  </button>
                )}

                <div className="set-pane">
                  {section === 'details' && <ProfileSection token={token} profile={profile} onSaved={refresh} />}
                  {section === 'chat' && (
                    <SettingsPanel title="Chat apps" subtitle="Where Bowa talks to your buyers.">
                      <ChatAppsCard token={token} channels={channels} whatsappRequestedAt={profile.whatsappRequestedAt} refresh={refresh} />
                    </SettingsPanel>
                  )}
                  {section === 'payments' && (
                    <SettingsPanel title="Payments" subtitle="How buyers pay you, and where the money goes.">
                      <PaymentsSection token={token} payoutConfigured={state.payoutConfigured} onChanged={refresh} />
                    </SettingsPanel>
                  )}
                  {section === 'usage' && (
                    <SettingsPanel title="Plan and usage" subtitle="Your plan and what Bowa has done this month.">
                      <UsageSection token={token} />
                    </SettingsPanel>
                  )}
                  {section === 'notifications' && (
                    <SettingsPanel title="Notifications" subtitle="Choose what Bowa tells you about.">
                      <NotificationsSection token={token} channels={channels} refresh={refresh} />
                    </SettingsPanel>
                  )}
                  {section === 'appearance' && (
                    <SettingsPanel title="Appearance" subtitle="Light, dark, or match this device.">
                      <AppearanceSection />
                    </SettingsPanel>
                  )}
                  {section === 'install' && (
                    <SettingsPanel title="Install the app" subtitle="Add Bowa to this device. Do it on each phone or computer you use.">
                      <div className="set-card">
                        <div className="set-body stack">
                          <InstallCard />
                        </div>
                      </div>
                    </SettingsPanel>
                  )}
                  {section === 'link' && (
                    <SettingsPanel title="Your shop link" subtitle="Share this so buyers can start a chat with Bowa.">
                      <ShopLink channels={channels} />
                    </SettingsPanel>
                  )}
                  {section === 'account' && (
                    <SettingsPanel title="Account" subtitle="Your login and shop.">
                      <AccountSection token={token} profile={profile} onSaved={refresh} onSignOut={handleSignOut} onDeleted={handleDeleted} />
                    </SettingsPanel>
                  )}
                </div>
              </div>
            )}
          </>
        )
      )}
    </Page>
  );
}

export default function ShopPage() {
  // useSearchParams needs a Suspense boundary so the page can still be prerendered.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
