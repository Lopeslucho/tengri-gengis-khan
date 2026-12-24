import type { UserSettings } from '../types/game';

/**
 * Zero-dependency Web Audio API procedural steppe soundscape & grounded SFX.
 * Features Khöömei harmonic drone, Morin Khuur bowed pentatonic phrases,
 * subtle steppe wind, Naccara war drums during battle, and crisp SFX.
 */
class SteppeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private melodyTimer: number | null = null;
  private currentMode: 'menu' | 'campaign' | 'battle' = 'menu';
  private initialized = false;
  private settings: UserSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    volume: 0.48,
    defaultDifficulty: 'noyan',
  };

  // D minor / Mongol steppe pentatonic frequencies (D, F, G, A, C)
  private readonly scale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0];

  public applySettings(s: UserSettings): void {
    this.settings = { ...s };
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(s.volume, this.ctx.currentTime, 0.1);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(s.musicEnabled ? 0.34 : 0, this.ctx.currentTime, 0.25);
    }
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(s.musicEnabled ? (this.currentMode === 'battle' ? 0.08 : 0.05) : 0, this.ctx.currentTime, 0.3);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(s.sfxEnabled ? 0.6 : 0, this.ctx.currentTime, 0.05);
    }
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => undefined);
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.windGain = this.ctx.createGain();

      this.masterGain.gain.value = this.settings.volume;
      this.musicGain.gain.value = this.settings.musicEnabled ? 0.34 : 0;
      this.sfxGain.gain.value = this.settings.sfxEnabled ? 0.6 : 0;
      this.windGain.gain.value = this.settings.musicEnabled ? 0.05 : 0;

      this.musicGain.connect(this.masterGain);
      this.windGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startDroneAndWind();
      this.startPhraseLoop();
      this.initialized = true;
    } catch {
      // Audio unavailable in headless browser or restricted context
    }
  }

  public setMode(mode: 'menu' | 'campaign' | 'battle'): void {
    this.currentMode = mode;
    if (this.windGain && this.ctx && this.settings.musicEnabled) {
      this.windGain.gain.setTargetAtTime(mode === 'battle' ? 0.09 : 0.05, this.ctx.currentTime, 0.4);
    }
  }

  private startDroneAndWind(): void {
    if (!this.ctx || !this.musicGain || !this.windGain) return;
    // Khöömei throat-singing harmonic drone (D2 fundamental + A2 fifth + F#4 harmonic whisper)
    const freqs = [73.42, 110.0, 293.66];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : idx === 1 ? 'triangle' : 'sine';
      osc.frequency.value = f;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = idx === 2 ? 980 : idx === 0 ? 190 : 280;
      filter.Q.value = idx === 2 ? 7 : 2.2;

      const gain = this.ctx.createGain();
      gain.gain.value = idx === 0 ? 0.14 : idx === 1 ? 0.08 : 0.025;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start();
      this.droneOscs.push(osc);
    });

    // Subtle steppe pink-ish wind noise
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.8;

    noise.connect(windFilter);
    windFilter.connect(this.windGain);
    noise.start();
  }

  private startPhraseLoop(): void {
    if (this.melodyTimer !== null) window.clearInterval(this.melodyTimer);
    let step = 0;
    this.melodyTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || !this.settings.musicEnabled || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      // Morin Khuur bowed long tone every few beats
      if (Math.random() < (this.currentMode === 'battle' ? 0.65 : 0.45)) {
        const freq = this.scale[Math.floor(Math.random() * this.scale.length)];
        this.playMorinNote(now, freq, this.currentMode === 'battle' ? 1.8 : 2.9);
      }
      // Solemn war drum pulse in battle
      if (this.currentMode === 'battle' && step % 2 === 0) {
        this.playDrumBeat(now, step % 4 === 0 ? 64 : 52, step % 4 === 0 ? 0.22 : 0.12);
      }
      step++;
    }, 1500);
  }

  private playMorinNote(startTime: number, freq: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.99, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 880;
    filter.Q.value = 2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(0.11, startTime + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.05);
  }

  private playDrumBeat(startTime: number, freq: number, amp: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.4, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, startTime + 0.35);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(amp, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);

    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + 0.45);
  }

  /* ================= SFX ================= */

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playYassaSeal(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playDrumBeat(now, 92, 0.38);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.setValueAtTime(293.66, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  public playWarHorn(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.linearRampToValueAtTime(146.83, now + 0.35);
    osc.frequency.setValueAtTime(146.83, now + 1.1);
    osc.frequency.exponentialRampToValueAtTime(104, now + 1.55);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 1.65);
  }

  public playBowShot(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playWhistlingArrow(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.48);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playTrebuchetFire(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playWallBreach(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    this.playTrebuchetFire();
    this.playWarHorn();
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.5);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.value = 0.25;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playSwordClash(): void {
    if (!this.ctx || !this.sfxGain || !this.settings.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980 + Math.random() * 340, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.08);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const audioEngine = new SteppeAudioEngine();
