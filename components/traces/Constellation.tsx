"use client";

import { useEffect, useRef, useState } from "react";
import s from "./Constellation.module.css";

// A small patch of night sky, out after dark. Rest the cursor on it (or press and hold) and some of
// its stars join into figures.

type P = [number, number];
// Figures as strokes on a 3.4 × 6 grid.
const F: P[][][] = [
  [[[0, 0], [0, 6]], [[3, 0], [0, 3.2], [3, 6]]],
  [[[0, 0], [3.4, 0]], [[1.7, 0], [1.7, 6]]],
  [[[0, 6], [0, 0], [3, 6], [3, 0]]],
  [[[0, 6], [0, 0], [1.7, 3], [3.4, 0], [3.4, 6]]],
  [[[0, 6], [0, 0], [2.4, 0], [3.1, 1.3], [2.4, 2.7], [0, 2.7]]],
  [[[0, 6], [0, 0], [1.7, 3], [3.4, 0], [3.4, 6]]],
  [[[0, 0], [0, 6], [2, 6], [3.2, 4.5], [3.2, 1.5], [2, 0], [0, 0]]],
];
// Where each figure sits (grid units), in three groups with gaps between.
const AT: P[] = [[0, 0], [5, 1.2], [10, 0.4], [17, 2.4], [22, 2], [28.4, 0.8], [33.4, 1.6]];
const U = 7.2;
const PAD = 14;

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const strokes = F.map((fig, i) =>
  fig.map((line) => line.map(([x, y]) => [PAD + (AT[i][0] + x) * U, PAD + (AT[i][1] + y) * U] as P)),
);
const figureStars = strokes.flatMap((f) => f.flat());
const W = PAD * 2 + 37 * U, H = PAD * 2 + 9 * U;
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
