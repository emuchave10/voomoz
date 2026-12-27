/**
 * Motor de áudio sintetizado (Web Audio). Não usa ficheiros externos.
 * Silencia-se quando o separador fica oculto.
 */
const ARPEGGIO_HZ = [220, 277.18, 329.63, 440, 329.63, 277.18, 196, 246.94, 293.66, 392, 293.66, 246.94];
const STEP_SEC = 0.42;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = true;
  private entryGatePassed = false;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private nextStepAt = 0;
  private step = 0;

  constructor() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend().catch(() => {});
      else void this.ctx.resume().catch(() => {});
    });
  }

  private context(): AudioContext | null {
    if (!this.entryGatePassed || typeof window === 'undefined' || document.hidden) return null;
    if (!this.ctx) {
      if (!window.AudioContext) return null;
      this.ctx = new window.AudioContext();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private tone(ctx: AudioContext, out: AudioNode, hz: number, at: number, dur: number, vol: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private whoosh(fromHz: number, toHz: number, dur: number) {
    if (!this.enabled) return;
    const ctx = this.context();
    if (!ctx) return;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(fromHz, now);
    filter.frequency.exponentialRampToValueAtTime(toHz, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  private startMusic() {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const ctx = this.context();
    if (!ctx) return;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.5;
    this.musicGain.connect(ctx.destination);
    this.nextStepAt = ctx.currentTime + 0.05;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      this.nextStepAt = Math.max(this.nextStepAt, this.ctx.currentTime);
      while (this.nextStepAt < this.ctx.currentTime + 0.6) {
        const hz = ARPEGGIO_HZ[this.step % ARPEGGIO_HZ.length];
        this.tone(this.ctx, this.musicGain, hz, this.nextStepAt, 0.8, 0.07);
        if (this.step % 6 === 0) this.tone(this.ctx, this.musicGain, hz / 2, this.nextStepAt, 2.2, 0.09);
        this.step += 1;
        this.nextStepAt += STEP_SEC;
      }
    }, 200);
  }

  private stopMusic() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicGain?.disconnect();
    this.musicGain = null;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (enabled) this.startMusic();
    else this.stopMusic();
  }

  public setEntryGatePassed(passed: boolean) {
    this.entryGatePassed = passed;
    if (!passed) this.stopMusic();
  }

  /** Chamado num gesto do utilizador, como exigem os navegadores. */
  public tryUnlockMusic() {
    this.context();
    this.startMusic();
  }

  public playTakeoff() {
    this.whoosh(180, 1400, 1.3);
  }

  public playDeparture() {
    this.whoosh(1800, 160, 0.9);
  }

  public playCashout() {
    if (!this.enabled) return;
    const ctx = this.context();
    if (!ctx) return;
    [659.25, 880, 1174.66].forEach((hz, i) =>
      this.tone(ctx, ctx.destination, hz, ctx.currentTime + i * 0.055, 0.25, 0.09)
    );
  }
}

export const soundEngine = new SoundEngine();
