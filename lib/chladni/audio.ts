// The plate's own voice, by modal synthesis.
//
// Each mode is a resonator: a band-pass biquad at fₙ with Q = 1/(2ζ), which is exactly the
// plate's modal damping. The band-pass transfer function is
//   H_bp(iω) = 2ζωₙ·iω / (ωₙ² − ω² + 2iζωₙω),
// so the velocity response of mode n to a force at the drive point, heard at the drive point
// (the driving-point mobility), is
//   iω · φₙ(x₀)² / (ωₙ² − ω² + 2iζωₙω) = H_bp(iω) · φₙ(x₀)² / (2ζωₙ).
// Feeding the drive tone through the bank with those output gains gives the forced response
// (on a resonance, one mode rings out; between resonances, quiet mixtures). When a key is let go,
// the tone stops and every excited mode rings down at its own real frequency and rate e^{−ζωₙt}:
// the inharmonic, bell-like tail is the plate, not an effect. A short strike of noise at key-down
// starts all the modes ringing at once, like a bow catching.
import type { Mode } from "./modes";
import { plate } from "./modes";

const ZETA = plate.dampingRatio;
const ATTACK = 0.12; // s, matches PlateField
const MASTER = 0.16; // modest

type Note = { osc: OscillatorNode; gain: GainNode; strike: AudioBufferSourceNode };

export class PlateVoice {
  readonly ctx: AudioContext;
  private input: GainNode;
  private out: GainNode;
  private notes = new Map<string, Note>();
  private noise: AudioBuffer;

  constructor(modes: Mode[]) {
    const ctx = new AudioContext({ latencyHint: "interactive" });
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.4;
    this.out = ctx.createGain();
    this.out.gain.value = MASTER;
    comp.connect(this.out).connect(ctx.destination);

    this.input = ctx.createGain();
    // Normalise the bank so the loudest mode at resonance has unit gain.
    const weights = modes.map((m) => (m.centre * m.centre) / (2 * ZETA * m.omega));
    const peak = Math.max(...weights);
    modes.forEach((m, k) => {
      // A mode with a node at the drive point has zero weight: it is never heard.
      const w = weights[k] / peak;
      if (w < 1e-6 || m.hz > ctx.sampleRate / 2.2) return;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = m.hz;
      bp.Q.value = 1 / (2 * ZETA);
      const g = ctx.createGain();
      g.gain.value = w;
      this.input.connect(bp).connect(g).connect(comp);
    });

    const len = Math.round(ctx.sampleRate * 0.03);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  }

  resume() {
    return this.ctx.state === "suspended" ? this.ctx.resume() : Promise.resolve();
  }

  start(id: string, hz: number) {
    this.stop(id);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.frequency.value = hz;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.setTargetAtTime(1, t, ATTACK);
    osc.connect(gain).connect(this.input);
    osc.start(t);
    const strike = this.ctx.createBufferSource();
    strike.buffer = this.noise;
    const sg = this.ctx.createGain();
    sg.gain.value = 0.35;
    strike.connect(sg).connect(this.input);
    strike.start(t);
    this.notes.set(id, { osc, gain, strike });
  }

  retune(id: string, hz: number) {
    this.notes.get(id)?.osc.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.03);
  }

  stop(id: string) {
    const n = this.notes.get(id);
    if (!n) return;
    this.notes.delete(id);
    const t = this.ctx.currentTime;
    // Let go of the drive quickly; the resonators carry the natural decay.
    n.gain.gain.cancelScheduledValues(t);
    n.gain.gain.setTargetAtTime(0, t, 0.015);
    n.osc.stop(t + 0.2);
  }

  stopAll() {
    for (const id of [...this.notes.keys()]) this.stop(id);
  }

  close() {
    this.stopAll();
    void this.ctx.close();
  }
}
