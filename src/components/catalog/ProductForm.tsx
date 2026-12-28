'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  addCatalogImage,
  addCatalogVariant,
  createCatalogItem,
  deleteCatalogImage,
  deleteCatalogItem,
  setPrimaryCatalogImage,
  setVariantStock,
  updateCatalogItem,
  updateCatalogVariant,
} from '@/lib/apiClient';
import { sellerMessage } from '@/lib/errorMessage';
import { MIN_ITEM_DESCRIPTION, MAX_ITEM_DESCRIPTION } from '@/lib/checklist';
import { PHOTO_PROCESSING } from '@/lib/labels';
import { ACCEPT_ATTR, ImageTooLargeError, UnsupportedImageError, prepareUpload } from '@/lib/image';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { Alert } from '@/components/ui/Alert';
import { MenuButton } from '@/components/ui/MenuButton';
import type { CatalogItem, CatalogVariant } from '@/lib/types';
import { mainImage } from './productView';

/** One colour-and-size line as typed. `id` is null until it has been saved. */
interface Row {
  key: string;
  id: string | null;
  color: string;
  /** Two-tone: the colour field holds several colours on one item, e.g. "black and white". */
  multicolor: boolean;
  size: string;
  stock: string;
  price: string;
  sku: string;
}

function toRow(v: CatalogVariant): Row {
  return { key: v._id, id: v._id, color: v.color, multicolor: !!v.multicolor, size: v.size, stock: String(v.stock), price: v.price != null ? String(v.price / 100) : '', sku: v.sku ?? '' };
}

let newRows = 0;
function blankRow(): Row {
  newRows += 1;
  return { key: `new-${newRows}`, id: null, color: '', multicolor: false, size: '', stock: '', price: '', sku: '' };
}

const isBlank = (r: Row) => !r.id && !r.color.trim() && !r.size.trim() && !r.stock.trim() && !r.price.trim() && !r.sku.trim();

function rowProblem(r: Row): string | null {
  if (!r.color.trim() || !r.size.trim()) return 'Give every line a colour and a size.';
  if (!/^\d+$/.test(r.stock.trim())) return 'Say how many you have of each, as a whole number.';
  if (r.price.trim() && !(Number(r.price) > 0)) return 'A size’s own price has to be above 0, or left empty.';
  return null;
}

/**
 * A product in a popup: adding one (`item` null) or editing one. Nothing changes until the seller
 * presses the button, except the extra photos, which are added and removed straight away.
 */
export function ProductForm({
  token,
  item,
  onChanged,
  onDone,
  onClose,
  onDirtyChange,
}: {
  token: string;
  item: CatalogItem | null;
  /** The product changed on the server; the list should pick it up. */
  onChanged: () => Promise<void>;
  onDone: () => void;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  // What the server last had. Stock is sent as the difference from this, so a sale made while the
  // popup is open is not undone by saving.
  const [base, setBase] = useState(() => ({
    name: item?.name ?? '',
    price: item ? String(item.basePrice / 100) : '',
    description: item?.description ?? '',
    available: item?.available ?? true,
    rows: item ? item.variants.map(toRow) : [],
  }));
  const [name, setName] = useState(base.name);
  const [price, setPrice] = useState(base.price);
  const [description, setDescription] = useState(base.description);
  const [available, setAvailable] = useState(base.available);
  const [rows, setRows] = useState<Row[]>(() => (item ? base.rows : [blankRow()]));
  const [extra, setExtra] = useState<Set<string>>(() => new Set(base.rows.filter((r) => r.price || r.sku).map((r) => r.key)));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const dirty =
    name !== base.name ||
    price !== base.price ||
    description !== base.description ||
    available !== base.available ||
    file != null ||
    rows.some((r) => {
      const was = base.rows.find((b) => b.id === r.id);
      if (!r.id || !was) return !isBlank(r);
      return r.color !== was.color || r.size !== was.size || r.stock !== was.stock || r.price !== was.price || r.sku !== was.sku;
    });
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const photo = preview ?? (item ? mainImage(item)?.url : null) ?? null;
  const others = item ? item.images.filter((i) => i !== mainImage(item)) : [];

  function update(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  async function pick(picked: File | null | undefined) {
    if (!picked) return;
    setError(null);
    setPhotoBusy(true);
    try {
      setFile(await prepareUpload(picked));
    } catch (err) {
      setError(err instanceof UnsupportedImageError || err instanceof ImageTooLargeError ? err.message : 'Could not use that photo. Try a different one.');
    } finally {
      setPhotoBusy(false);
    }
  }

  function problem(): string | null {
    if (!item && !file) return 'Add a photo. Buyers match products by photo.';
    if (!name.trim()) return 'Give the product a name.';
    if (!(Number(price) > 0)) return 'Enter a price above 0.';
    if (description.trim().length < MIN_ITEM_DESCRIPTION) return `Tell buyers a bit more: at least ${MIN_ITEM_DESCRIPTION} characters, with the colour.`;
    const filled = rows.filter((r) => !isBlank(r));
    if (filled.length === 0) return 'Add at least one size or colour, with how many you have.';
    return filled.map(rowProblem).find(Boolean) ?? null;
  }

  const newVariant = (r: Row) => ({
    color: r.color.trim(),
    multicolor: r.multicolor,
    size: r.size.trim(),
    stock: Number(r.stock),
    priceMajor: r.price.trim() ? Number(r.price) : null,
    sku: r.sku.trim() || null,
  });

  async function create(token: string) {
    const res = await createCatalogItem(token, {
      name: name.trim(),
      description: description.trim(),
      basePriceMajor: Number(price),
      variants: rows.filter((r) => !isBlank(r)).map(newVariant),
      image: file!,
    });
    if (!available) await updateCatalogItem(token, res.item.id, { available: false });
    const notes = [!res.visionReady ? PHOTO_PROCESSING.hint : null, ...res.warnings].filter(Boolean);
    toast({ tone: 'success', text: notes.length ? `"${name.trim()}" added. ${notes.join(' ')}` : `"${name.trim()}" added.` });
  }

  /** Sends only what changed, noting each success so a retry after a failure doesn't repeat it. */
  async function save(token: string, item: CatalogItem) {
    let warning: string | undefined;
    const patch = {
      ...(name !== base.name && { name: name.trim() }),
      ...(description !== base.description && { description: description.trim() }),
      ...(price !== base.price && { basePriceMajor: Number(price) }),
      ...(available !== base.available && { available }),
    };
    if (Object.keys(patch).length > 0) {
      const res = await updateCatalogItem(token, item.id, patch);
      warning = res.warnings?.[0];
      setBase((b) => ({ ...b, name, description, price, available }));
    }

    const saved = (row: Row) => {
      setBase((b) => ({ ...b, rows: [...b.rows.filter((r) => r.id !== row.id), row] }));
      update(row.key, row);
    };
    for (const row of rows.filter((r) => !isBlank(r))) {
      const was = row.id ? base.rows.find((b) => b.id === row.id) : undefined;
      if (!was) {
        const { item: updated } = await addCatalogVariant(token, item.id, newVariant(row));
        const known = new Set(base.rows.map((r) => r.id));
        // A two-tone colour is stored under a tidied label ("Black and white"), so match it by kind.
        const made = updated.variants.find(
          (v) => v.size === row.size.trim() && (v.color === row.color.trim() || (row.multicolor && !!v.multicolor && !known.has(v._id))),
        );
        if (made) saved({ ...row, id: made._id, color: made.color });
        continue;
      }
      if (row.color !== was.color || row.multicolor !== was.multicolor || row.size !== was.size || row.price !== was.price || row.sku !== was.sku) {
        const { color, multicolor, size, priceMajor, sku } = newVariant(row);
        const { item: updated } = await updateCatalogVariant(token, item.id, was.id!, { color, multicolor, size, priceMajor, sku });
        const tidy = updated.variants.find((v) => v._id === was.id)?.color ?? row.color;
        saved({ ...row, color: tidy, stock: was.stock });
        update(row.key, { stock: row.stock });
      }
      const delta = Number(row.stock) - Number(was.stock);
      if (delta !== 0) {
        await setVariantStock(token, item.id, was.id!, { delta });
        saved(row);
      }
    }

    if (file) {
      const old = mainImage(item);
      const { image } = await addCatalogImage(token, item.id, file);
      await setPrimaryCatalogImage(token, item.id, image.r2Key);
      if (old) await deleteCatalogImage(token, item.id, old.r2Key);
      setFile(null);
    }
    toast({ tone: warning ? 'neutral' : 'success', text: warning ?? 'Changes saved.' });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const message = problem();
    setError(message);
    if (message) return;
    setBusy(true);
    try {
      if (item) await save(token, item);
      else await create(token);
      await onChanged();
      onDone();
    } catch (err) {
      setError(sellerMessage(err, 'Could not save your changes.'));
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function photoAction(action: () => Promise<unknown>) {
    setPhotoBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
    } catch (err) {
      setError(sellerMessage(err, 'Could not update that photo.'));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleDelete() {
    if (!item) return;
    const ok = await confirm({
      title: 'Delete this product?',
      body: `"${item.name}" will be removed from your list and hidden from buyers. Orders already placed are not affected.`,
      confirmLabel: 'Delete product',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteCatalogItem(token, item.id);
      await onChanged();
      toast({ tone: 'success', text: `"${item.name}" was deleted.` });
      onDone();
    } catch (err) {
      setError(sellerMessage(err, 'Could not delete that product.'));
      setBusy(false);
    }
  }

  return (
    <form className="popup product-form" onSubmit={handleSubmit} noValidate>
      <header className="popup-head popup-head--center">
        <h2 className="truncate">{item ? item.name : 'Add product'}</h2>
        <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div className="popup-body">
        <section className="product-form-grid">
          <div className="product-form-photos">
            <label
              className="product-form-photo"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void pick(e.dataTransfer.files[0]);
              }}
            >
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- local preview or seller-uploaded R2 URL
                <img src={photo} alt="" />
              ) : (
                <span className="product-form-camera">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 8.5A1.5 1.5 0 0 1 5.500 7H8l1.200-2h5.600L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z" />
                    <circle cx="12" cy="13" r="3.500" />
                  </svg>
                  {photoBusy ? 'Preparing…' : item ? 'Photo' : 'Add photo'}
                </span>
              )}
              <input type="file" accept={ACCEPT_ATTR} aria-label={photo ? 'Replace photo' : 'Choose a photo'} onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            <span className="product-form-link" aria-hidden="true">
              {photo ? 'Replace photo' : 'Choose a photo'}
            </span>
            {item && (
              <div className="product-form-thumbs">
                {others.map((image) => (
                  <div key={image.r2Key} className="product-form-thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element -- seller-uploaded R2 URL */}
                    <img src={image.url} alt="" />
                    <MenuButton
                      label="Photo actions"
                      items={[
                        { label: 'Make main photo', disabled: photoBusy, onSelect: () => void photoAction(() => setPrimaryCatalogImage(token, item.id, image.r2Key)) },
                        { label: 'Remove photo', disabled: photoBusy, danger: true, onSelect: () => void photoAction(() => deleteCatalogImage(token, item.id, image.r2Key)) },
                      ]}
                    />
                  </div>
                ))}
                <label className="product-form-thumb product-form-thumb--add">
                  {photoBusy ? '…' : '+'}
                  <input
                    type="file"
                    accept={ACCEPT_ATTR}
                    aria-label="Add another photo"
                    disabled={photoBusy}
                    onChange={(e) => {
                      const picked = e.target.files?.[0];
                      if (picked) void photoAction(async () => addCatalogImage(token, item.id, await prepareUpload(picked)));
                    }}
                  />
                </label>
              </div>
            )}
            {item && !item.visionReady && <p className="product-form-note">{PHOTO_PROCESSING.hint}</p>}
          </div>

          <div className="product-form-fields">
            <label className="product-field">
              Name
              <input type="text" placeholder="e.g. Black Crossbody Bag" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="product-field product-field--half">
              Price (GH₵)
              <input type="text" inputMode="decimal" placeholder="0" value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>

            <fieldset className="size-rows">
              <legend>Sizes and stock</legend>
              <div className="size-row size-row--head" aria-hidden="true">
                <span>Colour</span>
                <span>Size</span>
                <span>In stock</span>
                <span />
              </div>
              {rows.map((row) => (
                <div key={row.key} className="size-row">
                  <input className="product-input" aria-label="Colour" placeholder={row.multicolor ? 'Black and white' : 'Black'} value={row.color} onChange={(e) => update(row.key, { color: e.target.value })} />
                  <input className="product-input" aria-label="Size" placeholder="38" value={row.size} onChange={(e) => update(row.key, { size: e.target.value })} />
                  <input className="product-input" aria-label="In stock" inputMode="numeric" placeholder="0" value={row.stock} onChange={(e) => update(row.key, { stock: e.target.value })} />
                  <MenuButton
                    label={`More for ${row.color} ${row.size}`.trim()}
                    items={[
                      {
                        label: row.multicolor ? 'Not two-tone (single colour)' : 'Two-tone (e.g. black and white on one item)',
                        onSelect: () => update(row.key, { multicolor: !row.multicolor }),
                      },
                      { label: 'Own price or SKU', disabled: extra.has(row.key), onSelect: () => setExtra((s) => new Set(s).add(row.key)) },
                      // A saved size stays on the product (orders refer to it); it can only run out.
                      row.id
                        ? { label: 'Mark sold out', disabled: row.stock === '0', onSelect: () => update(row.key, { stock: '0' }) }
                        : { label: 'Remove line', disabled: rows.length === 1, onSelect: () => setRows((c) => c.filter((r) => r.key !== row.key)) },
                    ]}
                  />
                  {extra.has(row.key) && (
                    <div className="size-row-extra">
                      <input className="product-input" aria-label="Own price" inputMode="decimal" placeholder="Own price (GH₵)" value={row.price} onChange={(e) => update(row.key, { price: e.target.value })} />
                      <input className="product-input" aria-label="SKU" placeholder="SKU" value={row.sku} onChange={(e) => update(row.key, { sku: e.target.value })} />
                    </div>
                  )}
                </div>
              ))}
              <button type="button" className="btn btn--link self-start" onClick={() => setRows((c) => [...c, blankRow()])}>
                + Add a size or colour
              </button>
            </fieldset>

            <label className="product-field">
              What Bowa tells buyers
              <textarea rows={3} placeholder="Material, colour, how long delivery takes. Bowa uses this to answer buyers." value={description} maxLength={MAX_ITEM_DESCRIPTION} onChange={(e) => setDescription(e.target.value)} />
            </label>

            <div className="product-visible">
              <div>
                <p className="product-visible-title">Visible to buyers</p>
                <p className="product-visible-note">Hidden products stay in your list, but Bowa won&apos;t offer them.</p>
              </div>
              <button type="button" role="switch" className="switch switch--lg" aria-checked={available} aria-label="Visible to buyers" onClick={() => setAvailable((a) => !a)} />
            </div>
          </div>
        </section>
      </div>

      {error && <Alert variant="danger" inline>{error}</Alert>}

      <footer className="popup-foot">
        {item ? (
          <button type="button" className="btn btn--link product-form-quiet" disabled={busy} onClick={handleDelete}>
            Delete product
          </button>
        ) : (
          <button type="button" className="btn btn--link product-form-quiet" onClick={onClose}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn--primary" disabled={busy || photoBusy}>
          {busy ? 'Saving…' : item ? 'Save changes' : 'Add product'}
        </button>
      </footer>
    </form>
  );
}
