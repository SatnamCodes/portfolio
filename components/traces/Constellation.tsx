"use client";

import { useEffect, useRef, useState } from "react";
import s from "./Constellation.module.css";

// A small patch of night sky, out after dark. Rest the cursor on it (or press and hold) and some of
// its stars join into figures.

type P = [number, number];

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

// Figures as strokes on a small grid (y grows downward).
const LETTERS: P[][][] = [
  [[[0, 0], [0, 6]], [[3, 0], [0, 3.2], [3, 6]]],
  [[[0, 0], [3.4, 0]], [[1.7, 0], [1.7, 6]]],
  [[[0, 6], [0, 0], [3, 6], [3, 0]]],
];

/** An old oak: a broad, lumpy crown, a thick short trunk, two big limbs, roots spreading. */
function oak(seed: number, flip: boolean): P[][] {
  const j = rng(seed);
  const w = (v: number) => v + (j() - 0.5) * 0.5;
  const crown: P[] = [
    [0.2, 3.0], [-0.3, 2.0], [0.3, 1.2], [1.0, 1.3], [1.4, 0.5], [2.4, 0.2], [3.0, 0.6], [3.8, 0.1], [4.9, 0.5],
    [5.3, 1.3], [6.0, 1.6], [6.1, 2.6], [5.4, 3.2], [4.4, 3.0], [3.6, 3.5], [2.4, 3.2], [1.4, 3.5],
  ].map(([x, y]) => [w(x), w(y)] as P);
  const trunk: P[] = [[2.9, 3.3], [2.8, 4.6], [3.0, 5.6]];
  const limbL: P[] = [[2.85, 4.2], [1.4, 3.4], [0.6, 2.4]];
  const limbR: P[] = [[2.9, 4.0], [4.3, 3.2], [5.2, 2.2]];
  const crownLimb: P[] = [[2.9, 3.4], [2.6, 2.0]];
  const roots: P[] = [[1.8, 6.0], [3.0, 5.6], [4.2, 6.1]];
  const lines = [[...crown, crown[0]], trunk, limbL, limbR, crownLimb, roots];
  return flip ? lines.map((l) => l.map(([x, y]) => [5.8 - x, y] as P)) : lines;
}

const F: P[][][] = [...LETTERS, oak(11, false), oak(23, true), oak(37, false), oak(53, true)];
// Where each figure sits (grid units): the letters, a gap, then the four oaks close together.
const AT: P[] = [[0, 0.3], [5, 1.0], [10, 0.5], [16.5, 0.4], [23.4, 0.9], [30.3, 0.2], [37.2, 0.7]];
const U = 7.2;
const PAD = 14;


const strokes = F.map((fig, i) =>
  fig.map((line) => line.map(([x, y]) => [PAD + (AT[i][0] + x) * U, PAD + (AT[i][1] + y) * U] as P)),
);
const figureStars = strokes.flatMap((f) => f.flat());
const W = PAD * 2 + 44 * U, H = PAD * 2 + 7.4 * U;
const r = rng(7);
const decoys: P[] = Array.from({ length: 46 }, () => [r() * W, r() * H]);
const stars = [...figureStars.map((p) => ({ p, f: true })), ...decoys.map((p) => ({ p, f: false }))].map((st, k) => ({
  ...st,
  size: st.f ? 0.9 + ((k * 37) % 10) / 14 : 0.5 + r() * 0.9,
  tw: r() * 6.28,
}));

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
        <g className={s.lines}>
          {strokes.flat().map((line, i) => (
            <polyline key={i} points={line.map((p) => p.join(",")).join(" ")} pathLength={1} />
          ))}
        </g>
        {stars.map(({ p, f, size, tw }, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r={size}
            className={f ? s.star : s.dust}
            style={{ animationDelay: `${-tw}s` }}
          />
        ))}
      </svg>
    </div>
  );
}
