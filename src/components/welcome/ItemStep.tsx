'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/ToastProvider';
import { NewItemForm } from '@/components/catalog/NewItemForm';
import { StepFooter, StepHeading } from './WizardShell';

export function ItemStep({ token, itemDone, refresh, onNext }: { token: string; itemDone: boolean; refresh: () => Promise<void>; onNext: () => void }) {
  const toast = useToast();
  // A seller coming back to this step with an item already saved shouldn't be made to add another.
  const [addingAnother, setAddingAnother] = useState(false);

  if (itemDone && !addingAnother) {
    return (
      <div className="step step--card">
        <StepHeading title="Your first product is in" />
        <div className="alert alert--success">
          <div className="alert-body">Bowa can already sell it. You can add the rest of your products any time.</div>
        </div>
        <StepFooter>
          <button type="button" className="btn btn--secondary btn--lg" onClick={() => setAddingAnother(true)}>
            Add another product
          </button>
          <button type="button" className="btn btn--primary btn--lg" onClick={onNext}>
            Continue
          </button>
        </StepFooter>
      </div>
    );
  }

  return (
    <div className="step step--card">
      <StepHeading title="Add your first product">Start with a photo. Bowa sells what&apos;s in your list, and matches buyers&apos; screenshots to your photos.</StepHeading>
      <NewItemForm
        token={token}
        submitLabel="Save and continue"
        layout="split"
        onCreated={async ({ name, notes }) => {
          toast({ tone: 'success', text: notes.length > 0 ? `"${name}" added. ${notes.join(' ')}` : `"${name}" is in your products.` });
          await refresh();
          setAddingAnother(false);
          onNext();
        }}
      />
    </div>
  );
}
