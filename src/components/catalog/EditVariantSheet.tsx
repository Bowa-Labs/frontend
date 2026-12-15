'use client';

import { useState } from 'react';
import { updateCatalogVariant } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';
import type { CatalogItem, CatalogVariant } from '@/lib/types';

/** Edit a variant's color, size, own price and SKU. Stock is changed on the row itself. */
export function EditVariantSheet({
  token,
  itemId,
  variant,
  onClose,
  onSaved,
}: {
  token: string;
  itemId: string;
  variant: CatalogVariant;
  onClose: () => void;
  onSaved: (item: CatalogItem) => void;
}) {
  const [color, setColor] = useState(variant.color);
  const [size, setSize] = useState(variant.size);
  const [price, setPrice] = useState(variant.price != null ? String(variant.price / 100) : '');
  const [sku, setSku] = useState(variant.sku ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);

  const priceNumber = Number(price);
  const errors = {
    color: color.trim() ? null : 'Enter a color.',
    size: size.trim() ? null : 'Enter a size.',
    price: price.trim() === '' || (Number.isFinite(priceNumber) && priceNumber > 0) ? null : 'Enter a price above 0, or leave blank to use the item price.',
  };
  const invalid = Object.values(errors).some(Boolean);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setSaving(true);
    setError(null);
    try {
      const res = await updateCatalogVariant(token, itemId, variant._id, {
        color: color.trim(),
        size: size.trim(),
        priceMajor: price.trim() === '' ? null : priceNumber,
        sku: sku.trim() === '' ? null : sku.trim(),
      });
      onSaved(res.item);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Edit variant">
      <form className="stack" onSubmit={handleSubmit} noValidate>
        <h2>Edit variant</h2>
        {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not save your changes.')}</Alert>}
        <Field label="Color" error={touched ? errors.color : null}>
          {(props) => <input {...props} className="input" type="text" value={color} onChange={(e) => setColor(e.target.value)} />}
        </Field>
        <Field label="Size" error={touched ? errors.size : null}>
          {(props) => <input {...props} className="input" type="text" value={size} onChange={(e) => setSize(e.target.value)} />}
        </Field>
        <Field label="Own price (GH₵)" hint="Optional. Leave blank to use the item's price." error={touched ? errors.price : null}>
          {(props) => <input {...props} className="input" type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />}
        </Field>
        <Field label="SKU" hint="Optional.">
          {(props) => <input {...props} className="input" type="text" value={sku} onChange={(e) => setSku(e.target.value)} />}
        </Field>
        <div className="cluster cluster--end cluster--spaced">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
