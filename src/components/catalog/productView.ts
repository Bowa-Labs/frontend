import type { CatalogItem, CatalogVariant } from '@/lib/types';

export function totalStock(item: CatalogItem): number {
  return item.variants.reduce((sum, v) => sum + v.stock, 0);
}

export function mainImage(item: CatalogItem) {
  return item.images.find((i) => i.isPrimary) ?? item.images[0];
}

/** What a stock chip is called: the size, plus the colour when an item comes in several. */
export function chipLabel(item: CatalogItem, variant: CatalogVariant): string {
  const manyColours = new Set(item.variants.map((v) => v.color.toLowerCase())).size > 1;
  const oneSize = variant.size.toLowerCase() === 'one size';
  if (manyColours) return oneSize ? variant.color : `${variant.color} ${variant.size}`;
  return oneSize && item.variants.length === 1 ? variant.color : variant.size;
}
