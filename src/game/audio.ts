import type { WeaponId } from './types';
import { createCinematicBlast, cinematicBlastVolume } from './cinematicBlast';

export const COMBAT_SAMPLES = [
  'rifle.mp3', 'shotgun.mp3', 'smg.mp3', 'minigun.mp3',
  'plasma.ogg', 'explosion.ogg', 'reload.ogg', 'creature-heavy.ogg',
  ...(['metal','creature','wood'] as const).flatMap(kind => [0,1,2].map(i => `${kind}-${i}.ogg`)),
] as const;
type Surface = 'metal' | 'creature' | 'wood';
const SHOT_SAMPLES: Record<WeaponId, string> = {
  rifle:'rifle.mp3', shotgun:'shotgun.mp3', smg:'smg.mp3', minigun:'minigun.mp3', plasma:'plasma.ogg',
};

export class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private blastLayer: AudioBuffer | null = null;
  private soundEnabled = true;
  private musicEnabled = true;
  private droneGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private lastShootTime = -Infinity;
  private lastImpactTime = -Infinity;
  private lastExplosionTime = -Infinity;
  private sampleBank = new Map<string, { buffer: AudioBuffer; level: number }>();
  private sfxGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private master: GainNode | null = null;
  private activeSamples = new Set<AudioBufferSourceNode>();
  private sampleLoad: Promise<void> | null = null;

  private initMixer(ctx: AudioContext) {
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this.soundEnabled ? 1 : 0;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -8;
    this.limiter.knee.value = 12;
    this.limiter.ratio.value = 10;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.13;
    this.master = ctx.createGain();
    this.master.gain.value = 0.87;
    this.sfxGain.connect(this.limiter);
    this.limiter.connect(this.master);
    this.master.connect(ctx.destination);
  }

  private loadCombatSamples(ctx: AudioContext) {
    // Files are tiny, packaged offline; one failed decode never prevents UI or game sounds.
    this.sampleLoad = Promise.allSettled(COMBAT_SAMPLES.map(async name => {
      const res = await fetch(`./sfx/${name}`);
      if (!res.ok) throw new Error(name);
      const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      let peak = 0;
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        for (const v of buffer.getChannelData(ch)) peak = Math.max(peak, Math.abs(v));
      }
      if (this.ctx === ctx && peak > 0.0001) {
        this.sampleBank.set(name, {buffer, level: Math.min(3, 0.9 / peak)});
      }
    })).then(() => {});
  }

  private sample(name: string, volume: number, rate = 1, pan = 0): boolean {
    const loaded = this.sampleBank.get(name);
    if (!loaded) return false;
    return this.playBuffer(loaded.buffer, loaded.level * volume, rate, pan);
  }

  private playBuffer(buffer: AudioBuffer, volume: number, rate = 1, pan = 0): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || !this.soundEnabled) return false;
    // Cap simultaneous voices on a phone; oldest tails yield to current events.
    if (this.activeSamples.size >= 18) {
      const oldest = this.activeSamples.values().next().value;
      if (oldest) { oldest.stop(); this.activeSamples.delete(oldest); }
    }
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    const panner = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    source.connect(gain); gain.connect(panner); panner.connect(this.sfxGain);
    this.activeSamples.add(source);
    source.onended = () => {
      this.activeSamples.delete(source); source.disconnect(); gain.disconnect(); panner.disconnect();
    };
    source.start();
    return true;
  }

  public async combatAudioReady() { await this.sampleLoad; return this.sampleBank.size; }

  public setSettings(sound: boolean, music: boolean) {
    this.soundEnabled = sound;
    if (this.ctx && this.sfxGain) this.sfxGain.gain.setTargetAtTime(sound ? 1 : 0, this.ctx.currentTime, 0.015);
    this.musicEnabled = music;
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(music ? 0.045 : 0, this.ctx.currentTime, 0.2);
    }
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initMixer(this.ctx);
      this.loadCombatSamples(this.ctx);
      this.buildNoiseBuffer();
      this.buildBlastLayer();
      this.startAmbientDrone();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }


  private buildBlastLayer() {
    if (!this.ctx || this.blastLayer) return;
    try {
      const {left, right} = createCinematicBlast(this.ctx.sampleRate);
      const buffer = this.ctx.createBuffer(2, left.length, this.ctx.sampleRate);
      buffer.copyToChannel(left, 0); buffer.copyToChannel(right, 1);
      this.blastLayer = buffer;
    } catch {
      // Unusual devices can still play the recorded sample or the older fallback.
    }
  }

  private startAmbientDrone() {
    if (!this.ctx || this.droneOsc) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.value = 46;
    osc2.frequency.value = 69.3;
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    gain.gain.value = this.musicEnabled ? 0.045 : 0;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.master || this.ctx.destination);
    osc1.start();
    osc2.start();
    this.droneOsc = osc1;
    this.droneOsc2 = osc2;
    this.droneGain = gain;
  }

  public setCombatIntensity(active: boolean) {
    if (!this.ctx || !this.droneGain) return;
    const target = this.musicEnabled ? (active ? 0.065 : 0.032) : 0;
    this.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  public playShot(weaponId: WeaponId) {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShootTime < 0.035) return;
    this.lastShootTime = now;
    // Recorded game SFX: distinct transient/tail, randomized pitch to avoid repetition.
    const volume = weaponId === 'shotgun' ? 0.9 : weaponId === 'minigun' ? 0.72 :
      weaponId === 'smg' ? 0.63 : weaponId === 'plasma' ? 0.78 : 0.82;
    if (this.sample(SHOT_SAMPLES[weaponId], volume, 0.94 + Math.random()*0.12)) return;

    if (weaponId === 'plasma') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.17);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain || this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    // Gunpowder transient noise + low thump
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      if (weaponId === 'shotgun') {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain || this.ctx.destination);
        src.start(now);
        src.stop(now + 0.26);
      } else if (weaponId === 'minigun') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + Math.random() * 220, now);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain || this.ctx.destination);
        src.start(now);
        src.stop(now + 0.085);
      } else if (weaponId === 'smg') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600 + Math.random() * 300, now);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain || this.ctx.destination);
        src.start(now);
        src.stop(now + 0.075);
      } else {
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2100 + Math.random() * 350, now);
        filter.frequency.exponentialRampToValueAtTime(380, now + 0.11);
        gain.gain.setValueAtTime(0.17, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain || this.ctx.destination);
        src.start(now);
        src.stop(now + 0.13);
      }
    }

    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = 'triangle';
    const startFreq = weaponId === 'shotgun' ? 145 : weaponId === 'minigun' ? 115 : 185;
    thump.frequency.setValueAtTime(startFreq, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + (weaponId === 'shotgun' ? 0.16 : 0.07));
    tGain.gain.setValueAtTime(weaponId === 'shotgun' ? 0.24 : 0.12, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    thump.connect(tGain);
    tGain.connect(this.sfxGain || this.ctx.destination);
    thump.start(now);
    thump.stop(now + 0.18);
  }

  public playReload() {
    if (!this.soundEnabled || !this.ctx) return;
    if (this.sample("reload.ogg", 0.48, 0.95 + Math.random()*0.1)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.setValueAtTime(480, now + 0.09);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playExplosion(distance = 0, pan = 0) {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastExplosionTime < 0.065) return;
    this.lastExplosionTime = now;
    const level = cinematicBlastVolume(distance);
    // Preserve the original recording's distinctive impact, now with a soft
    // stereo rumble/air/debris tail. Both use the existing mute and voice cap.
    const rate = .94 + Math.random() * .10;
    const recorded = this.sample('explosion.ogg', .84 * level, rate, pan);
    if (this.blastLayer && this.playBuffer(this.blastLayer, (recorded ? .65 : .94) * level, rate, pan)) return;
    if (recorded) return;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(55, now + 0.72);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.36 * level, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain || this.ctx.destination);
      src.start(now);
      src.stop(now + 0.78);
    }
    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(110, now);
    boom.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    bGain.gain.setValueAtTime(0.34 * level, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    boom.connect(bGain);
    bGain.connect(this.sfxGain || this.ctx.destination);
    boom.start(now);
    boom.stop(now + 0.62);
  }

  public playHit(isKill: boolean, distance = 0, pan = 0) {
    this.playImpact('creature', isKill, distance, pan);
  }

  public playImpact(surface: Surface, heavy = false, distance = 0, pan = 0) {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpactTime < 0.035) return;
    this.lastImpactTime = now;
    const level = (heavy ? 0.72 : 0.55) / (1 + Math.max(distance,0)*0.045);
    const file = heavy && surface === 'creature' ? 'creature-heavy.ogg' :
      `${surface}-${Math.floor(Math.random()*3)}.ogg`;
    if (this.sample(file, level, 0.9 + Math.random()*0.2, pan)) return;
    // Offline-safe fallback is a short broadband thud, never an artificial hit beep.
    if (!this.noiseBuffer || !this.sfxGain) return;
    const src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    src.buffer = this.noiseBuffer;
    filter.type = surface === 'metal' ? 'highpass' : 'lowpass';
    filter.frequency.value = surface === 'metal' ? 1900 : surface === 'wood' ? 1200 : 650;
    gain.gain.setValueAtTime(level*0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(filter); filter.connect(gain); gain.connect(this.sfxGain);
    src.start(now); src.stop(now + 0.14);
  }

  public playPickup() {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.setValueAtTime(860, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPlayerHurt() {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playBossRoar() {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.9);
    osc2.frequency.setValueAtTime(92, now);
    osc2.frequency.exponentialRampToValueAtTime(34, now + 0.95);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.95);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.05);
    osc2.stop(now + 1.05);
  }

  public playUiClick() {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playDash() {
    if (!this.soundEnabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(500, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain || this.ctx.destination);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playMissionComplete() {
    if (!this.soundEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.1;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.sfxGain || this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public dispose() {
    try {
      this.droneOsc?.stop();
      this.droneOsc2?.stop();
      this.ctx?.close();
    } catch {
      // Ignore close errors
    }
    this.ctx = null;
    this.blastLayer = null;
    this.sampleBank.clear(); this.activeSamples.clear();
  }
}
