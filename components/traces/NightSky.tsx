"use client";

import { useEffect, useRef } from "react";

// The real sky behind Traces at night: a field of faint stars and nine constellations in their true
// shapes and colours. One at a time their figures are drawn in, held, and let go.

type S = [number, number, number, string?]; // x, y (0–1 within the figure), magnitude 0–1, colour

const BLUE = "#cddcff", WHITE = "#f4f6ff", GOLD = "#fff1cf", ORANGE = "#ffc58a", RED = "#ff9a7a";

type Fig = { name: string; at: [number, number]; size: number; stars: S[]; lines: number[][]; m?: [number, number, number] };
/** A figure turned by `deg` about its middle, so it sits in the sky at an angle like a real one. */
function tilt(name: string, at: [number, number], size: number, deg: number, stars: S[], lines: number[][], m?: [number, number, number]): Fig {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  return {
    name, at, size, lines, m,
    stars: stars.map(([x, y, m, col]) => {
      const u = x - 0.3, v = y - 0.5;
      return [0.3 + u * c - v * s, 0.5 + u * s + v * c, m, col] as S;
    }),
  };
}
const SKY: Fig[] = [
  {
    name: "Orion",
    at: [70, 330], size: 140, m: [18, 430, 78],
    stars: [
      [0.08, 0.05, 1, ORANGE], [0.62, 0.1, 0.75, BLUE], [0.36, -0.12, 0.4, BLUE], [0.24, 0.5, 0.65, BLUE],
      [0.32, 0.47, 0.7, BLUE], [0.41, 0.44, 0.62, BLUE], [0.14, 0.95, 0.65, BLUE], [0.7, 0.9, 1, BLUE],
    ],
    lines: [[0, 2, 1], [0, 3], [1, 5], [3, 4, 5], [3, 6], [5, 7]],
  },
  {
    name: "Big Dipper",
    at: [600, 60], size: 210, m: [190, 770, 120],
    stars: [
      [0.92, 0.05, 0.8, ORANGE], [0.93, 0.36, 0.72, WHITE], [0.66, 0.46, 0.65, WHITE], [0.63, 0.2, 0.45, WHITE],
      [0.44, 0.15, 0.82, WHITE], [0.26, 0.11, 0.75, WHITE], [0.04, 0.26, 0.8, BLUE],
    ],
    lines: [[0, 1, 2, 3, 0], [3, 4, 5, 6]],
  },
  {
    name: "Cassiopeia",
    at: [330, 40], size: 130, m: [215, 58, 70],
    stars: [[0, 0.32, 0.62, WHITE], [0.24, 0, 0.75, ORANGE], [0.46, 0.36, 0.72, WHITE], [0.7, 0.12, 0.6, WHITE], [0.98, 0.34, 0.55, BLUE]],
    lines: [[0, 1, 2, 3, 4]],
  },
  {
    name: "Leo",
    at: [420, 492], size: 140,
    stars: [
      [0.08, 0.9, 0.9, BLUE], [0.14, 0.55, 0.75, ORANGE], [0.06, 0.36, 0.45, WHITE], [0.16, 0.16, 0.5, GOLD], [0.3, 0.1, 0.4, WHITE],
      [0.36, 0.62, 0.42, WHITE], [0.66, 0.46, 0.62, WHITE], [0.64, 0.76, 0.55, WHITE], [0.96, 0.68, 0.75, WHITE],
    ],
    lines: [[0, 5, 1, 2, 3, 4], [1, 6, 8, 7, 5], [6, 7]],
  },
  {
    name: "Scorpius",
    at: [130, 40], size: 170,
    stars: [
      [0.02, 0.05, 0.5, BLUE], [0.08, 0.2, 0.65, BLUE], [0.04, 0.38, 0.5, BLUE], [0.24, 0.3, 0.55, WHITE], [0.36, 0.4, 1, RED],
      [0.44, 0.5, 0.5, BLUE], [0.48, 0.66, 0.5, WHITE], [0.56, 0.84, 0.55, WHITE], [0.72, 0.96, 0.55, WHITE],
      [0.9, 0.9, 0.62, BLUE], [0.98, 0.76, 0.75, BLUE],
    ],
    lines: [[0, 1, 2], [1, 3, 4, 5, 6, 7, 8, 9, 10]],
  },
  {
    name: "Gemini",
    at: [880, 40], size: 150,
    stars: [
      [0.14, 0.02, 0.85, WHITE], [0.38, 0, 0.92, ORANGE], [0.12, 0.5, 0.45, WHITE], [0.06, 0.96, 0.55, WHITE],
      [0.42, 0.44, 0.45, WHITE], [0.58, 0.82, 0.6, WHITE],
    ],
    lines: [[0, 2, 3], [1, 4, 5], [0, 1]],
  },
  // Three more, tilted and apart, drawn in their turn like the rest.
  tilt("K", [842, 478], 72, -11, [[0, 0, 0.87, WHITE], [0, 1, 0.75, BLUE], [0.03, 0.5, 0.67, GOLD], [0.56, -0.03, 0.8, WHITE], [0.6, 1, 0.91, BLUE], [0.3, 0.23, 0.5, WHITE], [0.32, 0.77, 0.5, BLUE]], [[0, 2, 1], [3, 5, 2, 6, 4]], [300, 160, 44]),
  // G, not C: the open top end is faint, and the bar turning in at the right is two bright stars.
  tilt("G", [655, 470], 66, 9, [
    [0.55, 0.14, 0.45, WHITE], [0.28, 0, 0.78, GOLD], [0.04, 0.2, 0.62, WHITE], [0, 0.52, 0.78, BLUE], [0.1, 0.86, 0.6, WHITE],
    [0.32, 1, 0.85, ORANGE], [0.56, 0.86, 0.6, WHITE], [0.6, 0.58, 0.9, WHITE], [0.3, 0.58, 0.85, BLUE],
  ], [[0, 1, 2, 3, 4, 5, 6, 7, 8]], [205, 700, 42]),
  tilt("N", [228, 465], 74, -17, [[0, 1, 0.8, BLUE], [0.02, 0, 0.87, WHITE], [0.56, 0.98, 0.7, GOLD], [0.58, 0, 0.83, WHITE], [0.01, 0.5, 0.5, WHITE], [0.29, 0.49, 0.5, BLUE]], [[0, 4, 1, 5, 2, 3]], [40, 690, 44]),
  // Further down the sky, revealed as the page scrolls.
  {
    name: "Cygnus", at: [140, 690], size: 180, m: [40, 930, 120],
    stars: [[0.5, 0, 0.9, WHITE], [0.5, 0.4, 0.7, GOLD], [0.5, 1, 0.65, ORANGE], [0.08, 0.32, 0.62, WHITE], [0.92, 0.46, 0.6, WHITE], [0.3, 0.36, 0.4, WHITE], [0.72, 0.43, 0.4, WHITE]],
    lines: [[0, 1, 2], [3, 5, 1, 6, 4]],
  },
  {
    name: "Lyra", at: [440, 680], size: 80, m: [290, 1000, 60],
    stars: [[0.2, 0, 1, BLUE], [0.42, 0.35, 0.45, WHITE], [0.78, 0.42, 0.5, WHITE], [0.66, 0.98, 0.55, BLUE], [0.3, 0.9, 0.55, WHITE]],
    lines: [[0, 1], [1, 2, 3, 4, 1]],
  },
  {
    name: "Aquila", at: [700, 700], size: 130, m: [50, 1490, 100],
    stars: [[0.5, 0.45, 0.95, WHITE], [0.43, 0.37, 0.55, ORANGE], [0.58, 0.53, 0.5, WHITE], [0.1, 0.08, 0.55, WHITE], [0.92, 0.92, 0.55, WHITE], [0.18, 0.92, 0.5, BLUE]],
    lines: [[3, 1, 0, 2, 4], [0, 5]],
  },
  {
    name: "Taurus", at: [830, 900], size: 140, m: [30, 1200, 100],
    stars: [[0.4, 0.5, 0.95, ORANGE], [0.5, 0.58, 0.5, GOLD], [0.56, 0.46, 0.5, GOLD], [0.62, 0.64, 0.5, WHITE], [0, 0.1, 0.72, BLUE], [0.05, 0.42, 0.6, BLUE],
      [0.92, 0.12, 0.42, BLUE], [0.95, 0.16, 0.38, BLUE], [0.9, 0.18, 0.36, BLUE], [0.97, 0.1, 0.34, BLUE], [0.93, 0.08, 0.32, BLUE], [0.96, 0.21, 0.3, BLUE]],
    lines: [[4, 0, 1, 3], [5, 2, 1]],
  },
  {
    name: "Crux", at: [470, 960], size: 80, m: [250, 1340, 64],
    stars: [[0.5, 0, 0.8, ORANGE], [0.5, 1, 0.95, BLUE], [0.1, 0.45, 0.8, BLUE], [0.86, 0.55, 0.55, WHITE]],
    lines: [[0, 1], [2, 3]],
  },
  {
    name: "Pegasus", at: [110, 960], size: 170,
    stars: [[0, 0, 0.72, WHITE], [1, 0.06, 0.7, ORANGE], [0.98, 0.96, 0.72, WHITE], [0.04, 1, 0.68, BLUE], [1.35, 1.2, 0.6, WHITE]],
    lines: [[0, 1, 2, 3, 0], [2, 4]],
  },
  {
    name: "Ursa Minor", at: [640, 1040], size: 130, m: [220, 1560, 92],
    stars: [[0, 0, 0.85, GOLD], [0.2, 0.15, 0.4, WHITE], [0.38, 0.28, 0.42, WHITE], [0.55, 0.3, 0.45, WHITE], [0.62, 0.56, 0.45, WHITE], [0.92, 0.6, 0.6, WHITE], [0.86, 0.32, 0.85, ORANGE]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 3]],
  },
];

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
const r = rng(2026);
const TINTS = [BLUE, WHITE, WHITE, GOLD, ORANGE];
const FIELD = Array.from({ length: 230 }, () => ({
  x: r() * 1000,
  y: r() * 1200,
  m: Math.pow(r(), 4) * 0.7 + 0.05,
  c: TINTS[Math.floor(r() * TINTS.length)],
  d: r() * 8,
}));

const CYCLE = 48; // seconds for every figure to have had its turn

const FIELD_M = Array.from({ length: 150 }, () => ({ x: r() * 400, y: r() * 1720, m: Math.pow(r(), 4) * 0.6 + 0.05, c: TINTS[Math.floor(r() * TINTS.length)], d: r() * 8 }));

/** One star as a camera sees it: a hard white-hot core tinted at the rim, a soft glow, and for
 *  the bright ones four tapered diffraction spikes fading out. All vector, so it stays sharp at
 *  any zoom. */
function Star({ x, y, rad, m, col, v }: { x: number; y: number; rad: number; m: number; col: string; v: string }) {
  const id = v + (TID[col] ?? "w");
  const L = rad * (5 + m * 9), w = rad * 0.32;
  return (
    <g>
      {m > 0.35 && <circle cx={x} cy={y} r={rad * (3 + m * 3)} fill={`url(#ns-glow-${id})`} opacity={0.35 + m * 0.5} />}
      {m > 0.6 && (
        <g fill={`url(#ns-spike-${id})`} opacity={(m - 0.5) * 1.6}>
          <path d={`M${x - L} ${y}L${x} ${y - w}L${x + L} ${y}L${x} ${y + w}Z`} />
          <path d={`M${x} ${y - L}L${x + w} ${y}L${x} ${y + L}L${x - w} ${y}Z`} />
        </g>
      )}
      <circle cx={x} cy={y} r={rad} fill={`url(#ns-core-${id})`} />
    </g>
  );
}
const TID: Record<string, string> = { [BLUE]: "b", [WHITE]: "w", [GOLD]: "g", [ORANGE]: "o", [RED]: "r" };

export function NightSky({ className, lineClass, starClass, longClass, phone = false }: { className?: string; lineClass?: string; starClass?: string; longClass?: string; phone?: boolean }) {
  const figs = phone ? SKY.filter((f) => f.m).map((f) => ({ ...f, at: [f.m![0], f.m![1]] as [number, number], size: f.m![2] })) : SKY;
  const field = phone ? FIELD_M : FIELD;
  const ref = useRef<SVGSVGElement>(null);
  // Gradient ids must differ between the desk and phone skies: the hidden one's would win.
  const v = phone ? "m" : "d";
  // The sky is twice the window's height and scrolls with the page, a little slower than the
  // content, so its lower half (more constellations) comes into view as you go down.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const place = () => {
      raf = 0;
      // A touch slower than the page, as if far away; never past the sky's bottom edge.
      el.style.transform = `translate3d(0, ${(-Math.min(innerHeight, scrollY * 0.85)).toFixed(1)}px, 0)`;
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(place); };
    place();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <svg ref={ref} className={className} viewBox={phone ? "0 0 400 1720" : "0 0 1000 1200"} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        {Object.entries(TID).map(([col, id]) => (
          <g key={id}>
            <radialGradient id={`ns-core-${v}${id}`}>
              <stop offset="0" stopColor="#fff" />
              <stop offset="0.45" stopColor="#fff" />
              <stop offset="1" stopColor={col} />
            </radialGradient>
            <radialGradient id={`ns-glow-${v}${id}`}>
              <stop offset="0" stopColor={col} stopOpacity="0.55" />
              <stop offset="0.3" stopColor={col} stopOpacity="0.18" />
              <stop offset="1" stopColor={col} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`ns-spike-${v}${id}`}>
              <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
              <stop offset="0.25" stopColor={col} stopOpacity="0.45" />
              <stop offset="1" stopColor={col} stopOpacity="0" />
            </radialGradient>
          </g>
        ))}
      </defs>
      {field.map((f, i) => (
        // Only some stars twinkle: animating hundreds at once makes scrolling heavy.
        <g key={i} className={i % 4 === 0 ? starClass : undefined} style={i % 4 === 0 ? { animationDelay: `${-f.d}s` } : { opacity: 0.6 }}>
          {f.m > 0.3 ? <Star v={v} x={f.x} y={f.y} rad={0.3 + f.m * 0.9} m={f.m * 0.8} col={f.c} /> : <circle cx={f.x} cy={f.y} r={0.3 + f.m * 0.9} fill={f.c} />}
        </g>
      ))}
      {figs.map((c, ci) => {
        const pts = c.stars.map(([x, y]) => [c.at[0] + x * c.size, c.at[1] + y * c.size] as const);
        // On phones, the initials and Orion are already drawn when the page opens and stay up for
        // half the cycle; the rest take the other half.
        const first = phone && ["K", "G", "N", "Orion"].includes(c.name);
        const delay = phone ? (first ? -0.12 * CYCLE : 0.45 * CYCLE) + ci * 0.4 : (ci / figs.length) * CYCLE;
        return (
          <g key={c.name}>
            {c.lines.map((l, li) => (
              <polyline
                key={li}
                className={phone ? `${lineClass} ${longClass ?? ""}` : lineClass}
                points={l.map((k) => pts[k].join(",")).join(" ")}
                pathLength={1}
                style={
                  // K, G and N stay drawn, faintly, so they can always be found; the rest come and go.
                  ["K", "G", "N"].includes(c.name)
                    ? { animation: "none", strokeDashoffset: 0, opacity: 0.38 }
                    : { animationDelay: `${delay + li * 0.6}s`, animationDuration: `${CYCLE}s` }
                }
              />
            ))}
            {c.stars.map(([, , m, col], k) => {
              const [x, y] = pts[k];
              const rad = phone ? 0.45 + m * 1.1 : 0.6 + m * 1.5;
              return (
                <Star v={v} key={k} x={x} y={y} rad={rad} m={m} col={col ?? WHITE} />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
