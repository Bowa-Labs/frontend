'use client';

import { Suspense, useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCatalog } from '@/lib/useCatalog';
import { sellerMessage } from '@/lib/errorMessage';
import { CATALOG_WARNING } from '@/lib/labels';
import { ProductForm } from '@/components/catalog/ProductForm';
import { ProductList, type ProductViewMode } from '@/components/catalog/ProductList';
import { Page } from '@/components/shell/Page';
import { PageHeader } from '@/components/shell/PageHeader';
import { useShop } from '@/components/shell/ShopProvider';
import { Alert } from '@/components/ui/Alert';
import { Sheet } from '@/components/ui/Sheet';
import { PullToRefresh } from '@/components/ui/PullToRefresh';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { useConfirm } from '@/components/ui/ConfirmProvider';

// List or grid is remembered on this device.
const VIEW_KEY = 'bowa.productsView';
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
const readView = (): ProductViewMode => (localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list');
function setView(view: ProductViewMode) {
  localStorage.setItem(VIEW_KEY, view);
  listeners.forEach((l) => l());
}

const VIEWS: Array<{ key: ProductViewMode; label: string; icon: string }> = [
  { key: 'list', label: 'List view', icon: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01' },
  { key: 'grid', label: 'Grid view', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
];

function ProductsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const confirm = useConfirm();
  const { token } = useShop();
  const { items, warnings, loading, error, refresh } = useCatalog(token);
  const view = useSyncExternalStore(subscribe, readView, () => 'list' as const);
  const [query, setQuery] = useState('');
  const [warningDismissed, setWarningDismissed] = useState(false);
  const dirty = useRef(false);
  const onDirtyChange = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  // The popup follows the URL: ?item=<id> edits a product, ?new=1 adds one.
  const openId = params.get('item');
  const adding = params.get('new') != null;
  const open = items.find((i) => i.id === openId) ?? null;

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => {
    const text = [i.name, i.description, ...i.variants.flatMap((v) => [v.color, v.size, v.sku ?? ''])].join(' ').toLowerCase();
    return terms.every((t) => text.includes(t));
  });

  function close() {
    dirty.current = false;
    router.replace('/catalog', { scroll: false });
  }

  async function requestClose() {
    if (dirty.current) {
      const ok = await confirm({ title: 'Close without saving?', body: "What you've changed will be lost.", confirmLabel: 'Close', cancelLabel: 'Keep editing', tone: 'danger' });
      if (!ok) return;
    }
    close();
  }

  const addButton = (
    <button type="button" className="btn btn--primary" onClick={() => router.push('/catalog?new=1', { scroll: false })}>
      Add product
    </button>
  );

  return (
    <Page width="design">
      <PullToRefresh onRefresh={refresh} />
      <div className="stack">
        <PageHeader title="Products" subtitle="Bowa uses this list to answer buyers and take orders." action={addButton} />

        {error != null && (
          <Alert variant="danger" action={<button className="btn btn--secondary btn--sm" onClick={() => refresh()}>Try again</button>}>
            {sellerMessage(error, 'Could not load your products.')}
          </Alert>
        )}
        {warnings.includes('VISION_CANDIDATE_CAP_EXCEEDED') && !warningDismissed && (
          <Alert variant="warning" flat onDismiss={() => setWarningDismissed(true)}>
            {CATALOG_WARNING.VISION_CANDIDATE_CAP_EXCEEDED}
          </Alert>
        )}

        {loading && items.length === 0 ? (
          <PageSkeleton />
        ) : items.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">No products yet</p>
            <p>Add your first one so Bowa can sell it. You&apos;ll need a clear photo, a price, and the sizes or colours you have.</p>
            {addButton}
          </div>
        ) : (
          <>
            <div className="product-tools">
              <label className="tabs-search">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <input type="search" className="input" aria-label="Search products" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <div className="view-toggle" role="group" aria-label="View">
                {VIEWS.map((v) => (
                  <button key={v.key} type="button" aria-label={v.label} aria-pressed={view === v.key} onClick={() => setView(v.key)}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={v.icon} />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
            {shown.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state-title">No products here.</p>
                <p>Nothing matches that search.</p>
              </div>
            ) : (
              <ProductList items={shown} view={view} onOpen={(item) => router.push(`/catalog?item=${item.id}`, { scroll: false })} />
            )}
          </>
        )}
      </div>

      <Sheet open={adding || open != null} onClose={() => void requestClose()} title={open ? open.name : 'Add product'} wide>
        {(adding || open) && token && (
          <ProductForm
            key={open?.id ?? 'new'}
            token={token}
            item={adding ? null : open}
            onChanged={refresh}
            onDone={close}
            onClose={() => void requestClose()}
            onDirtyChange={onDirtyChange}
          />
        )}
      </Sheet>
    </Page>
  );
}

export default function ProductsPage() {
  // useSearchParams needs a Suspense boundary so the page can still be prerendered.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductsContent />
    </Suspense>
  );
}
