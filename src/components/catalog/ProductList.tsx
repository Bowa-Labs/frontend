'use client';

import { formatMoney } from '@/lib/format';
import { PHOTO_PROCESSING } from '@/lib/labels';
import type { CatalogItem } from '@/lib/types';
import { chipLabel, mainImage, totalStock } from './productView';

export type ProductViewMode = 'list' | 'grid';

function Status({ item }: { item: CatalogItem }) {
  if (item.available) return <span className="badge badge--done">Visible</span>;
  return (
    <span className="badge">
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M4 4l16 16M10 5.5c7-1 11 6.5 11 6.5a18 18 0 0 1-3 3.6M6.5 7.5C4.300 9 3 12 3 12s3.500 7 9 7c1.500 0 2.800-.4 4-1" />
      </svg>
      Hidden
    </span>
  );
}

function Photo({ item, className }: { item: CatalogItem; className: string }) {
  const image = mainImage(item);
  return (
    <span className={`${className}${item.available ? '' : ' product-photo--hidden'}`}>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- seller-uploaded R2 URL, not a local/optimizable asset
        <img src={image.url} alt="" loading="lazy" />
      )}
    </span>
  );
}

/** Every product, as a table with stock by size, or as a grid of photos. A click opens the product. */
export function ProductList({ items, view, onOpen }: { items: CatalogItem[]; view: ProductViewMode; onOpen: (item: CatalogItem) => void }) {
  if (view === 'grid') {
    return (
      <ul className="product-grid">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="product-tile" onClick={() => onOpen(item)}>
              <Photo item={item} className="product-tile-photo" />
              <span className="product-tile-body">
                <span className="truncate product-tile-name">{item.name}</span>
                <span className="tabular">{formatMoney(item.basePrice, item.currency)}</span>
                <span className="product-tile-foot">
                  <span className="product-sub">{totalStock(item)} in stock</span>
                  <Status item={item} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section className="product-table" aria-label="Products">
      <div className="product-row product-row--head" aria-hidden="true">
        <span>Product</span>
        <span className="product-price">Price</span>
        <span className="product-chips">Stock by size</span>
        <span>Status</span>
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="product-row" onClick={() => onOpen(item)}>
              <span className="product-main">
                <Photo item={item} className="tile tile--40" />
                <span className="product-main-text">
                  <span className="truncate product-name">{item.name}</span>
                  <span className="product-sub">
                    <span className="product-sub-price">{formatMoney(item.basePrice, item.currency)} · </span>
                    {totalStock(item)} in stock
                    {!item.visionReady && ` · ${PHOTO_PROCESSING.label}`}
                  </span>
                </span>
              </span>
              <span className="product-price tabular">{formatMoney(item.basePrice, item.currency)}</span>
              <span className="product-chips">
                {item.variants.map((v) => (
                  <span key={v._id} className={`stock-chip${v.stock === 0 ? ' stock-chip--out' : ''}`}>
                    <span>{chipLabel(item, v)}</span>
                    <b className="tabular">{v.stock}</b>
                  </span>
                ))}
              </span>
              <span>
                <Status item={item} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
