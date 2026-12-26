'use client';

import { useTheme, type ThemeChoice } from '@/lib/theme';
import { SettingsRow } from './SettingsPanel';

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** Light / Dark / System. System (the default) follows the device's own setting. */
export function AppearanceSection() {
  const [choice, setChoice] = useTheme();
  return (
    <div className="set-card">
      <SettingsRow title="Theme" note="System follows your phone or computer.">
        <div className="theme-switch" role="radiogroup" aria-label="Theme">
          {OPTIONS.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={choice === o.value} onClick={() => setChoice(o.value)}>
              {o.label}
            </button>
          ))}
        </div>
      </SettingsRow>
    </div>
  );
}
