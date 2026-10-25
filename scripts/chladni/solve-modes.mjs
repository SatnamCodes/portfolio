// Eigenmodes of a thin square plate with all four edges free: the Chladni plate on the homepage.
//
//   npm run chladni:modes            solve, verify against Leissa, write public/chladni/
//   npm run chladni:modes -- --check solve and verify only; write nothing
//
// Model. Kirchhoff–Love plate, D∇⁴w = ρhω²w, D = Eh³/12(1−ν²), edges free (no geometric
// constraint at all; the free-edge moment and shear conditions are natural boundary conditions,
// so the Ritz method satisfies them in the limit without being told).
//
// Method. Rayleigh–Ritz with products of free-free beam functions, w = Σ a_ij X_i(ξ) X_j(η) on the
// unit square (ξ = x/a, η = y/a). X_0 = 1 and X_1 = √3(2ξ−1) are the rigid-body modes; X_k (k ≥ 2)
// are the elastic free-free beam modes, cosh βξ + cos βξ − σ(sinh βξ + sin βξ), with cos β cosh β = 1.
// All are normalised so ∫X_i X_k = δ_ik, which makes the mass matrix the identity. The stiffness
// matrix is the plate strain energy
//   U = D/2a² ∫∫ [w_ξξ² + w_ηη² + 2ν w_ξξ w_ηη + 2(1−ν) w_ξη²] dξ dη
// and its eigenvalues are λ², λ = ωa²√(ρh/D), the frequency parameter Leissa tabulates.
// Beam functions are even (k even) or odd (k odd) about the centre line, so the problem splits
// exactly into four symmetry blocks (even/odd in ξ × even/odd in η), each solved by cyclic Jacobi.
//
// The hyperbolic terms are evaluated in a cancellation-free form, so high-order beam functions
// (β ≈ 60) stay accurate in double precision; without that the basis cannot be enlarged far enough
// to converge.
//
// Verification. Before writing anything the script checks itself at ν = 0.3 against Leissa's
// tables and against an independent Legendre-polynomial Ritz solve, and exits non-zero if either
// disagrees (see scripts/chladni/README.md).
//
// Output. public/chladni/modes.json (frequencies, labels, symmetry, quantisation scales) and
// public/chladni/modes.bin (Int16 mode shapes on a GRID×GRID cell-centred grid, mass normalised so
// ∫∫φ² dξdη = 1; only the top-left quadrant is stored, the mode's parity gives the rest).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const plate = JSON.parse(fs.readFileSync(path.join(ROOT, "lib/chladni/plate.json"), "utf8"));

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : Number(args[i + 1]);
};
const CHECK_ONLY = args.includes("--check");
const BASIS = flag("basis", 22); // beam functions per direction (22 × 22 = 484 terms)
const MODES = flag("modes", 25); // the first elastic modes, all shipped
const DRIVEN = flag("driven", 15); // centre-driven resonances the shipped set must reach
const GRID = flag("grid", 128);

// ---------------------------------------------------------------------------------------------
// Leissa, "Vibration of Plates", NASA SP-160 (1969), §4.3.15 (F-F-F-F), completely free square
// plate, ν = 0.3, λ = ωa²√(ρh/D), by symmetry class. Tables 4.65 (pp. 104–106) and 4.66 (p. 108),
// after ref. 4.113. Read from the scanned pages of the NTRS copy (ntrs.nasa.gov, 19700009156).
// Classes: s/a about the centre lines x = a/2 and y = a/2, then s/a about the diagonals.
// The symmetric–antisymmetric class (sa) comes in degenerate pairs (x ↔ y).
export const LEISSA_FREE_SQUARE = {
  "ss-s": [24.2702, 63.687, 122.4449, 168.4888, 299.9325],
  "ss-a": [19.5961, 65.368, 117.1093, 161.5049, 293.719],
  sa: [34.8011, 61.0932, 105.4634, 131.4697],
  "aa-s": [13.4728, 77.5897, 156.2387, 214.1914, 301.5724],
  "aa-a": [69.502, 173.6954, 204.6527, 294.9247],
};

// Table 4.67 (p. 109), the same class as "aa-s" above, ν = 0.3: rigorous lower bounds and Ritz
// upper bounds [lower, 50 beam-function terms (ref. 4.118), Sigillito's Legendre functions (4.76)].
export const LEISSA_AA_S_BOUNDS = [
  [13.201, 13.473, 13.464],
  [75.735, 77.354, 76.904],
  [147.71, 153.07, 152.8],
  [209.46, 214.62, 213.94],
  [288.72, 299.05, 298.51],
];

// Table 4.65 entries that disagree with both of this script's independent bases by more than 2%.
// They are printed, never edited; the gate accepts them only while the Legendre check disagrees too.
const DISPUTED = {
  "ss-a 65.368":
    "no mode of this class lies between 19.60 and 117.11 in either converged basis; the column's other four entries match to 0.01%",
  "aa-a 173.6954": "no mode of this class lies between 69.27 and 204.14 in either converged basis",
  "aa-s 156.2387": "superseded in Leissa's own Table 4.67: upper bounds 153.07 and 152.80",
};
const LEGENDRE = flag("legendre", 24); // cross-check basis size per direction

// ---------------------------------------------------------------------------------------------
// Free-free beam functions.

// Roots of cos β cosh β = 1, by Newton from the asymptote (2k−1)π/2 (k = 1, 2, …).
function beamRoot(k) {
  let b = ((2 * k + 1) * Math.PI) / 2;
  for (let it = 0; it < 60; it++) {
    // f = cos β − 1/cosh β  (same roots, bounded)
    const f = Math.cos(b) - 1 / Math.cosh(b);
    const df = -Math.sin(b) + Math.tanh(b) / Math.cosh(b);
    const step = f / df;
    b -= step;
    if (Math.abs(step) < 1e-15) break;
  }
  return b;
}

// d-th derivative (d = 0…2) of the k-th basis function, before normalisation.
function makeBasis(k) {
  if (k === 0) return { beta: 0, f: (x, d) => (d === 0 ? 1 : 0) };
  if (k === 1) return { beta: 0, f: (x, d) => (d === 0 ? 2 * x - 1 : d === 1 ? 2 : 0) };
  const b = beamRoot(k - 1);
  const sigma = (Math.cosh(b) - Math.cos(b)) / (Math.sinh(b) - Math.sin(b));
  // cosh βx − σ sinh βx = A e^{βx} + B e^{−βx}, with A = (1−σ)/2 tiny and e^{βx} huge. Rewrite
  // A e^{βx} = (cos β − sin β − e^{−β}) e^{β(x−1)} / (1 − e^{−2β} − 2 sin β e^{−β}).
  const em = Math.exp(-b);
  const aNum = Math.cos(b) - Math.sin(b) - em;
  const aDen = 1 - em * em - 2 * Math.sin(b) * em;
  const B = (1 + sigma) / 2;
  const f = (x, d) => {
    const bd = b ** d;
    const ph = (d * Math.PI) / 2;
    const trig = Math.cos(b * x + ph) - sigma * Math.sin(b * x + ph);
    const hyp = (aNum * Math.exp(b * (x - 1))) / aDen + (d % 2 ? -1 : 1) * B * Math.exp(-b * x);
    return bd * (trig + hyp);
  };
  return { beta: b, f };
}

// Composite Gauss–Legendre on [0, 1].
function quadrature(panels, order = 10) {
  // Nodes/weights on [−1, 1] by Newton on Legendre polynomials.
  const xs = [];
  const ws = [];
  for (let i = 1; i <= order; i++) {
    let x = Math.cos((Math.PI * (i - 0.25)) / (order + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1;
      let p1 = x;
      for (let n = 2; n <= order; n++) [p0, p1] = [p1, ((2 * n - 1) * x * p1 - (n - 1) * p0) / n];
      dp = (order * (x * p1 - p0)) / (x * x - 1);
      const dx = p1 / dp;
      x -= dx;
      if (Math.abs(dx) < 1e-16) break;
    }
    xs.push(x);
    ws.push(2 / ((1 - x * x) * dp * dp));
  }
  const X = [];
  const W = [];
  for (let p = 0; p < panels; p++) {
    for (let i = 0; i < order; i++) {
      X.push((p + (xs[i] + 1) / 2) / panels);
      W.push(ws[i] / 2 / panels);
    }
  }
  return { X, W };
}

export function beamTables(n) {
  const { X, W } = quadrature(Math.max(16, 2 * n));
  const basis = Array.from({ length: n }, (_, k) => makeBasis(k));
  // Values and derivatives at the quadrature nodes.
  const V = [0, 1, 2].map((d) => basis.map((b) => X.map((x) => b.f(x, d))));
  // Normalise so ∫X_k² = 1.
  for (let k = 0; k < n; k++) {
    let s = 0;
    for (let q = 0; q < X.length; q++) s += W[q] * V[0][k][q] ** 2;
    const c = 1 / Math.sqrt(s);
    for (let d = 0; d < 3; d++) for (let q = 0; q < X.length; q++) V[d][k][q] *= c;
    basis[k].scale = c;
  }
  return { basis, E: overlaps(V, W, n) };
}

// E[pq][i][k] = ∫ X_i^(p) X_k^(q), from values V[d][k][node] and quadrature weights.
function overlaps(V, W, n) {
  const E = {};
  for (const [p, q] of [
    [0, 0],
    [2, 2],
    [0, 2],
    [1, 1],
  ]) {
    const m = Array.from({ length: n }, () => new Float64Array(n));
    for (let i = 0; i < n; i++)
      for (let k = 0; k < n; k++) {
        let s = 0;
        for (let j = 0; j < W.length; j++) s += W[j] * V[p][i][j] * V[q][k][j];
        m[i][k] = s;
      }
    E[`${p}${q}`] = m;
  }
  return E;
}

// Independent cross-check basis: Legendre polynomials P_k(2ξ−1), normalised on [0, 1], evaluated by
// their three-term recurrences (stable at any degree). They share the beam functions' parity about
// the centre line (P_k is even for even k), so the same symmetry blocks apply. Never shipped; used
// only to confirm the beam-function spectrum with a different complete basis.
export function legendreTables(n) {
  const { X, W } = quadrature(Math.max(16, 2 * n));
  const V = [0, 1, 2].map(() => Array.from({ length: n }, () => new Float64Array(X.length)));
  X.forEach((x, q) => {
    const t = 2 * x - 1;
    const P = [1, t];
    const dP = [0, 1];
    const ddP = [0, 0];
    for (let k = 1; k < n; k++) {
      P[k + 1] = ((2 * k + 1) * t * P[k] - k * P[k - 1]) / (k + 1);
      dP[k + 1] = dP[k - 1] + (2 * k + 1) * P[k];
      ddP[k + 1] = ddP[k - 1] + (2 * k + 1) * dP[k];
    }
    for (let k = 0; k < n; k++) {
      const c = Math.sqrt(2 * k + 1);
      V[0][k][q] = c * P[k];
      V[1][k][q] = 2 * c * dP[k];
      V[2][k][q] = 4 * c * ddP[k];
    }
  });
  return { basis: null, E: overlaps(V, W, n) };
}

// ---------------------------------------------------------------------------------------------
// Cyclic Jacobi for a dense symmetric matrix (row-major Float64Array, size n×n). Returns
// eigenvalues and eigenvectors (columns of V).
export function jacobi(A, n) {
  const a = Float64Array.from(A);
  const v = new Float64Array(n * n);
  for (let i = 0; i < n; i++) v[i * n + i] = 1;
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    let diag = 0;
    for (let i = 0; i < n; i++) {
      diag += a[i * n + i] ** 2;
      for (let j = i + 1; j < n; j++) off += a[i * n + j] ** 2;
    }
    if (off < 1e-30 * diag) break;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p * n + q];
        if (Math.abs(apq) < 1e-300) continue;
        const app = a[p * n + p];
        const aqq = a[q * n + q];
        const theta = (aqq - app) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k * n + p];
          const akq = a[k * n + q];
          a[k * n + p] = c * akp - s * akq;
          a[k * n + q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p * n + k];
          const aqk = a[q * n + k];
          a[p * n + k] = c * apk - s * aqk;
          a[q * n + k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k * n + p];
          const vkq = v[k * n + q];
          v[k * n + p] = c * vkp - s * vkq;
          v[k * n + q] = s * vkp + c * vkq;
        }
      }
    }
  }
  return { values: Array.from({ length: n }, (_, i) => a[i * n + i]), vectors: v };
}

// ---------------------------------------------------------------------------------------------
// Solve one Poisson ratio with n basis functions per direction (beam functions unless asked for
// the Legendre cross-check). Returns modes sorted by λ, rigid modes removed, each with its Ritz
// coefficients over the (i, j) index pairs and its symmetry class.
export function solve(nu, n, kind = "beam") {
  const { basis, E } = kind === "legendre" ? legendreTables(n) : beamTables(n);
  const modes = [];
  for (const px of [0, 1])
    for (const py of [0, 1]) {
      const idx = [];
      for (let i = px; i < n; i += 2) for (let j = py; j < n; j += 2) idx.push([i, j]);
      const m = idx.length;
      const K = new Float64Array(m * m);
      for (let r = 0; r < m; r++) {
        const [i, j] = idx[r];
        for (let c = r; c < m; c++) {
          const [k, l] = idx[c];
          const val =
            E["22"][i][k] * E["00"][j][l] +
            E["00"][i][k] * E["22"][j][l] +
            nu * (E["02"][i][k] * E["02"][l][j] + E["02"][k][i] * E["02"][j][l]) +
            2 * (1 - nu) * E["11"][i][k] * E["11"][j][l];
          K[r * m + c] = val;
          K[c * m + r] = val;
        }
      }
      const { values, vectors } = jacobi(K, m);
      const where = new Map(idx.map(([i, j], r) => [`${i},${j}`, r]));
      for (let e = 0; e < m; e++) {
        const coef = idx.map((ij, r) => ({ ij, a: vectors[r * m + e] }));
        // Diagonal symmetry (only meaningful when x and y parities agree): Σ a_ij a_ji is +1 for a
        // mode unchanged by x ↔ y and −1 for one that changes sign. Sort-order free labelling.
        let diag = 0;
        if (px === py)
          for (const { ij, a } of coef) diag += a * vectors[where.get(`${ij[1]},${ij[0]}`) * m + e];
        const s = (p) => (p ? "a" : "s");
        const cls = px === py ? `${s(px)}${s(py)}-${diag > 0 ? "s" : "a"}` : "sa";
        modes.push({ lambda: Math.sqrt(Math.max(0, values[e])), sym: [px, py], cls, coef });
      }
    }
  modes.sort((p, q) => p.lambda - q.lambda);
  // Three rigid-body modes (translation, two rotations) sit at λ ≈ 0.
  return { basis, modes: modes.filter((md) => md.lambda > 1) };
}

// The dominant beam-function pair names a mode as (m, n) = numbers of nodal lines across x and y
// for a pure product mode; Leissa uses the same labels. Symmetric combinations of a square plate
// (e.g. (2,0) ± (0,2)) get both members, the larger first.
function label(mode) {
  const sorted = [...mode.coef].sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
  const [first, second] = sorted;
  const [i, j] = first.ij;
  const pair = second && Math.abs(second.a) > 0.6 * Math.abs(first.a) ? second.ij : null;
  const sign = pair ? Math.sign(first.a * second.a) : 0;
  return { m: Math.min(i, j), n: Math.max(i, j), pair: pair && { sign } };
}

// Evaluate a mode on the cell-centred grid. Uses the closed-form basis (not the quadrature table),
// so grid values are exact Ritz shapes.
function sample(mode, basis, grid) {
  const n = basis.length;
  const tab = Array.from({ length: n }, (_, k) =>
    Float64Array.from({ length: grid }, (_, g) => basis[k].f((g + 0.5) / grid, 0) * basis[k].scale),
  );
  const out = new Float64Array(grid * grid);
  for (const { ij, a } of mode.coef) {
    if (Math.abs(a) < 1e-9) continue;
    const [i, j] = ij;
    const xi = tab[i];
    const yj = tab[j];
    for (let y = 0; y < grid; y++) {
      const ay = a * yj[y];
      const row = y * grid;
      for (let x = 0; x < grid; x++) out[row + x] += ay * xi[x];
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
function run() {
  const t0 = Date.now();
  // 1. Verification at Leissa's ν = 0.3.
  console.log(`Free square plate, Rayleigh–Ritz, ${BASIS}×${BASIS} free-free beam functions\n`);
  const beam = solve(0.3, BASIS).modes;
  const coarse = solve(0.3, BASIS - 6).modes;
  const legendre = solve(0.3, LEGENDRE, "legendre").modes;
  // The sa class is doubly degenerate: take every other mode.
  const ofClass = (list, cls) =>
    list.filter((md) => md.cls === cls).filter((_, i) => cls !== "sa" || i % 2 === 0);
  const nearest = (list, cls, ref) =>
    ofClass(list, cls).reduce((b, md) =>
      Math.abs(md.lambda - ref) < Math.abs(b.lambda - ref) ? md : b,
    );
  const pct = (got, ref) => ((got - ref) / ref) * 100;
  const sign = (v) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}%`;
  const failures = [];

  console.log("Leissa (NASA SP-160, 1969) Tables 4.65–4.66, ν = 0.3, λ = ωa²√(ρh/D):\n");
  console.log("| Class | Leissa | Beam functions | Error | Legendre check | Error | Verdict |");
  console.log("|---|---|---|---|---|---|---|");
  const rows = [];
  for (const [cls, refs] of Object.entries(LEISSA_FREE_SQUARE))
    for (const ref of refs) {
      const b = nearest(beam, cls, ref).lambda;
      const l = nearest(legendre, cls, ref).lambda;
      const eb = pct(b, ref);
      const el = pct(l, ref);
      let verdict = "ok";
      if (Math.abs(eb) > 2) {
        // A table value is set aside only when it is listed as disputed AND the independent
        // Legendre basis disagrees with it too. Otherwise the solver is wrong: stop.
        const dispute = DISPUTED[`${cls} ${ref}`];
        if (dispute && Math.abs(el) > 2) verdict = `table entry disputed: ${dispute}`;
        else {
          verdict = "FAIL";
          failures.push(`${cls} ${ref}`);
        }
      }
      rows.push([
        ref,
        `| ${cls} | ${ref} | ${b.toFixed(3)} | ${sign(eb)} | ${l.toFixed(3)} | ${sign(el)} | ${verdict} |`,
      ]);
    }
  rows.sort((p, q) => p[0] - q[0]).forEach(([, r]) => console.log(r));

  console.log(
    "\nLeissa Table 4.67, modes antisymmetric about the axes, symmetric about the diagonals,",
  );
  console.log("ν = 0.3 (bounds by Bazley–Fox–Stadter, ref. 4.118, and Sigillito, ref. 4.76):\n");
  console.log(
    "| k | Lower bound | Upper, 50 beam terms | Upper, Sigillito | Beam functions | Legendre check |",
  );
  console.log("|---|---|---|---|---|---|");
  const aas = ofClass(beam, "aa-s");
  const aasL = ofClass(legendre, "aa-s");
  LEISSA_AA_S_BOUNDS.forEach(([lo, up50, sig], k) => {
    const b = aas[k].lambda;
    if (b < lo * 0.999 || Math.abs(pct(b, up50)) > 2) failures.push(`aa-s bound ${k + 1}`);
    console.log(
      `| ${k + 1} | ${lo} | ${up50} | ${sig} | ${b.toFixed(3)} (${sign(pct(b, up50))} vs 50 terms) | ${aasL[k].lambda.toFixed(3)} |`,
    );
  });

  // Convergence: beam functions against the converged Legendre spectrum, class by class.
  let drift = 0;
  let gap = 0;
  for (const cls of ["ss-s", "ss-a", "sa", "aa-s", "aa-a"]) {
    const [b, c, l] = [beam, coarse, legendre].map((list) => ofClass(list, cls));
    for (let k = 0; k < 6; k++) {
      gap = Math.max(gap, Math.abs(pct(b[k].lambda, l[k].lambda)));
      drift = Math.max(drift, Math.abs(pct(c[k].lambda, b[k].lambda)));
    }
  }
  console.log(
    `\nConvergence: beam ${BASIS - 6}² → ${BASIS}² moves λ by ≤ ${drift.toFixed(3)}%; beam vs converged Legendre (${LEGENDRE}²) ≤ ${gap.toFixed(3)}% over the first six modes of every class.`,
  );
  if (gap > 1) failures.push(`beam vs Legendre ${gap.toFixed(2)}%`);
  if (failures.length) {
    console.error(`\n✖ Verification failed (${failures.join(", ")}). Fix the solver; do not ship.`);
    process.exit(1);
  }

  // 2. The real plate.
  const { side, thickness: h, youngsModulus: E, density: rho, poisson: nu } = plate;
  const D = (E * h ** 3) / (12 * (1 - nu ** 2));
  const toHz = Math.sqrt(D / (rho * h)) / (2 * Math.PI * side ** 2);
  const { basis, modes } = solve(nu, BASIS);
  // φ at the drive point, from the continuous shape (the centre falls between cells on an even
  // grid). Modes with a node there come out as ~1e-16: exactly zero by symmetry, left unrounded.
  const drive = plate.drive;
  const at = (md, x, y) =>
    md.coef.reduce(
      (s, { ij, a }) =>
        s +
        a * basis[ij[0]].f(x, 0) * basis[ij[0]].scale * basis[ij[1]].f(y, 0) * basis[ij[1]].scale,
      0,
    );
  for (const md of modes) md.centre = at(md, drive.x, drive.y);
  const peakCentre = Math.max(...modes.map((md) => Math.abs(md.centre)));
  const isDriven = (md) => Math.abs(md.centre) > 1e-6 * peakCentre;
  // Ship the first MODES modes, plus every further mode the drive can reach up to the DRIVEN-th
  // driven resonance (+1 above it, so the modal sum has a tail beyond the top key). The modes left
  // out above MODES all have φ(x₀) = 0, so they add exactly nothing to the driven response.
  const lastDriven = modes.filter(isDriven)[DRIVEN];
  const shipped = modes.filter(
    (md, k) => k < MODES || (isDriven(md) && md.lambda <= lastDriven.lambda),
  );
  console.log(
    `\nBrass plate: a = ${side * 1000} mm, h = ${h * 1000} mm, D = ${D.toFixed(4)} N·m, f = ${toHz.toFixed(4)} · λ Hz`,
  );
  console.log("| # | Mode | λ (ν = " + nu + ") | f (Hz) | (m, n) | Class | φ(centre) |");
  console.log("|---|---|---|---|---|---|---|");
  const Q = GRID / 2;
  const bin = new Int16Array(Q * Q * shipped.length);
  const meta = shipped.map((md, k) => {
    const g = sample(md, basis, GRID);
    let peak = 0;
    for (const v of g) peak = Math.max(peak, Math.abs(v));
    // Store the top-left quadrant only: the class parities rebuild the rest exactly.
    for (let y = 0; y < Q; y++)
      for (let x = 0; x < Q; x++)
        bin[k * Q * Q + y * Q + x] = Math.round((g[y * GRID + x] / peak) * 32767);
    const lab = label(md);
    const name = lab.pair
      ? `(${lab.m}, ${lab.n}) ${lab.pair.sign > 0 ? "+" : "−"} (${lab.n}, ${lab.m})`
      : `(${lab.m}, ${lab.n})`;
    console.log(
      `| ${k + 1} | ${modes.indexOf(md) + 1} | ${md.lambda.toFixed(3)} | ${(md.lambda * toHz).toFixed(1)} | ${name} | ${md.cls} | ${isDriven(md) ? md.centre.toFixed(3) : "0"} |`,
    );
    return {
      index: modes.indexOf(md) + 1,
      lambda: +md.lambda.toFixed(4),
      hz: +(md.lambda * toHz).toFixed(3),
      m: lab.m,
      n: lab.n,
      // Odd parity about x = a/2 and about y = a/2 (how to unfold the stored quadrant).
      odd: md.sym,
      cls: md.cls,
      centre: md.centre,
      scale: peak / 32767,
    };
  });

  if (CHECK_ONLY) return console.log(`\n--check: nothing written (${Date.now() - t0} ms).`);

  const out = path.join(ROOT, "public/chladni");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "modes.bin"), Buffer.from(bin.buffer));
  fs.writeFileSync(
    path.join(out, "modes.json"),
    JSON.stringify(
      {
        generator: "scripts/chladni/solve-modes.mjs (npm run chladni:modes)",
        method: `Rayleigh–Ritz, ${BASIS}×${BASIS} free-free beam functions`,
        grid: GRID,
        format:
          "modes.bin: per mode, the top-left (grid/2)² quadrant as int16, row-major, y down; value = int · scale. Unfold with odd[0] (x) and odd[1] (y) parity. Shapes are mass-normalised: ∫∫φ² dξdη = 1.",
        plate,
        hzPerLambda: toHz,
        modes: meta,
      },
      null,
      1,
    ) + "\n",
  );
  console.log(
    `\nWrote public/chladni/modes.bin (${(bin.byteLength / 1024).toFixed(0)} KB, ${shipped.length} modes) and modes.json in ${Date.now() - t0} ms.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) run();
