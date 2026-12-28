'use client';

import { SHOP_CATEGORIES } from '@/lib/labels';
import { useState } from 'react';
import { updateProfile } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { MIN_SHOP_DESCRIPTION } from '@/lib/checklist';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { SettingsPanel } from '@/components/shop/SettingsPanel';
import type { SellerProfile } from '@/lib/types';

export function ProfileSection({ token, profile, onSaved }: { token: string; profile: SellerProfile; onSaved: () => void }) {
  const toast = useToast();
  const [shopName, setShopName] = useState(profile.shopName);
  const [shopDescription, setShopDescription] = useState(profile.shopDescription);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [category, setCategory] = useState(profile.category ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const dirty =
    shopName !== profile.shopName ||
    shopDescription !== profile.shopDescription ||
    phone !== (profile.phone ?? '') ||
    location !== (profile.location ?? '') ||
    category !== (profile.category ?? '');

  async function handleSave() {
    if (!dirty) return toast({ text: 'Nothing to save yet.' });
    setSaving(true);
    setError(null);
    try {
      await updateProfile(token, { shopName: shopName.trim(), shopDescription: shopDescription.trim(), phone: phone.trim(), location: location.trim(), category: category.trim() });
      toast({ tone: 'success', text: 'Shop details saved.' });
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsPanel
      title="Shop details"
      subtitle="What buyers see when Bowa introduces your shop."
      action={
        <button type="button" className="btn btn--primary" onClick={handleSave} disabled={saving || !shopName.trim()}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      }
    >
      {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not save your shop details.')}</Alert>}
      <div className="set-card set-card--form">
        <div className="set-grid">
          <label className="product-field">
            Shop name
            <input type="text" value={shopName} onChange={(event) => setShopName(event.target.value)} />
          </label>
          <label className="product-field">
            Phone number
            <input type="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </label>
          <label className="product-field">
            Location
            <input type="text" value={location} onChange={(event) => setLocation(event.target.value)} />
          </label>
          <label className="product-field">
            Category
            <select  className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Choose a category</option>
          {(SHOP_CATEGORIES.includes(category as (typeof SHOP_CATEGORIES)[number]) || !category ? [...SHOP_CATEGORIES] : [category, ...SHOP_CATEGORIES]).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
          </label>
        </div>
        <label className="product-field">
          About your shop
          <textarea rows={3} value={shopDescription} onChange={(event) => setShopDescription(event.target.value)} />
        </label>
        <p className="field-hint">
          {shopDescription.trim().length < MIN_SHOP_DESCRIPTION
            ? `At least ${MIN_SHOP_DESCRIPTION} characters. ${shopDescription.trim().length} so far.`
            : 'Bowa uses this to describe your shop to buyers.'}
        </p>
      </div>
    </SettingsPanel>
  );
}
