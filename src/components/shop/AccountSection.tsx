'use client';

import { useState } from 'react';
import { useCallback, useEffect } from 'react';
import { changePassword, listDevices, signOutDevice, signOutOtherDevices, updateProfile, type DeviceSession } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { PasswordField } from '@/components/auth/PasswordField';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { Sheet } from '@/components/ui/Sheet';
import { DeleteAccount } from './DeleteAccount';
import { SettingsRow } from './SettingsPanel';
import type { SellerProfile } from '@/lib/types';

const MIN_PASSWORD_LENGTH = 8; // mirrors backend/src/lib/password.ts

const EDITORS = { email: 'Change your email', password: 'Change your password', devices: 'Signed-in devices' } as const;

export function AccountSection({
  token,
  profile,
  onSaved,
  onSignOut,
  onDeleted,
}: {
  token: string;
  profile: SellerProfile;
  onSaved: () => void;
  onSignOut: () => void;
  onDeleted: () => void;
}) {
  const [editing, setEditing] = useState<keyof typeof EDITORS | null>(null);
  const change = (key: keyof typeof EDITORS, label: string) => (
    <button type="button" className="btn btn--secondary" onClick={() => setEditing(key)}>
      {label}
    </button>
  );

  return (
    <>
      <div className="set-card">
        <SettingsRow title="Email" note={profile.email ?? 'None yet'}>
          {change('email', 'Change')}
        </SettingsRow>
        <SettingsRow title="Password" note="Choose a new password">
          {change('password', 'Change')}
        </SettingsRow>
        <SettingsRow title="Signed-in devices" note="Where your shop is signed in">
          {change('devices', 'View')}
        </SettingsRow>
        <SettingsRow title="Sign out" note="Sign out of Bowa on this device">
          <button type="button" className="btn btn--secondary" onClick={onSignOut}>
            Sign out
          </button>
        </SettingsRow>
        <SettingsRow title="Delete shop" note="Your shop stops answering buyers and you can't sign in again">
          <DeleteAccount token={token} onDeleted={onDeleted} />
        </SettingsRow>
      </div>

      <Sheet open={editing != null} onClose={() => setEditing(null)} title={editing ? EDITORS[editing] : 'Account'}>
        <div className="stack">
          <h2>{editing && EDITORS[editing]}</h2>
          {editing === 'email' && <EmailForm token={token} email={profile.email ?? ''} onSaved={onSaved} />}
          {editing === 'password' && <PasswordForm token={token} />}
          {editing === 'devices' && <DevicesList token={token} />}
          <button type="button" className="btn btn--ghost self-start" onClick={() => setEditing(null)}>
            Close
          </button>
        </div>
      </Sheet>
    </>
  );
}

function EmailForm({ token, email, onSaved }: { token: string; email: string; onSaved: () => void }) {
  const toast = useToast();
  const [value, setValue] = useState(email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const changed = value.trim() !== '' && value.trim().toLowerCase() !== email;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateProfile(token, { email: value.trim(), currentPassword });
      setCurrentPassword('');
      toast({ tone: 'success', text: 'Email updated.' });
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack stack--sm">
      {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not update your email.')}</Alert>}
      <div className="field">
        <label className="field-label" htmlFor="account-email">
          Email
        </label>
        <input id="account-email" className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      {changed && (
        <PasswordField id="account-email-password" label="Current password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" hint="Needed to change the email you sign in with." />
      )}
      <button type="submit" className="btn btn--secondary self-start" disabled={saving || !changed || !currentPassword}>
        {saving ? 'Saving…' : 'Save email'}
      </button>
    </form>
  );
}

function PasswordForm({ token }: { token: string }) {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await changePassword(token, { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast({ tone: 'success', text: 'Password changed. Other devices have been signed out.' });
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack stack--sm">
      {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not change your password.')}</Alert>}
      <PasswordField id="account-current-password" label="Current password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
      <PasswordField
        id="account-new-password"
        label="New password"
        value={newPassword}
        onChange={setNewPassword}
        autoComplete="new-password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters. This signs you out everywhere else.`}
      />
      <button type="submit" className="btn btn--secondary self-start" disabled={saving || !currentPassword || newPassword.length < MIN_PASSWORD_LENGTH}>
        {saving ? 'Changing…' : 'Change password'}
      </button>
    </form>
  );
}

/** "Where you're signed in": one row per device, with this one marked. */
function DevicesList({ token }: { token: string }) {
  const toast = useToast();
  const [devices, setDevices] = useState<DeviceSession[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setDevices((await listDevices(token)).sessions);
    } catch (err) {
      setError(err);
    }
  }, [token]);

  useEffect(() => {
    function initial() {
      void load();
    }
    initial();
  }, [load]);

  async function signOutOne(id: string) {
    setBusy(true);
    setError(null);
    try {
      await signOutDevice(token, id);
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function signOutOthers() {
    setBusy(true);
    setError(null);
    try {
      await signOutOtherDevices(token);
      toast({ tone: 'success', text: 'Signed out of your other devices.' });
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const others = (devices ?? []).filter((d) => !d.current);

  return (
    <div className="stack stack--sm">
      {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not load your devices.')}</Alert>}
      {devices && (
        <ul className="stack stack--xs">
          {devices.map((d) => (
            <li key={d.id} className="cluster cluster--sm">
              <span>
                {d.deviceLabel}
                {d.current ? ' (this device)' : ''}
                <span className="text-secondary"> · last used {new Date(d.lastUsedAt).toLocaleDateString()}</span>
              </span>
              {!d.current && (
                <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => void signOutOne(d.id)}>
                  Sign out
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <button type="button" className="btn btn--secondary self-start" disabled={busy} onClick={() => void signOutOthers()}>
          Sign out everywhere else
        </button>
      )}
    </div>
  );
}
