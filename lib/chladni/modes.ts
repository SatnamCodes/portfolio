// The plate's precomputed eigenmodes (scripts/chladni/solve-modes.mjs → public/chladni/), loaded
// on demand: only when the Chladni plate is the visual on show.
import { asset } from "@/lib/base-path";
import plate from "./plate.json";

export { plate };

export type Mode = {
  /** Frequency parameter λ = ωa²√(ρh/D). */
  lambda: number;
  hz: number;
  omega: number;
  /** Beam-function labels: nodal lines across x and across y of the dominant term. */
  m: number;
  n: number;
  /** φ at the drive point, from the continuous Ritz shape (mass-normalised units). */
  centre: number;
  /** Mass-normalised shape, GRID × GRID, row-major, cell-centred. */
  shape: Float32Array;
};

export type ModeSet = { grid: number; modes: Mode[] };

type Meta = {
  grid: number;
  modes: {
    lambda: number;
    hz: number;
    m: number;
    n: number;
    /** Odd parity about x = a/2 and about y = a/2. */
    odd: [number, number];
    centre: number;
    scale: number;
  }[];
};

let pending: Promise<ModeSet> | null = null;

export function loadModes(): Promise<ModeSet> {
  pending ??= (async () => {
    const [meta, bin] = await Promise.all([
      fetch(asset("/chladni/modes.json")).then((r) => {
        if (!r.ok) throw new Error(`modes.json ${r.status}`);
        return r.json() as Promise<Meta>;
      }),
      fetch(asset("/chladni/modes.bin")).then((r) => {
        if (!r.ok) throw new Error(`modes.bin ${r.status}`);
        return r.arrayBuffer();
      }),
    ]);
    const g = meta.grid;
    const q = g / 2;
    const raw = new Int16Array(bin);
    // Each mode is stored as its top-left quadrant; unfold it by the mode's parity about the
    // centre lines (the cell-centred grid mirrors exactly onto itself).
    const modes = meta.modes.map((md, k) => {
      const shape = new Float32Array(g * g);
      const base = k * q * q;
      for (let y = 0; y < g; y++) {
        const fy = y < q ? y : g - 1 - y;
        const sy = y >= q && md.odd[1] ? -1 : 1;
        for (let x = 0; x < g; x++) {
          const fx = x < q ? x : g - 1 - x;
          const sx = x >= q && md.odd[0] ? -1 : 1;
          shape[y * g + x] = sx * sy * raw[base + fy * q + fx] * md.scale;
        }
      }
      return { ...md, omega: 2 * Math.PI * md.hz, shape };
    });
    return { grid: meta.grid, modes };
  })();
  pending.catch(() => (pending = null));
  return pending;
}

// Equal temperament, A4 = 440 Hz. MIDI numbers: C4 = 60.
const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);
export const noteName = (midi: number) => {
  const r = Math.round(midi);
  return `${NAMES[((r % 12) + 12) % 12]}${Math.floor(r / 12) - 1}`;
};
