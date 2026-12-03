// Web Audio API Sound Generator for Ultra-Fast POS & Barcode Scanner
// Zero external files, 0ms latency, works 100% offline

export type BarcodeSoundTone = 'chime' | 'beep' | 'soft' | 'silent';

export interface ScannerSoundConfig {
  enabled: boolean;
  tone: BarcodeSoundTone;
  volume: number; // 0.1 to 1.0
}

class SoundController {
  private audioCtx: AudioContext | null = null;
  private soundEnabled: boolean = true;
  private tone: BarcodeSoundTone = 'chime';
  private volume: number = 0.3;

  constructor() {
    try {
      const stored = localStorage.getItem('pos_sound_enabled');
      this.soundEnabled = stored !== null ? stored === 'true' : true;
      const storedTone = localStorage.getItem('pos_sound_tone') as BarcodeSoundTone;
      if (storedTone) this.tone = storedTone;
      const storedVol = localStorage.getItem('pos_sound_volume');
      if (storedVol) this.volume = parseFloat(storedVol) || 0.3;
    } catch {
      this.soundEnabled = true;
      this.tone = 'chime';
      this.volume = 0.3;
    }
  }

  public isEnabled(): boolean {
    return this.soundEnabled && this.tone !== 'silent';
  }

  public getTone(): BarcodeSoundTone {
    return this.tone;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setTone(tone: BarcodeSoundTone) {
    this.tone = tone;
    try {
      localStorage.setItem('pos_sound_tone', tone);
    } catch {}
    if (tone !== 'silent') {
      this.playBeepSuccess();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0.05, Math.min(1, vol));
    try {
      localStorage.setItem('pos_sound_volume', String(this.volume));
    } catch {}
  }

  public toggleSound(): boolean {
    this.soundEnabled = !this.soundEnabled;
    try {
      localStorage.setItem('pos_sound_enabled', String(this.soundEnabled));
    } catch {}
    if (this.soundEnabled) {
      this.playBeepSuccess();
    }
    return this.soundEnabled;
  }

  private getAudioContext(): AudioContext | null {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  // Barcode scan chime with configurable tone & volume
  public playBeepSuccess() {
    if (!this.soundEnabled || this.tone === 'silent') return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (this.tone === 'beep') {
        // Classic Supermarket 1200Hz Beep
        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, ctx.currentTime);
        gain.gain.setValueAtTime(this.volume * 0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.09);
      } else if (this.tone === 'soft') {
        // Soft Bell 880Hz Ding
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(this.volume * 0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.14);
      } else {
        // High-pitch crisp positive barcode scan chime (1400Hz -> 1800Hz)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + 0.07);
        gain.gain.setValueAtTime(this.volume * 0.6, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.08);
      }
    } catch {}
  }

  // Low warning buzz for not found or expired medicine
  public playBeepError() {
    if (!this.soundEnabled || this.tone === 'silent') return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.setValueAtTime(180, ctx.currentTime + 0.1);

      gain.gain.setValueAtTime(this.volume * 0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.22);
    } catch {}
  }

  // Positive checkout completion chime (pleasant 3-tone arpeggio)
  public playCheckoutSuccess() {
    if (!this.soundEnabled || this.tone === 'silent') return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + (i * 0.08));

        gain.gain.setValueAtTime(this.volume * 0.4, ctx.currentTime + (i * 0.08));
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + (i * 0.08) + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + (i * 0.08));
        osc.stop(ctx.currentTime + (i * 0.08) + 0.15);
      });
    } catch {}
  }
}

export const posSound = new SoundController();
