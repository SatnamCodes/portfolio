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
/**
 * A letter drawn the way a star chart would show it if the sky had one: a bright star at each corner
 * and a chain of fainter ones along every stroke, close enough that the shape reads without lines.
 */
function letter(strokes: [number, number][][], seed: number): [S[], number[][]] {
  let k = seed * 7919;
  const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  const COL = [WHITE, BLUE, GOLD, WHITE, BLUE];
  const stars: S[] = [];
  const lines: number[][] = [];
  const index = (x: number, y: number, m: number) => {
    const found = stars.findIndex(([sx, sy]) => Math.hypot(sx - x, sy - y) < 0.06);
    if (found >= 0) return found;
    stars.push([x, y, m, COL[stars.length % COL.length]]);
    return stars.length - 1;
  };
  for (const st of strokes) {
    const line: number[] = [];
    for (let i = 0; i < st.length - 1; i++) {
      const [x0, y0] = st[i], [x1, y1] = st[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.2));
      for (let j = 0; j < n; j++) {
        const u = j / n;
        const corner = j === 0;
        const jx = corner ? 0 : (rnd() - 0.5) * 0.04, jy = corner ? 0 : (rnd() - 0.5) * 0.04;
        line.push(index(x0 + (x1 - x0) * u + jx, y0 + (y1 - y0) * u + jy, corner ? 0.78 + rnd() * 0.15 : 0.38 + rnd() * 0.18));
      }
    }
    const [xe, ye] = st[st.length - 1];
    line.push(index(xe, ye, 0.8 + rnd() * 0.12));
    lines.push(line);
  }
  return [stars, lines];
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
    at: [380, 400], size: 190,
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
  tilt("K", [790, 140], 62, -11, ...letter([[[0, 0], [0, 1]], [[0.58, -0.02], [0.03, 0.5], [0.6, 1]]], 3), [312, 165, 34]),
  tilt("G", [905, 330], 58, 9, ...letter([[[0.56, 0.12], [0.28, 0], [0.05, 0.18], [0, 0.5], [0.1, 0.85], [0.31, 1], [0.53, 0.88], [0.58, 0.6], [0.33, 0.6]]], 5), [330, 545, 32]),
  tilt("N", [745, 430], 64, -17, ...letter([[[0, 1], [0.02, 0], [0.56, 0.98], [0.58, 0]]], 7), [36, 690, 34]),
];

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
const r = rng(2026);
const TINTS = [BLUE, WHITE, WHITE, GOLD, ORANGE];
const FIELD = Array.from({ length: 110 }, () => ({
  x: r() * 1000,
  y: r() * 600,
  m: Math.pow(r(), 4) * 0.7 + 0.05,
  c: TINTS[Math.floor(r() * TINTS.length)],
  d: r() * 8,
}));

const CYCLE = 48; // seconds for every figure to have had its turn

const FIELD_M = Array.from({ length: 70 }, () => ({ x: r() * 400, y: r() * 860, m: Math.pow(r(), 4) * 0.6 + 0.05, c: TINTS[Math.floor(r() * TINTS.length)], d: r() * 8 }));

export function NightSky({ className, lineClass, starClass, longClass, phone = false }: { className?: string; lineClass?: string; starClass?: string; longClass?: string; phone?: boolean }) {
  const figs = phone ? SKY.filter((f) => f.m).map((f) => ({ ...f, at: [f.m![0], f.m![1]] as [number, number], size: f.m![2] })) : SKY;
  const field = phone ? FIELD_M : FIELD;
  return (
    <svg className={className} viewBox={phone ? "0 0 400 860" : "0 0 1000 600"} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="ns-halo">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {field.map((f, i) => (
        <circle key={i} className={starClass} cx={f.x} cy={f.y} r={0.3 + f.m * 0.9} fill={f.c} style={{ animationDelay: `${-f.d}s` }} />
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
                style={{ animationDelay: `${delay + li * 0.6}s`, animationDuration: `${CYCLE}s` }}
              />
            ))}
            {c.stars.map(([, , m, col], k) => {
              const [x, y] = pts[k];
              const rad = phone ? 0.45 + m * 1.1 : 0.6 + m * 1.5;
              return (
                <g key={k}>
                  {m > 0.45 && <circle cx={x} cy={y} r={rad * 4} fill="url(#ns-halo)" opacity={m * 0.7} />}
                  {m > 0.8 && (
                    <path d={`M${x - rad * 6} ${y}H${x + rad * 6}M${x} ${y - rad * 6}V${y + rad * 6}`} stroke={col ?? WHITE} strokeWidth="0.4" opacity="0.6" />
                  )}
                  <circle cx={x} cy={y} r={rad} fill={col ?? WHITE} />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
