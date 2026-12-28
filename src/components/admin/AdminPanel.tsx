'use client';

import { useEffect, type ReactNode } from 'react';

/**
 * The panel every admin action opens on the right: a title, the form, and a footer that says the
 * action is recorded. Closes on Escape or a click on the dimmed page.
 */
export function AdminPanel({
  title,
  intro,
  onClose,
  children,
  actions,
}: {
  title: string;
  intro?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  actions: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="ad-panel-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="ad-panel" role="dialog" aria-modal="true" aria-label={title}>
        <header className="ad-panel-head">
          <div>
            <h2>{title}</h2>
            {intro && <div className="ad-sub">{intro}</div>}
          </div>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div className="ad-panel-body">
          {children}
          <p className="ad-panel-note ad-panel-note--end">Saved to the audit log with your name.</p>
        </div>
        <footer className="ad-panel-foot">
          <div className="ad-panel-actions">{actions}</div>
        </footer>
      </aside>
    </div>
  );
}

/** The reason picker: a plain select with the first reason already chosen, stored on the audit entry. */
export function ReasonSelect({ options, value, onChange, id = 'ad-reason' }: { options: string[]; value: string; onChange: (value: string) => void; id?: string }) {
  return (
    <>
      <label className="ad-label" htmlFor={id}>
        Reason
      </label>
      <select id={id} className="select ad-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </>
  );
}
