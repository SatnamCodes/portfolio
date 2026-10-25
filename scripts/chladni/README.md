# The Chladni plate

The homepage's second lens (after the prism): a square brass plate with free edges, driven at its
centre by a sinusoidal force, with sand on it. You play it from the keyboard. The patterns, the
sound and the readout all come from one modal model of a real plate, precomputed by
`solve-modes.mjs`.

| Piece | File |
|---|---|
| Plate description (the one config object) | `lib/chladni/plate.json` |
| Offline eigenmode solver and its verification | `scripts/chladni/solve-modes.mjs` (`npm run chladni:modes`) |
| Generated mode data | `public/chladni/modes.json`, `public/chladni/modes.bin` |
| Driven response (modal superposition) | `lib/chladni/field.ts` |
| Sand (WebGL2 transform feedback, Canvas2D fallback) | `lib/chladni/sand.ts` |
| Sound (modal synthesis) | `lib/chladni/audio.ts` |
| Loop, demo, pause/resume | `lib/chladni/engine.ts` |
| The visual and its controls | `components/home/ChladniStage.tsx` |
| The arrow switcher between prism and plate | `components/home/HeroLens.tsx` |

## Physics model

**The plate.** Kirchhoff–Love thin plate, D∇⁴w = ρhω²w, with D = Eh³ / 12(1 − ν²). It's a brass
square, a = 240 mm and h = 1 mm, with E = 100 GPa, ρ = 8500 kg/m³ and ν = 0.34, so D = 9.4226 N·m and
f = 2.9092 · λ Hz, where λ = ωa²√(ρh/D). All four edges are free.

**Eigenmodes.** A free square plate has no closed-form modes. The solver uses Rayleigh–Ritz with
products of free-free beam functions, 22 per direction (484 terms). The basis is the two rigid-body
functions plus the elastic modes cosh βξ + cos βξ − σ(sinh βξ + sin βξ), with cos β cosh β = 1. Each
is normalised so the mass matrix is the identity, and the stiffness matrix is the plate's strain
energy, including the 2ν w_xx w_yy and 2(1 − ν) w_xy² terms. The free-edge moment and shear
conditions are natural boundary conditions, so the Ritz method meets them without imposing them.
The basis functions are even or odd about the centre lines, so the matrix splits exactly into four
symmetry blocks, and each block is solved by cyclic Jacobi. The hyperbolic terms are evaluated in a
cancellation-free form, which keeps high-order beam functions (β ≈ 64) accurate in double precision.

**Driven response.** The plate is forced at its centre (x₀, y₀) and the response is the modal sum

  w(x, y, t) = Re[ Σₙ φₙ(x, y) φₙ(x₀, y₀) F / (ωₙ² − ω² + 2iζωₙω) · e^{iωt} ],  ζ = 0.005,

with no special cases in the code. Every mode antisymmetric about a centre line or a diagonal has
φₙ(x₀, y₀) = 0, so a centre drive reaches only the fully symmetric class: 4 of the first 25 modes
(71, 182, 357 and 488 Hz). Near a resonance one denominator shrinks to 2ζωₙ² and that mode's
pattern dominates. Between resonances several terms of similar size mix and the amplitude is small,
so the sand barely organises. Several held notes are different frequencies, so their fields add in
energy, |w|² = Σ|W_note|², because the cross terms average out over time.

**Sand.** 45,000 grains are updated on the GPU (WebGL2 transform feedback), or 14,000 on the CPU
fallback. Each step, each grain gets a Gaussian kick scaled by the local excitation e plus a drift
down ∇(e²), where e = |w| / (|w| + 50) is a soft saturation of the amplitude. Below e = 0.035 a grain
doesn't move: the plate accelerates it less than gravity does. So grains that reach a nodal line come
to rest there, and every grain freezes when the drive stops. On resonance a pattern emerges at about
1 s and is sharp by 2–3 s.

**Sound.** Each driven mode is a band-pass biquad at fₙ with Q = 1/(2ζ). Since
H_bp = 2ζωₙ·iω / (ωₙ² − ω² + 2iζωₙω), the bank's outputs, weighted by φₙ(x₀)² / (2ζωₙ), give
exactly the plate's velocity response at the drive point. The drive tone (with a 0.12 s attack) and
a 30 ms noise strike at key-down are fed through that bank. When a key is released the tone stops,
and each excited mode rings down at its own frequency and rate e^{−ζωₙt}. That inharmonic tail is
the bell-like part. The master gain is 0.16, after a gentle compressor.

## Verification against Leissa

`npm run chladni:modes` runs this first, at Leissa's ν = 0.3, and writes nothing if it fails.
Reference: A. W. Leissa, *Vibration of Plates*, NASA SP-160 (1969), §4.3.15, Tables 4.65–4.67,
pp. 104–109. The values were read from the scanned pages of the NTRS copy (accession 70N18461).

Modes are compared within their symmetry class, so the check doesn't depend on sort order. In the
class labels, s/a is symmetric/antisymmetric about the two centre lines, then (after the dash) about
the diagonals. The sa class comes in degenerate pairs. "Legendre check" is an independent
Rayleigh–Ritz solve in this script, using normalised Legendre polynomials (24 per direction,
converged: 20 and 28 agree to 0.001).

| Class | Leissa | This solver | Error | Legendre check | Verdict |
|---|---|---|---|---|---|
| aa-s | 13.4728 | 13.472 | −0.00% | 13.468 | ok |
| ss-a | 19.5961 | 19.642 | +0.23% | 19.596 | ok |
| ss-s | 24.2702 | 24.312 | +0.17% | 24.270 | ok |
| sa | 34.8011 | 34.866 | +0.19% | 34.801 | ok |
| sa | 61.0932 | 61.216 | +0.20% | 61.093 | ok |
| ss-s | 63.687 | 63.773 | +0.13% | 63.686 | ok |
| ss-a | 65.368 | none | n/a | none | disputed (below) |
| aa-a | 69.502 | 69.498 | −0.01% | 69.265 | ok |
| aa-s | 77.5897 | 77.340 | −0.32% | 77.172 | ok |
| sa | 105.4634 | 105.649 | +0.18% | 105.460 | ok |
| ss-a | 117.1093 | 117.401 | +0.25% | 117.109 | ok |
| ss-s | 122.4449 | 122.653 | +0.17% | 122.445 | ok |
| sa | 131.4697 | 131.875 | +0.31% | 131.469 | ok |
| aa-s | 156.2387 | 153.060 | −2.03% | 152.845 | disputed (below) |
| ss-a | 161.5049 | 161.858 | +0.22% | 161.505 | ok |
| ss-s | 168.4888 | 168.806 | +0.19% | 168.483 | ok |
| aa-a | 173.6954 | none | n/a | none | disputed (below) |
| aa-a | 204.6527 | 204.912 | +0.13% | 204.141 | ok |
| aa-s | 214.1914 | 214.571 | +0.18% | 213.947 | ok |
| ss-a | 293.719 | 294.477 | +0.26% | 293.717 | ok |
| aa-a | 294.9247 | 292.335 | −0.88% | 291.865 | ok |
| ss-s | 299.9325 | 300.374 | +0.15% | 299.929 | ok |
| aa-s | 301.5724 | 298.999 | −0.85% | 298.518 | ok |

Table 4.67 gives bounds for the aa-s class from later, more careful work. They are the best
reference for that class:

| k | Lower bound | Upper, 50 beam terms (ref. 4.118) | Upper, Sigillito (ref. 4.76) | This solver |
|---|---|---|---|---|
| 1 | 13.201 | 13.473 | 13.464 | 13.472 (−0.00%) |
| 2 | 75.735 | 77.354 | 76.904 | 77.340 (−0.02%) |
| 3 | 147.71 | 153.07 | 152.80 | 153.060 (−0.01%) |
| 4 | 209.46 | 214.62 | 213.94 | 214.571 (−0.02%) |
| 5 | 288.72 | 299.05 | 298.51 | 298.999 (−0.02%) |

**Result.** Every Leissa entry the evidence supports is matched within 0.9%, and the 50-term
bounds to 0.02%. Against the converged Legendre spectrum the shipped beam-function solver is within
0.39% (it converges from above, as Ritz must), and the gap is 0.1–0.3% up to the 18th symmetric
mode. Going from 16² to 22² beam terms moves no eigenvalue by more than 0.1%.

**Three entries of Table 4.65 are not reproduced. Their numbers are left exactly as printed.** The
script sets an entry aside only when the independent Legendre basis disagrees with it too:

- **ss-a 65.368:** neither converged basis has any mode in this class between 19.60 and 117.11. The
  column's other four entries (19.5961, 117.1093, 161.5049, 293.719) match the Legendre solution to
  0.01%.
- **aa-a 173.6954:** likewise, no mode in this class lies between 69.27 and 204.14 in either basis.
- **aa-s 156.2387:** Leissa's own Table 4.67 replaces it with upper bounds of 153.07 and 152.80.
  This solver gets 153.06.

Table 4.65's symmetric column (ss-s) also skips a mode: both bases find one at λ ≈ 281.1 between
the table's 168.49 and 299.93. Sigillito's upper bounds for aa-s modes 1–2 (13.464, 76.904) sit
0.03% and 0.35% below the Legendre values. That is within tolerance, but not explained here.

## Shipped data

`modes.json` and `modes.bin` hold the first 25 elastic modes, as the brief asks. They also hold
every further centre-driven mode up to the 16th symmetric resonance (λ = 1058, 3.08 kHz), which is
37 modes in all. The modes above 25 that are left out all have φₙ(x₀, y₀) = 0, so they add exactly
nothing to the driven response. Shapes are mass-normalised (∫∫φ² dξdη = 1) and sampled on a
128 × 128 cell-centred grid. Each is stored as one Int16 quadrant, and its parity rebuilds the rest
exactly: 296 KB in all, loaded only when the plate is turned to. Int8 would halve that, but at
resonance its rounding noise would sit above the gravity threshold and blur the nodal lines.

## Simplifications

- **Thin plate.** Kirchhoff–Love only: no shear deformation or rotary inertia (h/a = 1/240, so
  this is negligible over the shipped range).
- **Damping.** One modal damping ratio, ζ = 0.005, for every mode. Real brass is often lighter
  damped. With ζ = 0.005, modes above about 1 kHz ring for only tens of milliseconds.
- **The drive.** An ideal point force at the exact centre. The shaker's mass and stiffness are
  ignored. Its force grows as ω² (constant acceleration), so high and low notes both move sand.
  This scales every mode alike and never changes a shape.
- **Modal truncation.** The sum stops at 3.08 kHz, just above the keyboard's top resonance.
- **Sand.** Sand follows the rule in the brief: random kicks plus drift. There is no grain
  dynamics, no grain–grain contact and no air. The soft saturation e = |w| / (|w| + 50) and the
  gravity threshold (0.035) were tuned so a resonant pattern forms in 1–3 s. Grains reflect at the
  edges instead of falling off.
- **Release.** After a key is released, each mode decays at its own rate, but the visual sums them
  as if their phases stayed locked. The audio has no such shortcut, because the resonators really
  do ring at their own frequencies.
- **Sound.** The sound is the velocity at the drive point (driving-point mobility). Radiation
  efficiency, room and listener position are not modelled.
- **Labels.** "Mode (m, n)" names the dominant pair of beam functions (nodal-line counts across x
  and y). For the symmetric combinations of a square, such as (2, 4) + (4, 2), the readout shows
  the smaller index first.
- **Poisson's ratio.** Verification runs at Leissa's ν = 0.3; the shipped plate uses ν = 0.34.

## Keyboard range

A W S E D F T G Y H U J K play one chromatic octave from C, and Z / X shift it. The first 15
centre-driven resonances run from 71 Hz (C♯2) to 2.73 kHz (F7), so the octave shift spans C2–C7.
The keyboard starts on C5–C6, the octave with three resonances (811, 874 and 1003 Hz). "Tune to
resonance" snaps each key to the nearest mode the centre can drive.
