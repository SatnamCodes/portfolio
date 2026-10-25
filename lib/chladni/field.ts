// The driven plate: modal superposition with viscous modal damping.
//
//   w(x, y, t) = Re[ Σₙ φₙ(x, y) φₙ(x₀, y₀) F / (ωₙ² − ω² + 2iζωₙω) · e^{iωt} ]
//
// Nothing here knows which modes "should" respond. A mode with a node at the drive point has
// φₙ(x₀, y₀) = 0 and drops out of the sum by itself; at a resonance one denominator is ~2ζωₙ² and
// its mode dominates; between resonances several terms of similar size mix. Several held notes
// are separate frequencies, so their fields add in energy (the time average of the cross terms
// vanishes): |w|² = Σ_notes |W_note|².
import type { Mode, ModeSet } from "./modes";
import { plate } from "./modes";

const ZETA = plate.dampingRatio;
// Attack time constant of the shaker (s). The release is the plate's own: each mode rings down
// as e^{−ζωₙt}.
const ATTACK = 0.12;
// After this long the attack is complete to 1 part in 3000 and a held note's field is constant.
const SETTLED = 8 * ATTACK;
// Response below this fraction of a voice's strongest mode is too small to matter; skipping it
// only saves arithmetic.
const NEGLIGIBLE = 1e-4;

export type Voice = {
  id: string;
  hz: number;
  /** The note asked for, e.g. "E3" (a key tuned to a plate mode keeps its own name). */
  label?: string;
  /** performance.now()/1000 at key-down and key-up. */
  on: number;
  off: number | null;
};

type Prepared = {
  hz: number;
  re: Float64Array;
  im: Float64Array;
  mag: Float64Array;
  /** Indices of the modes that respond at all. */
  live: number[];
  /** Steady-state complex field Σ qₙφₙ. */
  wRe: Float32Array;
  wIm: Float32Array;
};

/** Complex modal amplitudes qₙ for a unit-acceleration drive at `hz`. */
export function modalResponse(modes: Mode[], hz: number) {
  const w = 2 * Math.PI * hz;
  // F ∝ ω²: the shaker holds the acceleration amplitude roughly constant across the keyboard, so
  // high and low notes both move the sand. It scales every mode alike and never changes a shape.
  const F = w * w;
  const re = new Float64Array(modes.length);
  const im = new Float64Array(modes.length);
  const mag = new Float64Array(modes.length);
  modes.forEach((md, k) => {
    const a = md.omega * md.omega - w * w;
    const b = 2 * ZETA * md.omega * w;
    const d = a * a + b * b;
    const s = md.centre * F;
    re[k] = (s * a) / d;
    im[k] = (-s * b) / d;
    mag[k] = Math.hypot(re[k], im[k]);
  });
  return { re, im, mag };
}

export class PlateField {
  readonly cells: number;
  readonly grid: number;
  readonly modes: Mode[];
  private prepared = new Map<string, Prepared>();
  /** |w|² accumulator and the 0…1 sand-excitation field uploaded to the sand. */
  readonly a2: Float32Array;
  readonly excitation: Float32Array;
  /** Amplitude at which excitation reaches one half (saturating, like sand on a loud plate). */
  saturation = 50;
  // Scratch buffers for ringing (released) voices, reused every frame.
  private ringRe: Float32Array;
  private ringIm: Float32Array;
  // Once every note is held past its attack the field stops changing; it is then reused as is.
  private steady = { key: "", result: { dominant: -1, peak: 0 } };

  constructor(set: ModeSet) {
    this.grid = set.grid;
    this.modes = set.modes;
    this.cells = set.grid * set.grid;
    this.a2 = new Float32Array(this.cells);
    this.excitation = new Float32Array(this.cells);
    this.ringRe = new Float32Array(this.cells);
    this.ringIm = new Float32Array(this.cells);
  }

  private prepare(v: Voice): Prepared {
    const key = `${v.id}@${v.hz}`;
    const hit = this.prepared.get(key);
    if (hit) return hit;
    const { re, im, mag } = modalResponse(this.modes, v.hz);
    const peak = Math.max(...mag);
    const live = [...mag.keys()].filter((k) => mag[k] > peak * NEGLIGIBLE);
    const wRe = new Float32Array(this.cells);
    const wIm = new Float32Array(this.cells);
    for (const k of live) {
      const s = this.modes[k].shape;
      const r = re[k];
      const i = im[k];
      for (let c = 0; c < this.cells; c++) {
        wRe[c] += r * s[c];
        wIm[c] += i * s[c];
      }
    }
    const p = { hz: v.hz, re, im, mag, live, wRe, wIm };
    this.prepared.set(key, p);
    if (this.prepared.size > 48) this.prepared.delete(this.prepared.keys().next().value!);
    return p;
  }

  /** Attack envelope at time t for a voice, and (if released) the level it was released at. */
  private envelope(v: Voice, t: number) {
    const at = (time: number) => 1 - Math.exp(-Math.max(0, time - v.on) / ATTACK);
    if (v.off === null) return { level: at(t), since: -1 };
    return { level: at(v.off), since: t - v.off };
  }

  /** True when a released voice has rung down to nothing and can be dropped. */
  silent(v: Voice, t: number) {
    if (v.off === null) return false;
    const p = this.prepare(v);
    const since = t - v.off;
    return p.live.every((k) => Math.exp(-ZETA * this.modes[k].omega * since) < 1e-3);
  }

  /**
   * Fill `excitation` for the voices sounding at time t. Returns the index of the mode carrying
   * the most energy (or -1 with nothing sounding), the peak excitation, and whether the field
   * changed since the last call.
   */
  update(voices: Voice[], t: number) {
    const settled = voices.every((v) => v.off === null && t - v.on > SETTLED);
    const key = settled ? voices.map((v) => `${v.id}@${v.hz}`).join("|") : "";
    if (key && key === this.steady.key) return { ...this.steady.result, changed: false };
    const a2 = this.a2;
    a2.fill(0);
    const energy = new Float64Array(this.modes.length);
    for (const v of voices) {
      const p = this.prepare(v);
      const { level, since } = this.envelope(v, t);
      if (since < 0) {
        const g = level * level;
        for (let c = 0; c < this.cells; c++) a2[c] += g * (p.wRe[c] ** 2 + p.wIm[c] ** 2);
        for (const k of p.live) energy[k] += g * p.mag[k] ** 2;
      } else {
        // Released: the drive is gone and each mode decays at its own rate e^{−ζωₙt}.
        const re = this.ringRe.fill(0);
        const im = this.ringIm.fill(0);
        for (const k of p.live) {
          const d = level * Math.exp(-ZETA * this.modes[k].omega * since);
          if (d * p.mag[k] < 1e-6) continue;
          energy[k] += (d * p.mag[k]) ** 2;
          const s = this.modes[k].shape;
          const r = d * p.re[k];
          const i = d * p.im[k];
          for (let c = 0; c < this.cells; c++) {
            re[c] += r * s[c];
            im[c] += i * s[c];
          }
        }
        for (let c = 0; c < this.cells; c++) a2[c] += re[c] ** 2 + im[c] ** 2;
      }
    }
    let peak = 0;
    const sat = this.saturation;
    for (let c = 0; c < this.cells; c++) {
      const a = Math.sqrt(a2[c]);
      const e = a / (a + sat);
      this.excitation[c] = e;
      if (e > peak) peak = e;
    }
    let dominant = -1;
    let best = 0;
    energy.forEach((e, k) => {
      if (e > best) {
        best = e;
        dominant = k;
      }
    });
    this.steady = { key, result: { dominant, peak } };
    return { dominant, peak, changed: true };
  }
}

/** Modes the centre drive can excite at all (|φ(x₀)| clearly above round-off). */
export function drivenModes(modes: Mode[]) {
  const peak = Math.max(...modes.map((m) => Math.abs(m.centre)));
  return modes.filter((m) => Math.abs(m.centre) > peak * 1e-3);
}
