import { forwardRef } from "react";

type Metal = "steel" | "brass";
const METAL = {
  steel: { hi: "#f2f1ec", mid: "#9a978e", lo: "#3d3a34", web: ["#7d7a72", "#2f2c27"], edge: "#22201c" },
  brass: { hi: "#f6e2ad", mid: "#b8925a", lo: "#5a4022", web: ["#8f6c3c", "#3f2c14"], edge: "#2e2010" },
};

/**
 * A machined gear: trapezoid teeth, a recessed web with lightening holes, a bolted hub, patches of
 * rust and wear. The ref is the rotating group; the gloss on top stays put, because the light in
 * the room doesn't turn with the gear.
 */
export const Gear = forwardRef<
  SVGGElement,
  { teeth: number; r: number; id: string; metal?: Metal; rust?: number; className?: string; style?: React.CSSProperties; children?: React.ReactNode }
>(function Gear({ teeth, r, id, metal = "steel", rust = 0.5, className, style, children }, ref) {
  const m = METAL[metal];
  const root = r * (1 - Math.min(0.14, 7 / teeth + 0.05)), tip = r;
  const pts: string[] = [];
  const P = (a: number, d: number) => `${(Math.cos(a) * d).toFixed(2)},${(Math.sin(a) * d).toFixed(2)}`;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, w = (Math.PI * 2) / teeth;
    pts.push(P(a - w * 0.5, root), P(a - w * 0.24, tip), P(a + w * 0.24, tip), P(a + w * 0.5, root));
  }
  const holes = Math.max(4, Math.min(7, Math.round(teeth / 5)));
  const bolts = 6;
  const seed = [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 97;
  const pad = 8;
  return (
    <svg
      className={className}
      style={style}
      viewBox={`${-r - pad} ${-r - pad} ${2 * (r + pad)} ${2 * (r + pad)}`}
      width={2 * (r + pad)}
      height={2 * (r + pad)}
      aria-hidden="true"
      overflow="visible"
    >
      <defs>
        <radialGradient id={`${id}-body`} cx="38%" cy="30%" r="85%">
          <stop offset="0" stopColor={m.hi} />
          <stop offset="0.35" stopColor={m.mid} />
          <stop offset="1" stopColor={m.lo} />
        </radialGradient>
        <linearGradient id={`${id}-web`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.web[0]} />
          <stop offset="1" stopColor={m.web[1]} />
        </linearGradient>
        {/* Rust: blotchy noise, tinted iron-oxide, kept only where the noise is dense. */}
        <filter id={`${id}-rust`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency={(2.4 / r).toFixed(4)} numOctaves="4" seed={seed} result="n" />
          <feColorMatrix
            in="n"
            values={`0 0 0 0 0.52  0 0 0 0 0.24  0 0 0 0 0.09  0 0 0 ${(9 * rust).toFixed(2)} ${(-4.4 * rust - 0.6).toFixed(2)}`}
            result="r"
          />
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed + 3} result="g" />
          <feColorMatrix in="g" values="0 0 0 0 0.3  0 0 0 0 0.12  0 0 0 0 0.04  0 0 0 0.9 -0.35" result="pits" />
          <feComposite in="pits" in2="r" operator="in" result="pr" />
          <feMerge result="all">
            <feMergeNode in="r" />
            <feMergeNode in="pr" />
          </feMerge>
          <feComposite in="all" in2="SourceAlpha" operator="in" />
        </filter>
        {/* Fine radial machining marks. */}
        <pattern id={`${id}-lathe`} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="none" />
          <path d="M0 3h6" stroke="#fff" strokeOpacity="0.05" strokeWidth="0.6" />
        </pattern>
        <radialGradient id={`${id}-gloss`} cx="34%" cy="22%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-streak`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.38" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.47" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.52" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {/* Brushed metal: noise stretched along one axis, kept faint and grey. */}
        <filter id={`${id}-brush`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={`${(0.8 / r).toFixed(4)} ${(9 / r + 0.3).toFixed(3)}`} numOctaves="3" seed={seed + 7} />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.6 0.6 0.6 0 -0.85" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
        <radialGradient id={`${id}-grime`}>
          <stop offset="0.55" stopColor="#1a1208" stopOpacity="0.55" />
          <stop offset="1" stopColor="#1a1208" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <circle r={tip} />
        </clipPath>
      </defs>

      <g ref={ref} className="gear-rot" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        {/* The full disc behind the teeth keeps fill-box centred on the axle. */}
        <circle r={tip} fill="none" />
        <polygon points={pts.join(" ")} fill={`url(#${id}-body)`} stroke={m.edge} strokeWidth={r / 90 + 0.6} strokeLinejoin="round" />
        {/* brushed finish across the face */}
        <polygon points={pts.join(" ")} fill="#fff" filter={`url(#${id}-brush)`} opacity="0.5" />
        {/* chamfer: a thin bright bevel just inside the tooth outline */}
        <polygon points={pts.join(" ")} fill="none" stroke={m.hi} strokeOpacity="0.55" strokeWidth={r / 160 + 0.35} transform={`scale(${(1 - 2.4 / r).toFixed(4)})`} strokeLinejoin="round" />
        <circle r={root * 0.86} fill={`url(#${id}-web)`} />
        <circle r={root * 0.86} fill={`url(#${id}-lathe)`} />
        <circle r={root * 0.86} fill="none" stroke={m.hi} strokeOpacity="0.4" strokeWidth={r / 110 + 0.4} />
        <circle r={root * 0.93} fill="none" stroke={m.edge} strokeOpacity="0.5" strokeWidth={r / 120 + 0.3} />
        {Array.from({ length: holes }, (_, i) => {
          const a = (i / holes) * Math.PI * 2;
          const d = root * 0.54, hr = root * (holes > 5 ? 0.16 : 0.2);
          return (
            <g key={i}>
              <circle cx={Math.cos(a) * d} cy={Math.sin(a) * d} r={hr} fill="#0f0b07" />
              <circle cx={Math.cos(a) * d} cy={Math.sin(a) * d} r={hr} fill="none" stroke={m.hi} strokeOpacity="0.35" strokeWidth={r / 140 + 0.3} />
            </g>
          );
        })}
        {/* old grease and grime gathered round the hub */}
        <circle r={root * 0.48} fill={`url(#${id}-grime)`} />
        <circle r={root * 0.3} fill={`url(#${id}-body)`} stroke={m.edge} strokeWidth={r / 120 + 0.4} />
        <circle r={root * 0.3} fill="none" stroke={m.hi} strokeOpacity="0.45" strokeWidth={r / 200 + 0.3} transform="scale(0.92)" />
        {Array.from({ length: bolts }, (_, i) => {
          const a = (i / bolts) * Math.PI * 2 + 0.3;
          const d = root * 0.21;
          return <circle key={i} cx={Math.cos(a) * d} cy={Math.sin(a) * d} r={root * 0.028 + 0.6} fill={m.lo} stroke={m.hi} strokeOpacity="0.5" strokeWidth="0.4" />;
        })}
        <circle r={root * 0.09} fill="#0f0b07" />
        <rect x={-root * 0.025} y={-root * 0.16} width={root * 0.05} height={root * 0.08} fill="#0f0b07" />
        {/* Rust over everything that turns. */}
        <polygon points={pts.join(" ")} fill="#000" filter={`url(#${id}-rust)`} />
      </g>

      {/* The light in the room: a soft hotspot and a sharp streak, fixed while the gear turns. */}
      <g clipPath={`url(#${id}-clip)`} style={{ mixBlendMode: "screen" }} pointerEvents="none">
        <circle r={tip} fill={`url(#${id}-gloss)`} />
        <rect x={-tip} y={-tip} width={2 * tip} height={2 * tip} fill={`url(#${id}-streak)`} />
      </g>
      <circle r={tip} fill="none" stroke="#000" strokeOpacity="0.15" strokeWidth={r / 40} />
      {/* Riders sit on the gear and keep their place while it turns under them. */}
      {children}
    </svg>
  );
});

/**
 * A caterpillar resting on a gear's rim. It stays where it is while the gear turns beneath it, and
 * crawls: a wave of lifted segments runs from tail to head and the body creeps forward and back.
 * Drawn in the gear's coordinates (axle at 0,0); `at` is its place on the rim in degrees (−90 = top).
 */
export function Caterpillar({
  id,
  at = -90,
  r = 0,
  scale = 1,
  reverse = false,
  path,
  dur = 90,
}: {
  id: string;
  at?: number;
  r?: number;
  scale?: number;
  reverse?: boolean;
  /** Roam along this path (there and back) instead of sitting at a point on a rim. */
  path?: string;
  dur?: number;
}) {
  const segs = 12;
  const L = 7.4; // segment spacing
  const wave = 2.6; // seconds per crawl wave
  const dir = reverse ? -1 : 1;
  return (
    <g transform={path ? undefined : `rotate(${at + 90}) translate(0 ${-r - 1})`} pointerEvents="none" data-caterpillar={path ? "" : undefined}>
      {path && (
        <animateMotion
          path={path}
          dur={`${dur}s`}
          repeatCount="indefinite"
          rotate="auto"
          keyPoints="0;1;1;0;0"
          keyTimes="0;0.46;0.5;0.96;1"
          calcMode="linear"
        />
      )}
      {path && (
        // Turn round at each end of the stem so it always walks head first.
        <animateTransform attributeName="transform" type="scale" additive="sum" values="1 1;1 1;-1 1;-1 1;1 1" keyTimes="0;0.48;0.48;0.98;0.98" dur={`${dur}s`} repeatCount="indefinite" calcMode="discrete" />
      )}
      <g transform={`scale(${dir * scale} ${scale})`}>
      <defs>
        <radialGradient id={`${id}-seg`} cx="45%" cy="28%" r="75%">
          <stop offset="0" stopColor="#d8ec8e" />
          <stop offset="0.35" stopColor="#8db43f" />
          <stop offset="0.8" stopColor="#4f7322" />
          <stop offset="1" stopColor="#2f4813" />
        </radialGradient>
        <radialGradient id={`${id}-head`} cx="40%" cy="30%" r="75%">
          <stop offset="0" stopColor="#c7b26b" />
          <stop offset="0.5" stopColor="#7a6a2c" />
          <stop offset="1" stopColor="#3b3112" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      {/* contact shadow on the metal */}
      <ellipse cx={-L * 0.5} cy="1" rx={(segs * L) / 2 + 2} ry="2.6" fill="#000" opacity="0.35" filter={`url(#${id}-soft)`} />
      <g>
        <animateTransform attributeName="transform" type="translate" values={`-6 0; 7 0; -6 0`} dur="24s" repeatCount="indefinite" />
        {Array.from({ length: segs }, (_, k) => {
          const i = segs - 1 - k; // draw tail first so the head overlaps
          const x = (i - segs / 2) * L;
          const head = i === segs - 1;
          const rx = head ? 5.2 : 5.2 - Math.abs(i - segs * 0.55) * 0.18;
          const ry = head ? 5 : rx * 0.92;
          const begin = `${((segs - i) / segs) * wave}s`;
          const lift = head ? "-6;-7.6;-6" : `-5.4;${-5.4 - 3.4};-5.4`;
          return (
            <g key={i}>
              {/* prolegs on the middle and rear segments, gripping the rim */}
              {!head && (i < 3 || (i > 5 && i < 10)) && (
                <path d={`M${x - 1.6} -1.2 q1.6 1.8 3.2 0`} fill="#3f5c1a" stroke="#253810" strokeWidth="0.5" />
              )}
              {/* true legs behind the head */}
              {i >= segs - 4 && i < segs - 1 && (
                <path d={`M${x} -2 l-0.8 2.2 M${x + 1.2} -2 l0.6 2.2`} stroke="#2b2410" strokeWidth="0.7" strokeLinecap="round" />
              )}
              <g>
                <animateTransform attributeName="transform" type="translate" values={`0 0; 0 ${head ? -1.6 : -3.4}; 0 0`} dur={`${wave}s`} begin={begin} repeatCount="indefinite" calcMode="spline" keySplines="0.4 0 0.6 1; 0.4 0 0.6 1" />
                <ellipse cx={x} cy={head ? -6 : -5.4} rx={rx} ry={ry} fill={`url(#${id}-${head ? "head" : "seg"})`} stroke="#2a3f10" strokeWidth="0.45" />
                {!head && (
                  <>
                    {/* fold between segments */}
                    <path d={`M${x - rx * 0.92} ${-5.4 - ry * 0.1} q${rx * 0.2} ${-ry * 0.9} ${rx * 0.1} ${-ry * 1.6}`} stroke="#33501a" strokeOpacity="0.55" strokeWidth="0.5" fill="none" />
                    {/* pale lateral stripe and a breathing hole */}
                    <path d={`M${x - rx * 0.8} -3.4 h${rx * 1.6}`} stroke="#f3f0c8" strokeOpacity="0.85" strokeWidth="0.9" strokeLinecap="round" />
                    <circle cx={x} cy={-2.6} r="0.55" fill="#1b2a52" />
                    <circle cx={x - 0.5} cy={-8.4} r="0.85" fill="#f6e98a" opacity="0.9" />
                    {/* fine hairs */}
                    <path d={`M${x - 1.8} ${-5.4 - ry} l-0.8 -2.4 M${x + 0.4} ${-5.4 - ry - 0.2} l0.3 -2.6 M${x + 2.2} ${-5.4 - ry} l1 -2.2`} stroke="#e9f2c0" strokeOpacity="0.55" strokeWidth="0.3" strokeLinecap="round" />
                    {/* gloss */}
                    <ellipse cx={x - rx * 0.25} cy={-5.4 - ry * 0.5} rx={rx * 0.38} ry={ry * 0.22} fill="#fff" opacity="0.35" />
                  </>
                )}
                {head && (
                  <>
                    <path d={`M${x - 1} -10.4 q2 -1.6 3.4 -0.2`} stroke="#2b2410" strokeWidth="0.5" fill="none" />
                    <circle cx={x + 2.6} cy={-6.4} r="0.6" fill="#0c0a05" />
                    <circle cx={x + 3.2} cy={-5.2} r="0.5" fill="#0c0a05" />
                    <circle cx={x + 2.2} cy={-5} r="0.45" fill="#0c0a05" />
                    <path d={`M${x + 4.4} -3.6 q1 0.6 0.4 1.6`} stroke="#2b2410" strokeWidth="0.6" fill="none" />
                    <ellipse cx={x - 1} cy={-8.4} rx="1.8" ry="0.9" fill="#fff" opacity="0.4" />
                  </>
                )}
              </g>
            </g>
          );
        })}
      </g>
      </g>
    </g>
  );
}
