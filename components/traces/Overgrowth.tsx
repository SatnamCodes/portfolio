import { Caterpillar } from "./Gear";

// Vines that have grown over the drive while nobody was running it: woody stems climbing from below,
// over the sprocket's face and through the bracket, with leaves, tendrils, jasmine and buds.
// Drawn in the assembly's own box (360 × 420; the sprocket's axle at 158,210).

type Pt = [number, number];
type Curve = [Pt, Pt, Pt, Pt];

const at = ([a, b, c, d]: Curve, t: number): Pt => {
  const u = 1 - t;
  return [
    u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
  ];
};
const tangent = (c: Curve, t: number) => {
  const p = at(c, Math.max(0, t - 0.01)), q = at(c, Math.min(1, t + 0.01));
  return Math.atan2(q[1] - p[1], q[0] - p[0]);
};
const d = ([a, b, c, e]: Curve) => `M${a} C${b} ${c} ${e}`;

// Each stem: a chain of curves, a thickness at the root, and how leafy it is.
const STEMS: { curves: Curve[]; w: number; leaves: number; flowers: number[] }[] = [
  {
    // Up from the floor, across the sprocket's lower web, over the hub and up to the idler.
    curves: [
      [[40, 440], [30, 380], [70, 330], [110, 300]],
      [[110, 300], [160, 266], [210, 250], [196, 196]],
      [[196, 196], [184, 150], [250, 120], [300, 70]],
      [[300, 70], [330, 40], [352, 30], [372, -10]],
    ],
    w: 6,
    leaves: 52,
    flowers: [0.38, 0.62, 0.9],
  },
  {
    // Along the bracket, then draped over the sprocket's top teeth and hanging down the front.
    curves: [
      [[180, 440], [190, 400], [150, 370], [158, 330]],
      [[158, 330], [168, 270], [130, 220], [118, 150]],
      [[118, 150], [108, 96], [150, 60], [120, 40]],
      [[120, 40], [96, 24], [60, 50], [52, 96]],
    ],
    w: 5,
    leaves: 44,
    flowers: [0.55, 0.97],
  },
  {
    // A stray stem crossing the sprocket's face from the bracket.
    curves: [
      [[158, 330], [100, 320], [60, 260], [70, 210]],
      [[70, 210], [80, 160], [40, 120], [20, 130]],
    ],
    w: 3.6,
    leaves: 26,
    flowers: [0.5, 0.85],
  },
  {
    // A thin runner round the pinion.
    curves: [
      [[300, 440], [250, 420], [250, 380], [262, 352]],
      [[262, 352], [276, 318], [330, 300], [350, 330]],
    ],
    w: 3.2,
    leaves: 22,
    flowers: [0.8],
  },
];

function Leaf({ p, a, s, k }: { p: Pt; a: number; s: number; k: number }) {
  const dark = k % 3 === 0;
  return (
    <g transform={`translate(${p[0]} ${p[1]}) rotate(${(a * 180) / Math.PI})`}>
      <path
        d={`M0 0 Q${4 * s} ${-5 * s} ${11 * s} ${-1 * s} Q${5 * s} ${3 * s} 0 0Z`}
        fill={dark ? "#4f6e33" : "#6f9445"}
        stroke="#34481f"
        strokeWidth="0.4"
      />
      <path d={`M0.5 0 L${9 * s} ${-0.8 * s}`} stroke="#c6d79a" strokeOpacity="0.5" strokeWidth="0.35" />
    </g>
  );
}

function Jasmine({ p, r }: { p: Pt; r: number }) {
  return (
    <g transform={`translate(${p[0]} ${p[1]})`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <ellipse key={i} cx="0" cy={-r * 0.6} rx={r * 0.28} ry={r * 0.62} transform={`rotate(${i * 72 + 12})`} fill="#fffdf6" stroke="#cfc5b4" strokeWidth="0.4" />
      ))}
      <circle r={r * 0.17} fill="#e3b94e" />
    </g>
  );
}

export function Overgrowth({ className }: { className?: string }) {
  let k = 0;
  return (
    <svg className={className} viewBox="0 -20 380 470" width="380" height="470" aria-hidden="true">
      <defs>
        <linearGradient id="stem" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#5b4a2e" />
          <stop offset="0.45" stopColor="#5e6b33" />
          <stop offset="1" stopColor="#6f8f45" />
        </linearGradient>
      </defs>
      {STEMS.map((stem, si) => (
        <g key={si}>
          {stem.curves.map((c, ci) => {
            const w = stem.w * (1 - ci / (stem.curves.length + 0.6));
            return (
              <g key={ci}>
                {/* shadow on the metal, then the stem, then a highlight along its top */}
                <path d={d(c)} fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth={w + 1.5} strokeLinecap="round" transform="translate(2 3)" />
                <path d={d(c)} fill="none" stroke="url(#stem)" strokeWidth={w} strokeLinecap="round" />
                <path d={d(c)} fill="none" stroke="#d7e3a6" strokeOpacity="0.25" strokeWidth={w * 0.25} strokeLinecap="round" transform="translate(-0.6 -0.6)" />
              </g>
            );
          })}
          {/* Leaves in alternate pairs along the stem, smaller towards the tip. */}
          {Array.from({ length: stem.leaves }, (_, i) => {
            const T = (i + 0.5) / stem.leaves;
            const ci = Math.min(stem.curves.length - 1, Math.floor(T * stem.curves.length));
            const t = T * stem.curves.length - ci;
            const c = stem.curves[ci];
            const side = i % 2 ? 1 : -1;
            if (i % 5 === 4) return null;
            return <Leaf key={i} k={k++} p={at(c, t)} a={tangent(c, t) + side * 1.05} s={1.9 - T * 0.7} />;
          })}
          {/* Tendrils curling off the stem. */}
          {[0.3, 0.7].map((T, i) => {
            const ci = Math.min(stem.curves.length - 1, Math.floor(T * stem.curves.length));
            const p = at(stem.curves[ci], T * stem.curves.length - ci);
            return (
              <path
                key={`t${i}`}
                d={`M${p[0]} ${p[1]} q8 -2 10 -10 q1 -6 -4 -6 q-4 0 -3 4`}
                fill="none"
                stroke="#6f8f45"
                strokeWidth="0.8"
              />
            );
          })}
          {stem.flowers.map((T, i) => {
            const ci = Math.min(stem.curves.length - 1, Math.floor(T * stem.curves.length));
            const p = at(stem.curves[ci], Math.min(1, T * stem.curves.length - ci));
            return i % 2 && T < 0.95 ? (
              <ellipse key={`f${i}`} cx={p[0]} cy={p[1] - 4} rx="2.4" ry="5" fill="#f4c9d3" stroke="#b9939b" strokeWidth="0.4" />
            ) : (
              <Jasmine key={`f${i}`} p={p} r={8.5} />
            );
          })}
        </g>
      ))}
      {/* Caterpillars roam the stems, never the gears: up one stem, turn, and back down. */}
      <Caterpillar id="cv0" path={STEMS[0].curves.slice(0, 3).map((c, i) => (i ? `C${c[1]} ${c[2]} ${c[3]}` : d(c))).join(" ")} dur={120} scale={1.05} />
      <Caterpillar id="cv1" path={STEMS[1].curves.slice(0, 3).map((c, i) => (i ? `C${c[1]} ${c[2]} ${c[3]}` : d(c))).join(" ")} dur={150} scale={0.95} />
    </svg>
  );
}
