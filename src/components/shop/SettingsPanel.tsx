/** One Settings section: its heading, what it is for, an optional button, then its cards. */
export function SettingsPanel({ title, subtitle, action, children }: { title: string; subtitle: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="set-head">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        {action}
      </header>
      {children}
    </>
  );
}

/** A line in a settings card: what it is, how it stands, and the control for it. */
export function SettingsRow({ title, note, icon, children }: { title: React.ReactNode; note?: React.ReactNode; icon?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="set-row">
      {icon && <span className="set-row-icon">{icon}</span>}
      <div className="set-row-text">
        <p className="set-row-title">{title}</p>
        {note && <p className="set-row-note">{note}</p>}
      </div>
      {children && <div className="set-row-actions">{children}</div>}
    </div>
  );
}
