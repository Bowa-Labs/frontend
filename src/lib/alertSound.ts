// The chime that plays when an order arrives or a buyer needs you while Bowa is open. Made with the
// browser's own audio (no sound file to ship). Browsers only let a page make sound after the person
// has touched it once, so the chime is silent until then and the badge and title still show.

const KEY = 'bowa.alertSound';

export function alertSoundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setAlertSoundEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Private mode: the choice just won't be remembered.
  }
}

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

/** Call from a tap or click, so the browser lets later chimes play. */
export function unlockAlertSound(): void {
  void audio()?.resume().catch(() => {});
}

/** The chime for a test alert: plays even if the seller has turned the sound off, since they asked to hear what an alert is like. Call from a tap. */
export async function playTestChime(): Promise<void> {
  await audio()?.resume().catch(() => {});
  playAlertSound();
}

export function playAlertSound(): void {
  const ctx = audio();
  if (!ctx || ctx.state !== 'running') return;
  const start = ctx.currentTime;
  // Two short rising notes.
  [880, 1175].forEach((frequency, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const at = start + i * 0.16;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.25, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.32);
  });
}
