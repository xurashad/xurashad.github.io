// Web Audio API Procedural Acoustics & Space Sonification Engine
// Lazily initialized on first user interaction; zero external audio assets required.

export class UniverseAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private windNode: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private enabled = false;
  private sonificationEnabled = true;
  private lastTickTime = 0;

  private ensureContext(): boolean {
    if (typeof window === "undefined") return false;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return false;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.masterGain.connect(this.ctx.destination);
      if (typeof this.ctx.createMediaStreamDestination === "function") {
        this.mediaDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.mediaDest);
      }

      // Ambient harmonic space sonification pad
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.0;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 420;
      this.droneGain.connect(lp);
      lp.connect(this.masterGain);

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc1.type = "sine";
      this.droneOsc1.frequency.value = 110;
      this.droneOsc1.connect(this.droneGain);
      this.droneOsc1.start();

      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = "triangle";
      this.droneOsc2.frequency.value = 164.81; // Perfect fifth
      this.droneOsc2.connect(this.droneGain);
      this.droneOsc2.start();

      // Atmospheric surface wind noise generator
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
      }
      this.windNode = this.ctx.createBufferSource();
      this.windNode.buffer = buf;
      this.windNode.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = "bandpass";
      this.windFilter.frequency.value = 320;
      this.windFilter.Q.value = 1.4;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.0;
      this.windNode.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windNode.start();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return true;
  }

  public setEnabled(on: boolean, sonification = true): void {
    this.enabled = on;
    this.sonificationEnabled = sonification;
    if (on) {
      this.ensureContext();
    }
    if (this.ctx && this.droneGain && this.windGain) {
      const now = this.ctx.currentTime;
      this.droneGain.gain.setTargetAtTime(on && sonification ? 0.09 : 0, now, 0.25);
      if (!on) {
        this.windGain.gain.setTargetAtTime(0, now, 0.15);
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getAudioStream(): MediaStream | null {
    return this.mediaDest?.stream ?? null;
  }

  public updateTelemetry(opts: {
    gwStrain: number;
    orbitalHarmonyHz: number;
    surfacePressurePa: number;
    inSurfaceCamera: boolean;
    hasPulsar: boolean;
  }): void {
    if (!this.enabled || !this.ctx || !this.droneGain || !this.windGain) return;
    const now = this.ctx.currentTime;

    if (this.sonificationEnabled && this.droneOsc1 && this.droneOsc2) {
      const baseHz = Math.max(55, Math.min(440, opts.orbitalHarmonyHz || 110));
      const chirpBoost = Math.min(600, Math.abs(opts.gwStrain) * 1.4e21);
      this.droneOsc1.frequency.setTargetAtTime(baseHz + chirpBoost, now, 0.12);
      this.droneOsc2.frequency.setTargetAtTime((baseHz + chirpBoost) * 1.498, now, 0.12);
      this.droneGain.gain.setTargetAtTime(0.08 + Math.min(0.14, chirpBoost / 1200), now, 0.15);
    } else {
      this.droneGain.gain.setTargetAtTime(0, now, 0.15);
    }

    // Surface atmospheric propagation: wind loudness & cutoff scale with pressure
    if (opts.inSurfaceCamera && this.windFilter) {
      const atmNorm = Math.min(1, Math.log10(1 + opts.surfacePressurePa / 1000) / 3);
      this.windFilter.frequency.setTargetAtTime(160 + atmNorm * 720, now, 0.2);
      this.windGain.gain.setTargetAtTime(atmNorm * 0.24, now, 0.2);
    } else {
      this.windGain.gain.setTargetAtTime(0, now, 0.2);
    }

    // Subtle pulsar tick every ~0.6s when sonification is active
    if (opts.hasPulsar && this.sonificationEnabled && now - this.lastTickTime > 0.6) {
      this.lastTickTime = now;
      this.playTone(880, 0.03, 0.04, "sine");
    }
  }

  public playImpact(energyScale = 1, atmosphericDensity = 1): void {
    if (!this.enabled || !this.ensureContext() || !this.ctx || !this.masterGain) return;
    // In pure vacuum without sonification, physical sound does not propagate
    if (atmosphericDensity <= 0.001 && !this.sonificationEnabled) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    const startFreq = Math.max(45, Math.min(240, 140 - energyScale * 18));
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = atmosphericDensity > 0.01 ? 520 : 190;

    g.gain.setValueAtTime(Math.min(0.4, 0.18 + energyScale * 0.04), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playLaserPulse(): void {
    if (!this.enabled || !this.ensureContext()) return;
    this.playTone(320, 0.08, 0.06, "triangle");
  }

  public playWormholeChime(): void {
    if (!this.enabled || !this.ensureContext()) return;
    this.playTone(523.25, 0.22, 0.08, "sine");
    setTimeout(() => this.playTone(783.99, 0.28, 0.07, "sine"), 70);
  }

  public playSupernova(isKilonova = false): void {
    if (!this.enabled || !this.ensureContext() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = isKilonova ? "sawtooth" : "triangle";
    sub.frequency.setValueAtTime(isKilonova ? 110 : 75, now);
    sub.frequency.exponentialRampToValueAtTime(18, now + 1.9);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 2.15);
  }

  private playTone(freq: number, durS: number, vol: number, type: OscillatorType): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durS);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durS + 0.02);
  }

  public dispose(): void {
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.windNode?.stop();
      void this.ctx?.close();
    } catch {
      // ignore teardown errors
    }
    this.ctx = null;
  }
}
