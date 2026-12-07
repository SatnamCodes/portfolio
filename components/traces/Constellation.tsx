"use client";

import { useEffect, useRef, useState } from "react";
import s from "./Constellation.module.css";

// A small night landscape, out after dark: a low hill with four old oaks, and a sky above them.
// Rest the cursor on the sky (or press and hold) and three of its figures are drawn in, the way a
// star chart draws them.

type P = [number, number];

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const W = 420, H = 150, HORIZON = 136;

// ---- Sky -------------------------------------------------------------------------------------
// Three figures, stars only at their corners, nudged off a perfect grid like real asterisms.
const FIG: { at: P; s: number; pts: P[]; lines: number[][] }[] = [
  { at: [96, 18], s: 10, pts: [[0, 0], [0, 6], [0.1, 3.1], [3, -0.2], [3.2, 6.1]], lines: [[0, 2, 1], [3, 2, 4]] },
  {
    at: [150, 18], s: 10,
    pts: [[3.3, 0.8], [1.8, 0], [0.4, 1], [-0.1, 3], [0.5, 5.1], [1.8, 6], [3.1, 5.3], [3.4, 3.7], [2, 3.7]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 7, 8]],
  },
  { at: [208, 16], s: 10, pts: [[0, 6.1], [0.1, 0], [3, 5.9], [3.1, -0.1]], lines: [[0, 1, 2, 3]] },
];
const jr = rng(97);
const figStars = FIG.flatMap((f) =>
  f.pts.map(([x, y]) => [f.at[0] + (x + (jr() - 0.5) * 0.35) * f.s, f.at[1] + (y + (jr() - 0.5) * 0.35) * f.s] as P),
);
const figLines: P[][] = [];
{
  let base = 0;
  for (const f of FIG) {
    for (const l of f.lines) figLines.push(l.map((k) => figStars[base + k]));
    base += f.pts.length;
  }
}
// Spectral colours, roughly as stars appear to the eye.
const TINT = ["#cfdcff", "#e8eeff", "#fffaf0", "#fff1d0", "#ffd9a6"];
const sr = rng(41);
const figMag = figStars.map(() => 0.55 + sr() * 0.45);
const field = Array.from({ length: 120 }, () => {
  const y = sr() * (HORIZON - 30);
  return { p: [sr() * W, y] as P, m: Math.pow(sr(), 3) * 0.6 + 0.08, c: TINT[Math.floor(sr() * TINT.length)], tw: sr() * 6 };
});

function Star({ p, m, c, tw, fig }: { p: P; m: number; c: string; tw: number; fig?: boolean }) {
  const r = 0.35 + m * 1.5;
  return (
    <g className={fig ? s.fig : s.field} style={{ animationDelay: `${-tw}s` }}>
      {m > 0.45 && <circle cx={p[0]} cy={p[1]} r={r * 4.5} fill="url(#halo)" opacity={m * 0.7} />}
      {m > 0.75 && (
        <path
          d={`M${p[0] - r * 6} ${p[1]}H${p[0] + r * 6}M${p[0]} ${p[1] - r * 6}V${p[1] + r * 6}`}
          stroke={c}
          strokeWidth="0.35"
          opacity="0.55"
        />
      )}
      <circle cx={p[0]} cy={p[1]} r={r} fill={c} />
    </g>
  );
}

// ---- Oaks --------------------------------------------------------------------------------------
type Oak = { limbs: { a: P; b: P; w: number }[]; leaves: { c: P; r: number }[] };
function growOak(seed: number, x: number, scale: number): Oak {
  const r = rng(seed);
  const limbs: Oak["limbs"] = [];
  const leaves: Oak["leaves"] = [];
  const grow = (p: P, ang: number, len: number, w: number, depth: number) => {
    // Gnarled: each limb kinks once along its length.
    const mid: P = [p[0] + Math.cos(ang + (r() - 0.5) * 0.5) * len * 0.5, p[1] + Math.sin(ang + (r() - 0.5) * 0.5) * len * 0.5];
    const end: P = [mid[0] + Math.cos(ang) * len * 0.5, mid[1] + Math.sin(ang) * len * 0.5];
    limbs.push({ a: p, b: mid, w }, { a: mid, b: end, w: w * 0.85 });
    if (depth === 0) {
      for (let k = 0; k < 6; k++) leaves.push({ c: [end[0] + (r() - 0.5) * 10 * scale, end[1] + (r() - 0.6) * 7 * scale], r: (3 + r() * 3.6) * scale });
      return;
    }
    const n = depth > 3 ? 3 : 2 + (r() < 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      // Old oaks spread wide and low: children lean hard away from vertical.
      const spread = (k / (n - 1 || 1) - 0.5) * (depth > 3 ? 2.2 : 1.5);
      const a = ang + spread + (r() - 0.5) * 0.35;
      const flatten = a < -Math.PI / 2 ? -0.12 : 0.12;
      grow(end, a + flatten, len * (0.7 + r() * 0.12), w * 0.62, depth - 1);
    }
  };
  grow([x, HORIZON + 2], -Math.PI / 2 + (r() - 0.5) * 0.12, 20 * scale, 6.5 * scale, 5);
  return { limbs, leaves };
}
const OAKS = [
  growOak(5, 262, 0.5),
  growOak(19, 302, 0.58),
  growOak(33, 343, 0.47),
  growOak(71, 384, 0.54),
];

export function Constellation() {
  const [lit, setLit] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arm = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setLit(true), 1800); };
  const disarm = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; setLit(false); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <div
      className={s.sky}
      data-lit={lit || undefined}
      aria-hidden="true"
      onPointerEnter={arm}
      onPointerLeave={disarm}
      onPointerDown={arm}
      onPointerUp={(e) => { if (e.pointerType !== "mouse") disarm(); }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
        <defs>
          <radialGradient id="halo">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="skyfade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.55" stopColor="#2a3550" stopOpacity="0" />
            <stop offset="1" stopColor="#2a3550" stopOpacity="0.35" />
          </linearGradient>
          <filter id="canopy" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="3" seed="8" />
            <feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <radialGradient id="mist" cx="50%" cy="100%" r="60%">
            <stop offset="0" stopColor="#c9d2e6" stopOpacity="0.1" />
            <stop offset="1" stopColor="#c9d2e6" stopOpacity="0" />
          </radialGradient>
        </defs>

        {field.map((st, i) => <Star key={i} {...st} />)}

        <g className={s.lines}>
          {figLines.map((l, i) => (
            // Same rhythm as the rest of the sky: drawn in, held, let go, with its own turn.
            <polyline key={i} className={s.figure} points={l.map((p) => p.join(",")).join(" ")} pathLength={1} style={{ animationDuration: "54s", animationDelay: `${27 + i * 0.6}s` }} />
          ))}
        </g>
        {figStars.map((p, i) => (
          <Star key={`f${i}`} p={p} m={figMag[i]} c={TINT[(i * 3) % TINT.length]} tw={i * 0.7} fig />
        ))}

        {/* the hill */}
        <path d={`M232 ${HORIZON + 3} Q260 ${HORIZON - 3} 310 ${HORIZON - 1} T${W - 6} ${HORIZON + 1} Q${W - 2} ${HORIZON + 3} ${W - 8} ${HORIZON + 4}Z`} fill="#0f0c0a" />

        {OAKS.map((oak, i) => (
          <g key={i}>
            {/* moonlight catching the top of the crown, then the crown, then the limbs */}
            <g filter="url(#canopy)" transform="translate(-0.8 -1.2)">
              {oak.leaves.map((l, k) => <circle key={k} cx={l.c[0]} cy={l.c[1]} r={l.r} fill="#56604c" opacity="0.55" />)}
            </g>
            <g filter="url(#canopy)">
              {oak.leaves.map((l, k) => <circle key={k} cx={l.c[0]} cy={l.c[1]} r={l.r} fill="#141811" />)}
            </g>
            {oak.limbs.map((b, k) => (
              <line key={k} x1={b.a[0]} y1={b.a[1]} x2={b.b[0]} y2={b.b[1]} stroke="#110e0b" strokeWidth={b.w} strokeLinecap="round" />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
