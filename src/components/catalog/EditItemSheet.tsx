'use client';

import { useState } from 'react';
import { updateCatalogItem } from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { MIN_ITEM_DESCRIPTION } from '@/lib/checklist';
import { Sheet } from '@/components/ui/Sheet';
import { Field } from '@/components/ui/Field';
import { Alert } from '@/components/ui/Alert';
import type { CatalogItem } from '@/lib/types';

/** Edit an item's name, description and price. Saves through PATCH /catalog/items/:id. */
export function EditItemSheet({
  token,
  item,
  open,
  onClose,
  onSaved,
}: {
  token: string;
  item: CatalogItem;
  open: boolean;
  onClose: () => void;
  onSaved: (item: CatalogItem, warnings: string[]) => void;
}) {
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description);
  const [price, setPrice] = useState(String(item.basePrice / 100));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);

  const priceNumber = Number(price);
  const errors = {
    name: name.trim() ? null : 'Give the item a name.',
    description: description.trim().length >= MIN_ITEM_DESCRIPTION ? null : `Write at least ${MIN_ITEM_DESCRIPTION} characters so buyers know what it is.`,
    price: price.trim() !== '' && Number.isFinite(priceNumber) && priceNumber > 0 ? null : 'Enter a price above 0.',
  };
  const invalid = Object.values(errors).some(Boolean);

  function reset() {
    setName(item.name);
    setDescription(item.description);
    setPrice(String(item.basePrice / 100));
    setError(null);
    setTouched(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setSaving(true);
    setError(null);
    try {
      const res = await updateCatalogItem(token, item.id, {
        name: name.trim(),
        description: description.trim(),
        basePriceMajor: priceNumber,
      });
      onSaved(res.item, res.warnings ?? []);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Edit item"
    >
      <form className="stack" onSubmit={handleSubmit} noValidate>
        <h2>Edit item</h2>
        {error != null && <Alert variant="danger">{sellerMessage(error, 'Could not save your changes.')}</Alert>}
        <Field label="Name" error={touched ? errors.name : null}>
          {(props) => <input {...props} className="input" type="text" value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Price (GH₵)" error={touched ? errors.price : null}>
          {(props) => <input {...props} className="input" type="number" inputMode="decimal" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />}
        </Field>
        <Field label="Description" hint="Include the colour and type, e.g. “Black leather crossbody bag”. It helps match buyers' screenshots." error={touched ? errors.description : null}>
          {(props) => <textarea {...props} className="textarea" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />}
        </Field>
        <div className="cluster cluster--end cluster--spaced">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              reset();
              onClose();
            }}
          >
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
