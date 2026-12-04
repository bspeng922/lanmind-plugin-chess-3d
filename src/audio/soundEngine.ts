import type { PieceSymbol } from 'chess.js';

/**
 * Procedural Web Audio synthesizer delivering distinct, tactile acoustics for every
 * chess action (select, weighted piece move, castling, capture, check, promotion,
 * undo, hint, camera sweep, theme transform, and victory/defeat/draw settlement fanfare).
 * Zero external audio files (zero 404s).
 */
class ChessSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playSelect() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540 + (Math.random() - 0.5) * 45, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.045);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playMove(piece: PieceSymbol = 'p') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Heavier pieces sound deeper and fuller
    const weightPitch: Record<PieceSymbol, number> = {
      p: 1.15,
      n: 1.0,
      b: 0.98,
      r: 0.86,
      q: 0.8,
      k: 0.74,
    };
    const pitchScale = weightPitch[piece] ?? 1;
    this.triggerWoodenThock(ctx, 0, pitchScale, 0.22);
  }

  private triggerWoodenThock(ctx: AudioContext, offset: number, pitchScale: number, volume: number) {
    const now = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = (195 + (Math.random() - 0.5) * 18) * pitchScale;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(68 * pitchScale, now + 0.08);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Crisp felt-on-marble click transient
    const bufferSize = Math.floor(ctx.sampleRate * 0.026);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150 * pitchScale;
    filter.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(volume * 0.65, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  public playCastle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Double royal placement + subtle golden fifth shimmer
    this.triggerWoodenThock(ctx, 0, 0.78, 0.23);
    this.triggerWoodenThock(ctx, 0.13, 0.92, 0.21);

    const now = ctx.currentTime + 0.05;
    [392, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.075, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.32);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.34);
    });
  }

  public playCapture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep resonant bass impact
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.16);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(720, now);
    lowpass.frequency.exponentialRampToValueAtTime(150, now + 0.16);
    sGain.gain.setValueAtTime(0.28, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(lowpass).connect(sGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.19);

    // Crisp metallic/porcelain clash overtone
    const clash = ctx.createOscillator();
    const cGain = ctx.createGain();
    clash.type = 'triangle';
    clash.frequency.setValueAtTime(920 + (Math.random() - 0.5) * 90, now);
    clash.frequency.exponentialRampToValueAtTime(240, now + 0.08);
    cGain.gain.setValueAtTime(0.18, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clash.connect(cGain).connect(ctx.destination);
    clash.start(now);
    clash.stop(now + 0.095);
  }

  public playPromotion() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Ascending radiant celesta arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playCheck() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 2 ? 'triangle' : 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(idx === 2 ? 0.08 : 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playUndo() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playHint() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playCameraSwitch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft aerodynamic swoosh using bandpass-filtered noise sweep
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.09);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    filter.Q.value = 2.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  public playThemeSwitch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crystalline material resonance chord
    [440, 659.25, 880].forEach((freq, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playGameOver(outcome: 'victory' | 'defeat' | 'draw') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sequences: Record<'victory' | 'defeat' | 'draw', number[]> = {
      victory: [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66],
      defeat: [392.0, 349.23, 311.13, 261.63, 196.0],
      draw: [440.0, 523.25, 659.25, 523.25],
    };

    const notes = sequences[outcome];
    notes.forEach((freq, i) => {
      const t = now + i * (outcome === 'victory' ? 0.085 : 0.12);
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = outcome === 'victory' ? 'triangle' : 'sine';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      sub.frequency.setValueAtTime(freq * 0.5, t);
      const dur = i === notes.length - 1 ? 0.95 : 0.42;
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      sub.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.04);
      sub.stop(t + dur + 0.04);
    });
  }
}

export const soundEngine = new ChessSoundEngine();
