// The running plate: drive voices → modal field → sand → canvas, one rAF loop that sleeps whenever
// nothing is sounding (the sand is frozen then, so there is nothing to draw).
import { drivenModes, PlateField, type Voice } from "./field";
import type { Mode, ModeSet } from "./modes";
import { createCanvasSand, createWebGLSand, type Sand } from "./sand";

export type Readout = { voice: Voice | null; mode: Mode | null };

const GPU_GRAINS = 45_000;
const CPU_GRAINS = 14_000;
// Silent demonstration before anyone plays: hold each driven resonance, then let it ring out.
const DEMO_HOLD = 6.5;
const DEMO_GAP = 1.6;

export class PlateEngine {
  readonly field: PlateField;
  readonly driven: Mode[];
  private sand: Sand;
  private canvas: HTMLCanvasElement;
  private voices = new Map<string, Voice>();
  private frame = 0;
  private last = 0;
  private active = false;
  private demo: { at: number; index: number } | null = null;
  private readoutKey = "";
  private size = { w: 0, h: 0, dpr: 1 };
  onReadout: (r: Readout) => void = () => {};
  onFallback: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, set: ModeSet) {
    this.canvas = canvas;
    this.field = new PlateField(set);
    this.driven = drivenModes(set.modes);
    const sand =
      createWebGLSand(canvas, set.grid, GPU_GRAINS, () => this.fallBack()) ??
      createCanvasSand(canvas, set.grid, CPU_GRAINS);
    if (!sand) throw new Error("No canvas context");
    this.sand = sand;
  }

  get kind() {
    return this.sand.kind;
  }

  // A lost WebGL context cannot give its canvas a 2D context, so swap in a fresh canvas.
  private fallBack() {
    const fresh = document.createElement("canvas");
    fresh.className = this.canvas.className;
    fresh.setAttribute("aria-hidden", "true");
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
    const sand = createCanvasSand(fresh, this.field.grid, CPU_GRAINS);
    if (!sand) return;
    this.sand = sand;
    this.sand.resize(this.size.w, this.size.h, this.size.dpr);
    this.onFallback();
    this.kick();
  }

  resize(w: number, h: number, dpr: number) {
    this.size = { w, h, dpr };
    this.sand.resize(w, h, dpr);
    this.sand.draw();
  }

  /** Run (in view, tab visible) or pause. Pausing holds every grain exactly where it is. */
  setActive(on: boolean) {
    if (on === this.active) return;
    this.active = on;
    if (on) this.kick();
    else {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  private kick() {
    if (!this.active || this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private now() {
    return performance.now() / 1000;
  }

  noteOn(id: string, hz: number, label?: string) {
    this.stopDemo();
    this.voices.set(id, { id, hz, label, on: this.now(), off: null });
    this.kick();
  }

  retune(id: string, hz: number, label?: string) {
    const v = this.voices.get(id);
    if (v && v.off === null) {
      v.hz = hz;
      v.label = label;
    }
    this.kick();
  }

  noteOff(id: string) {
    const v = this.voices.get(id);
    if (v && v.off === null) {
      // Released voices keep ringing (and moving sand) until the plate falls silent.
      this.voices.delete(id);
      this.voices.set(`${id}~${v.on}`, { ...v, off: this.now() });
    }
    this.kick();
  }

  /** Let go of every note a visitor is holding. The silent demonstration is the engine's own and
   *  simply freezes with the loop when the plate is paused. */
  releaseAll() {
    for (const [id, v] of this.voices) if (v.off === null && id !== "demo") this.noteOff(id);
  }

  scatter() {
    this.sand.scatter();
    this.sand.draw();
    this.kick();
  }

  /** The silent demonstration, until someone plays. */
  startDemo() {
    this.demo = { at: this.now(), index: 0 };
    this.voices.set("demo", { id: "demo", hz: this.demoMode(0).hz, on: this.now(), off: null });
    this.kick();
  }

  private demoMode(i: number) {
    // Skip the lowest driven mode (a broad, simple pattern) and show the richer ones.
    const pool = this.driven.slice(1, 7);
    return pool[i % pool.length];
  }

  private stopDemo() {
    if (!this.demo) return;
    this.demo = null;
    const v = this.voices.get("demo");
    if (v && v.off === null) this.noteOff("demo");
  }

  private stepDemo(t: number) {
    if (!this.demo) return;
    const elapsed = t - this.demo.at;
    const v = this.voices.get("demo");
    if (elapsed > DEMO_HOLD && v && v.off === null) this.noteOff("demo");
    if (elapsed > DEMO_HOLD + DEMO_GAP) {
      this.demo = { at: t, index: this.demo.index + 1 };
      this.voices.set("demo", {
        id: "demo",
        hz: this.demoMode(this.demo.index).hz,
        on: t,
        off: null,
      });
    }
  }

  /**
   * A still, fully formed pattern without animation: drive a mode at resonance, let the sand
   * settle off-screen, draw once. Used for prefers-reduced-motion.
   */
  still(mode: Mode, seconds = 6) {
    const v: Voice = { id: "still", hz: mode.hz, on: -1e9, off: null };
    this.field.update([v], 0);
    this.sand.setField(this.field.excitation);
    const dt = 1 / 60;
    for (let i = 0; i < seconds * 60; i++) this.sand.step(dt);
    this.sand.draw();
    this.emit(v, this.field.update([v], 0).dominant);
  }

  private emit(voice: Voice | null, dominant: number) {
    const mode = dominant >= 0 ? this.field.modes[dominant] : null;
    const key = `${voice?.label}|${voice?.hz.toFixed(1)}|${dominant}`;
    if (key === this.readoutKey) return;
    this.readoutKey = key;
    this.onReadout({ voice, mode });
  }

  private tick = (ms: number) => {
    this.frame = 0;
    const dt = Math.min(1 / 30, Math.max(0, (ms - this.last) / 1000));
    this.last = ms;
    const t = this.now();
    this.stepDemo(t);
    for (const [id, v] of this.voices) if (this.field.silent(v, t)) this.voices.delete(id);
    const voices = [...this.voices.values()];
    const { dominant, peak, changed } = this.field.update(voices, t);
    if (changed) this.sand.setField(this.field.excitation);
    if (peak > 0) this.sand.step(dt);
    this.sand.draw();
    const held = voices.filter((v) => v.off === null).at(-1) ?? null;
    if (held) this.emit(held, dominant);
    // Nothing sounding: the grains are frozen. Sleep until the next note.
    if (voices.length || this.demo) this.frame = requestAnimationFrame(this.tick);
  };

  destroy() {
    cancelAnimationFrame(this.frame);
    this.sand.destroy();
  }
}
