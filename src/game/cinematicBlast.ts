// Original, stylized sound-design layer for the fictional game: a brief texture,
// broad low-end movement, stereo air and fading crackle. Not an acoustic model.
export const BLAST_SECONDS = 2.45;
export type StereoBlast = { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> };

function seededNoise(seed: number) {
  let x = (seed | 0) || 1;
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return ((x >>> 0) / 2147483648) - 1;
  };
}

/** One short, bounded, deterministic SFX buffer, generated once per audio session.
 * Smooth envelopes and a common low layer retain clarity when downmixed to mono.
 * The recording in explosion.ogg supplies the principal impact when available. */
export function createCinematicBlast(sampleRate: number, seed = 0x5eedcafe): StereoBlast {
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000)
    throw new RangeError('Unsupported audio sample rate');
  const frames = Math.ceil(sampleRate * BLAST_SECONDS);
  const left = new Float32Array(frames), right = new Float32Array(frames);
  const noise = seededNoise(seed), dt = 1 / sampleRate;
  const smooth = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz / sampleRate);
  const aLow = smooth(65), aMid = smooth(370), aAir = smooth(1800), aGrain = smooth(10);
  let low = 0, mid = 0, airL = 0, airR = 0, grain = 0, prev = 0, peak = 0;
  for (let i = 0; i < frames; i++) {
    const t = i * dt;
    const n = noise(), nl = noise(), nr = noise();
    low += aLow * (n - low); mid += aMid * (n - mid);
    airL += aAir * (nl - airL); airR += aAir * (nr - airR);
    grain += aGrain * (noise() - grain);
    const attack = Math.min(1, t / .003);
    const fade = Math.min(1, Math.max(0, (BLAST_SECONDS - t) / .12));
    const crack = (n - prev * .45) * Math.exp(-t / .035) * .24;
    prev = n;
    const body = (mid - low) * Math.exp(-t / .26) * 1.19;
    const rumble = low * Math.exp(-t / .57) * 2.6;
    const flutter = Math.min(1.6, Math.max(.18, .75 + grain * 8));
    const airEnvelope = (.18 + .82 * (1 - Math.exp(-t / .075))) * Math.exp(-t / .91) * .39;
    const emberEnvelope = Math.min(1, t / .09) * Math.exp(-t / .94) * .065;
    const common = crack + body + rumble;
    const a = (common + airL * airEnvelope + (nl - airL) * emberEnvelope * flutter) * attack * fade;
    const b = (common + airR * airEnvelope + (nr - airR) * emberEnvelope * flutter) * attack * fade;
    left[i] = a; right[i] = b;
    peak = Math.max(peak, Math.abs(a), Math.abs(b));
  }
  // Gentle headroom for layering with the recorded game impact.
  const scale = .82 / Math.max(.82, peak);
  for (let i = 0; i < frames; i++) { left[i] *= scale; right[i] *= scale; }
  left[0] = right[0] = left[frames-1] = right[frames-1] = 0;
  return { left, right };
}

/** A gentle game-camera distance falloff, not tied to real-world units. */
export function cinematicBlastVolume(distance: number): number {
  return 1 / (1 + Math.max(0, Number.isFinite(distance) ? distance : 0) * .045);
}
