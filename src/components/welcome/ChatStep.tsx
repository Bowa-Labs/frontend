'use client';

import { useState } from 'react';
import { TelegramConnectForm } from '@/components/channels/ChannelCards';
import { ChannelIcon } from '@/components/ui/BrandIcons';
import { Alert } from '@/components/ui/Alert';
import { useToast } from '@/components/ui/ToastProvider';
import { requestWhatsAppConnection, updateProfile } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { StepFooter, StepHeading } from './WizardShell';
import type { ChannelSummary, SellerProfile } from '@/lib/types';

interface Props {
  token: string;
  profile: SellerProfile;
  channels: ChannelSummary[];
  chatDone: boolean;
  refresh: () => Promise<void>;
  onBack: () => void;
  onNext: () => void;
  onLater: () => void;
}

type View = 'list' | 'telegram' | 'whatsapp';

const BackToList = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="chat-back" onClick={onClick}>
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" />
    </svg>
    All chat apps
  </button>
);

/** Step 3: pick a chat app from the list, connect it, come back to the list, then add another or continue. */
export function ChatStep({ token, profile, channels, chatDone, refresh, onBack, onNext, onLater }: Props) {
  const [view, setView] = useState<View>('list');
  const telegram = channels.find((c) => c.kind === 'telegram');
  const whatsapp = channels.find((c) => c.kind === 'whatsapp');
  const whatsappRequested = !whatsapp && profile.whatsappRequestedAt != null;

  if (view === 'telegram') {
    return (
      <div className="step step--560">
        <BackToList onClick={() => setView('list')} />
        <div className="chat-detail-head">
          <ChannelIcon kind="telegram" size={40} />
          <div>
            <h1>Connect Telegram</h1>
            <p className="text-secondary">You set it up yourself. It takes about a minute.</p>
          </div>
        </div>
        <TelegramConnectForm token={token} refresh={refresh} onConnected={() => setView('list')} />
      </div>
    );
  }

  if (view === 'whatsapp') {
    return (
      <div className="step step--560">
        <BackToList onClick={() => setView('list')} />
        <div className="chat-detail-head">
          <ChannelIcon kind="whatsapp" size={40} />
          <div>
            <h1>Connect WhatsApp</h1>
            <p className="text-secondary">We set it up for you.</p>
          </div>
        </div>
        <WhatsAppRequest token={token} profile={profile} refresh={refresh} onDone={() => setView('list')} />
      </div>
    );
  }

  return (
    <div className="step step--820">
      <StepHeading title="Connect your chat app">Choose where buyers message your shop. You can add more than one.</StepHeading>

      <div className="chat-list">
        <div className="chat-pick">
          <ChannelIcon kind="telegram" size={40} />
          <div className="chat-pick-text">
            <p className="chat-pick-title">Telegram</p>
            <p className="chat-pick-note">{telegram ? (telegram.displayName ?? 'Connected') : 'You set it up yourself · about a minute'}</p>
          </div>
          {telegram && <span className="badge badge--done">Connected</span>}
          <button type="button" className={`btn ${telegram ? 'btn--ghost' : 'btn--secondary'}`} onClick={() => setView('telegram')}>
            {telegram ? 'Change bot' : chatDone ? 'Add' : 'Connect'}
          </button>
        </div>
        <div className="chat-pick">
          <ChannelIcon kind="whatsapp" size={40} />
          <div className="chat-pick-text">
            <p className="chat-pick-title">WhatsApp</p>
            <p className="chat-pick-note">{whatsapp ? (whatsapp.displayName ?? 'Connected') : whatsappRequested ? 'Requested. We’ll message you when it’s ready.' : 'We set it up for you'}</p>
          </div>
          {whatsapp && <span className="badge badge--done">Connected</span>}
          {whatsappRequested && <span className="badge badge--muted">Requested</span>}
          {!whatsapp && !whatsappRequested && (
            <button type="button" className="btn btn--secondary" onClick={() => setView('whatsapp')}>
              {chatDone ? 'Add' : 'Connect'}
            </button>
          )}
        </div>
      </div>

      <StepFooter onBack={onBack}>
        <span className="step-footer-aside">{chatDone ? 'Add another app, or continue. You can add more later in Settings.' : 'Connect one app to continue. You can add the others later in Settings.'}</span>
        {!chatDone && (
          <button type="button" className="btn btn--secondary btn--lg" onClick={onLater}>
            Finish later
          </button>
        )}
        <button type="button" className="btn btn--primary btn--lg" onClick={onNext} disabled={!chatDone}>
          Continue
        </button>
      </StepFooter>
    </div>
  );
}

/** Asks the team to set up WhatsApp. The number is saved on the shop's phone, so the team knows which one to connect. */
function WhatsAppRequest({ token, profile, refresh, onDone }: { token: string; profile: SellerProfile; refresh: () => Promise<void>; onDone: () => void }) {
  const toast = useToast();
  const [number, setNumber] = useState(profile.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (number.trim() !== (profile.phone ?? '')) await updateProfile(token, { phone: number.trim() });
      await requestWhatsAppConnection(token);
      toast({ tone: 'success', text: "Request sent. We'll connect your WhatsApp and message you." });
      await refresh();
      onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <p className="text-secondary">Connecting WhatsApp takes a few steps with Meta, so our team does it for you. Tell us the number buyers should message and we’ll be in touch.</p>
      {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not send your request.')}</Alert>}
      <div className="field">
        <label className="field-label" htmlFor="wa-number">
          WhatsApp number
        </label>
        <input id="wa-number" className="input" type="tel" inputMode="tel" placeholder="+233 24 555 0100" value={number} onChange={(e) => setNumber(e.target.value)} />
      </div>
      <button type="submit" className="btn btn--primary btn--lg self-start" disabled={busy || !number.trim()}>
        {busy ? 'Sending…' : 'Request WhatsApp setup'}
      </button>
    </form>
  );
}
