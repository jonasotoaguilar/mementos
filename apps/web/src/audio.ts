/**
 * Original procedural background loop (no bundled or copyrighted audio).
 * Default off, opt-in via the floating toggle or the M keybinding; pauses when the tab is hidden.
 * Licence: original work generated with WebAudio oscillators/noise at runtime (see docs/architecture/audio.md).
 */

export const AUDIO_STORAGE_KEY = "mementos:audio";

export interface AudioPrefs {
  enabled: boolean;
  volume: number;
}

export function loadAudioPrefs(): AudioPrefs {
  if (typeof window === "undefined") return { enabled: false, volume: 0.25 };
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY) ?? "{}") as Partial<AudioPrefs>;
    return {
      enabled: raw.enabled === true,
      volume: typeof raw.volume === "number" ? Math.max(0, Math.min(1, raw.volume)) : 0.25,
    };
  } catch {
    return { enabled: false, volume: 0.25 };
  }
}

export function saveAudioPrefs(prefs: AudioPrefs): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(prefs));
}

/** True when the key event should toggle audio (plain M, no modifiers, outside editable fields). */
export function isAudioToggleKey(
  event: Pick<KeyboardEvent, "key" | "target" | "metaKey" | "ctrlKey" | "altKey" | "repeat">,
): boolean {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.key.toLowerCase() !== "m") return false;
  const target = event.target as HTMLElement | null;
  if (
    target &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
    return false;
  return true;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Original 8-bar jazzy minor loop built from oscillators + noise (no samples). */
export class ProceduralMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private volume: number;

  constructor(volume = 0.25) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(this.volume * 0.5, this.ctx.currentTime, 0.05);
  }

  get playing(): boolean {
    return this.timer !== null;
  }

  async start(): Promise<void> {
    if (this.timer) return;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume * 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
    this.step = 0;
    this.tick();
    this.timer = setInterval(() => this.tick(), 260);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  pause(): void {
    this.stop();
  }

  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === "suspended") await this.ctx.resume();
    await this.start();
  }

  private tick(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    // Bass line in D minor pentatonic (original progression): D2 F2 G2 A2 C3 A2 G2 F2, repeated twice per 16 steps.
    const bassNotes = [73.42, 87.31, 98.0, 110.0, 130.81, 110.0, 98.0, 87.31];
    const step = this.step % 16;
    const bass = bassNotes[Math.floor(step / 2) % bassNotes.length]!;
    if (step % 2 === 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = bass;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + 0.55);
    }
    // Soft chord pad every 8 steps (Dm7 → Gm7).
    if (step % 8 === 0) {
      const chord =
        step % 16 === 0 ? [146.83, 174.61, 220.0, 261.63] : [196.0, 233.08, 293.66, 349.23];
      for (const freq of chord) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.12, now + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
        osc.connect(gain).connect(master);
        osc.start(now);
        osc.stop(now + 2.1);
      }
    }
    // Off-beat hat via filtered noise burst.
    if (step % 2 === 1) {
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = (this.step * 2654435761) >>> 0;
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 1103515245 + 12345) >>> 0;
        data[i] = ((seed / 4294967296) * 2 - 1) * (1 - i / data.length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 6000;
      const gain = ctx.createGain();
      gain.gain.value = 0.18;
      source.connect(filter).connect(gain).connect(master);
      source.start(now);
    }
    // Sparse lead pluck on steps 4 and 12.
    if (step === 4 || step === 12) {
      const lead = step === 4 ? 440.0 : 392.0;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = lead;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.1, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + 0.36);
    }
    this.step += 1;
  }
}
