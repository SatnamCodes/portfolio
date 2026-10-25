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
// Output. public/chladni/modes.json (frequencies, labels, symmetry, quantisation scales) and
// public/chladni/modes.bin (Int16 mode shapes on a GRID×GRID cell-centred grid, row-major, mass
// normalised so ∫∫φ² dξdη = 1 before quantisation).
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
const MODES = flag("modes", 25); // elastic modes shipped
const GRID = flag("grid", 128);

// ---------------------------------------------------------------------------------------------
// Leissa, "Vibration of Plates", NASA SP-160 (1969), §4.3.6, completely free square plate, ν = 0.3:
// λ = ωa²√(ρh/D) for the first elastic modes in ascending order. Degenerate pairs (the odd–even
// symmetry classes of a square) appear twice.
// See scripts/chladni/README.md for the sources of these figures.
export const LEISSA_FREE_SQUARE = [
  13.468, 19.596, 24.27, 34.8, 34.8, 61.093, 61.093, 63.686, 69.27, 77.6, 77.6,
];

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

function beamTables(n) {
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
  // E[p][q][i][k] = ∫ X_i^(p) X_k^(q)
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
        for (let j = 0; j < X.length; j++) s += W[j] * V[p][i][j] * V[q][k][j];
        m[i][k] = s;
      }
    E[`${p}${q}`] = m;
  }
  return { basis, E };
}

// ---------------------------------------------------------------------------------------------
// Cyclic Jacobi for a dense symmetric matrix (row-major Float64Array, size n×n). Returns
// eigenvalues and eigenvectors (columns of V).
function jacobi(A, n) {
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
// Solve one Poisson ratio with n beam functions per direction. Returns modes sorted by λ, rigid
// modes removed, each with its Ritz coefficients over the (i, j) index pairs.
export function solve(nu, n) {
  const { basis, E } = beamTables(n);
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
      for (let e = 0; e < m; e++) {
        const coef = idx.map((ij, r) => ({ ij, a: vectors[r * m + e] }));
        modes.push({ lambda: Math.sqrt(Math.max(0, values[e])), sym: [px, py], coef });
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
  // 1. Convergence and verification at Leissa's ν = 0.3.
  console.log(`Free square plate, Rayleigh–Ritz, ${BASIS}×${BASIS} free-free beam functions\n`);
  const coarse = solve(0.3, BASIS - 6).modes;
  const fine = solve(0.3, BASIS).modes;
  console.log("Verification against Leissa (NASA SP-160, 1969), ν = 0.3, λ = ωa²√(ρh/D):\n");
  console.log("| # | Leissa | This solver | Error | Basis " + `${BASIS - 6}² → ${BASIS}² |`);
  console.log("|---|---|---|---|---|");
  let worst = 0;
  LEISSA_FREE_SQUARE.forEach((ref, k) => {
    const got = fine[k].lambda;
    const err = ((got - ref) / ref) * 100;
    worst = Math.max(worst, Math.abs(err));
    const drift = ((coarse[k].lambda - got) / got) * 100;
    console.log(
      `| ${k + 1} | ${ref.toFixed(3)} | ${got.toFixed(3)} | ${err >= 0 ? "+" : ""}${err.toFixed(2)}% | ${drift.toFixed(3)}% |`,
    );
  });
  console.log(`\nWorst error ${worst.toFixed(2)}%.`);
  if (worst > 2) {
    console.error("✖ A mode is more than 2% from Leissa. Fix the solver; do not ship.");
    process.exit(1);
  }

  // 2. The real plate.
  const { side, thickness: h, youngsModulus: E, density: rho, poisson: nu } = plate;
  const D = (E * h ** 3) / (12 * (1 - nu ** 2));
  const toHz = Math.sqrt(D / (rho * h)) / (2 * Math.PI * side ** 2);
  const { basis, modes } = solve(nu, BASIS);
  const shipped = modes.slice(0, MODES);
  console.log(
    `\nBrass plate: a = ${side * 1000} mm, h = ${h * 1000} mm, D = ${D.toFixed(4)} N·m, f = ${toHz.toFixed(4)} · λ Hz`,
  );
  console.log("| # | λ (ν = " + nu + ") | f (Hz) | (m, n) | symmetry | φ(centre) |");
  console.log("|---|---|---|---|---|---|");
  const meta = [];
  const grids = [];
  const drive = plate.drive;
  shipped.forEach((md, k) => {
    const g = sample(md, basis, GRID);
    // Value at the drive point from the continuous shape, not the grid (the centre falls between
    // cells on an even grid).
    let centre = 0;
    for (const { ij, a } of md.coef)
      centre +=
        a *
        basis[ij[0]].f(drive.x, 0) *
        basis[ij[0]].scale *
        basis[ij[1]].f(drive.y, 0) *
        basis[ij[1]].scale;
    let peak = 0;
    for (const v of g) peak = Math.max(peak, Math.abs(v));
    const lab = label(md);
    const sym = md.sym.map((s) => (s ? "odd" : "even")).join("/");
    const name = lab.pair ? `(${lab.m}, ${lab.n}) ${lab.pair.sign > 0 ? "+" : "−"} (${lab.n}, ${lab.m})` : `(${lab.m}, ${lab.n})`;
    console.log(
      `| ${k + 1} | ${md.lambda.toFixed(3)} | ${(md.lambda * toHz).toFixed(1)} | ${name} | ${sym} | ${centre.toFixed(3)} |`,
    );
    meta.push({
      lambda: +md.lambda.toFixed(4),
      hz: +(md.lambda * toHz).toFixed(3),
      m: lab.m,
      n: lab.n,
      sym: md.sym,
      // Unrounded: modes with a node at the centre come out as ~1e-15 here (exactly 0 by symmetry),
      // and the browser's drive term φ(x₀) uses this number as it is.
      centre,
      scale: peak / 32767,
    });
    grids.push({ g, peak });
  });

  if (CHECK_ONLY) return console.log(`\n--check: nothing written (${Date.now() - t0} ms).`);

  const bin = new Int16Array(GRID * GRID * shipped.length);
  grids.forEach(({ g, peak }, k) => {
    for (let i = 0; i < g.length; i++) bin[k * GRID * GRID + i] = Math.round((g[i] / peak) * 32767);
  });
  const out = path.join(ROOT, "public/chladni");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "modes.bin"), Buffer.from(bin.buffer));
  fs.writeFileSync(
    path.join(out, "modes.json"),
    JSON.stringify(
      {
        generator: "scripts/chladni/solve-modes.mjs",
        basis: BASIS,
        grid: GRID,
        format: "int16, row-major, y down, value = int · scale (mass-normalised: ∫∫φ² dξdη = 1)",
        plate,
        hzPerLambda: toHz,
        modes: meta,
      },
      null,
      1,
    ) + "\n",
  );
  console.log(
    `\nWrote public/chladni/modes.bin (${(bin.byteLength / 1024).toFixed(0)} KB) and modes.json in ${Date.now() - t0} ms.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) run();
