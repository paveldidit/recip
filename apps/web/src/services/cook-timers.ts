/**
 * Cooking timers. Everything is based on absolute timestamps (`endsAt`), never on
 * counting ticks – so the display is correct after the app was in the background.
 */
export interface CookTimer {
  id: string;
  label: string;
  /** Index of the step it belongs to. */
  step: number;
  durationMs: number;
  state: 'running' | 'paused' | 'done';
  /** Epoch ms when it rings (while running). */
  endsAt: number;
  /** Time left while paused. */
  remainingMs: number;
}

export function startTimer(id: string, label: string, step: number, seconds: number, now: number): CookTimer {
  const durationMs = seconds * 1000;
  return { id, label, step, durationMs, state: 'running', endsAt: now + durationMs, remainingMs: durationMs };
}

export function remainingMs(t: CookTimer, now: number): number {
  if (t.state === 'paused') return t.remainingMs;
  if (t.state === 'done') return 0;
  return Math.max(0, t.endsAt - now);
}

export function pauseTimer(t: CookTimer, now: number): CookTimer {
  return t.state === 'running' ? { ...t, state: 'paused', remainingMs: remainingMs(t, now) } : t;
}

export function resumeTimer(t: CookTimer, now: number): CookTimer {
  return t.state === 'paused' ? { ...t, state: 'running', endsAt: now + t.remainingMs } : t;
}

/** Marks running timers whose time is up as done. Returns the same array when nothing changed. */
export function tickTimers(timers: CookTimer[], now: number): { timers: CookTimer[]; finished: CookTimer[] } {
  const finished: CookTimer[] = [];
  let changed = false;
  const next = timers.map((t) => {
    if (t.state === 'running' && now >= t.endsAt) {
      changed = true;
      const d: CookTimer = { ...t, state: 'done', remainingMs: 0 };
      finished.push(d);
      return d;
    }
    return t;
  });
  return { timers: changed ? next : timers, finished };
}

/** "9:05", "1:02:00" */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// ---------- alert (sound + vibration) ----------

let audio: AudioContext | undefined;

/** Must be called from a user gesture once (starting a timer) – browsers block audio otherwise. */
export function primeAudio(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    // iOS 17+: "playback" lets the alarm sound with the ring/silent switch on (U41); older iOS ignores it.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    audio ??= new Ctor();
    void audio.resume();
  } catch {
    /* no audio – vibration/visual alert still work */
  }
}

/** Three short beeps + vibration pattern (where allowed). */
export function alertTimerDone(): void {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  if (!audio) return;
  try {
    const start = audio.currentTime + 0.02;
    for (let i = 0; i < 3; i++) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      const t0 = start + i * 0.45;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.4, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      osc.connect(gain).connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + 0.32);
    }
  } catch {
    /* ignore */
  }
}

export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1);
}
