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
        <clipPath id={`${id}-clip`}>
          <circle r={tip} />
        </clipPath>
      </defs>

      <g ref={ref} className="gear-rot" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
        {/* The full disc behind the teeth keeps fill-box centred on the axle. */}
        <circle r={tip} fill="none" />
        <polygon points={pts.join(" ")} fill={`url(#${id}-body)`} stroke={m.edge} strokeWidth={r / 90 + 0.6} strokeLinejoin="round" />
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
        <circle r={root * 0.3} fill={`url(#${id}-body)`} stroke={m.edge} strokeWidth={r / 120 + 0.4} />
        {Array.from({ length: bolts }, (_, i) => {
          const a = (i / bolts) * Math.PI * 2 + 0.3;
          const d = root * 0.21;
          return <circle key={i} cx={Math.cos(a) * d} cy={Math.sin(a) * d} r={root * 0.028 + 0.6} fill={m.lo} stroke={m.hi} strokeOpacity="0.5" strokeWidth="0.4" />;
        })}
        <circle r={root * 0.09} fill="#0f0b07" />
        <rect x={-root * 0.025} y={-root * 0.16} width={root * 0.05} height={root * 0.08} fill="#0f0b07" />
        {/* Rust over everything that turns. */}
        <polygon points={pts.join(" ")} fill="#000" filter={`url(#${id}-rust)`} />
        {/* Riders: whatever lives on the gear turns with it. */}
        <g>{children}</g>
      </g>

      {/* The light in the room: a soft hotspot and a sharp streak, fixed while the gear turns. */}
      <g clipPath={`url(#${id}-clip)`} style={{ mixBlendMode: "screen" }} pointerEvents="none">
        <circle r={tip} fill={`url(#${id}-gloss)`} />
        <rect x={-tip} y={-tip} width={2 * tip} height={2 * tip} fill={`url(#${id}-streak)`} />
      </g>
      <circle r={tip} fill="none" stroke="#000" strokeOpacity="0.15" strokeWidth={r / 40} />
    </svg>
  );
});

/**
 * A caterpillar on a gear's rim: it rides the gear and crawls slowly round on its own, its body
 * humping as it goes. Drawn in the gear's coordinates (centre at 0,0); `at` is where it starts, in degrees.
 */
export function Caterpillar({ at = 0, dur = 120, reverse = false, r }: { at?: number; dur?: number; reverse?: boolean; r?: number }) {
  // The rim radius comes from the enclosing gear (see data-tip) via CSS var fallback; default sits on the teeth.
  const rim = r ?? 0;
  const segs = 9;
  const to = reverse ? -360 : 360;
  return (
    <g transform={`rotate(${at})`}>
      <g>
        <animateTransform attributeName="transform" type="rotate" from="0" to={String(to)} dur={`${dur}s`} repeatCount="indefinite" />
        <g className="caterpillar" transform={`translate(0 ${-rim})`}>
          {Array.from({ length: segs }, (_, i) => {
            const x = (i - segs / 2) * 5.2 * (reverse ? -1 : 1);
            const head = reverse ? i === 0 : i === segs - 1;
            return (
              <g key={i}>
                <circle cx={x} cy={-4} r={head ? 4.2 : 3.6 - Math.abs(i - segs / 2) * 0.08} fill={head ? "#5d7a2c" : i % 2 ? "#8fb04c" : "#9cbd57"} stroke="#3e5419" strokeWidth="0.6">
                  <animate attributeName="cy" values="-4;-7.5;-4" dur="1.4s" begin={`${(i / segs) * 1.4}s`} repeatCount="indefinite" />
                </circle>
                {!head && <circle cx={x} cy={-5.6} r={0.9} fill="#f2e28a" opacity="0.85">
                  <animate attributeName="cy" values="-5.6;-9.1;-5.6" dur="1.4s" begin={`${(i / segs) * 1.4}s`} repeatCount="indefinite" />
                </circle>}
                {head && (
                  <>
                    <line x1={x} y1={-7} x2={x + (reverse ? -3 : 3)} y2={-11} stroke="#2e3d12" strokeWidth="0.7" />
                    <line x1={x - 1.5} y1={-7} x2={x + (reverse ? -5 : 1)} y2={-11.5} stroke="#2e3d12" strokeWidth="0.7" />
                    <circle cx={x + (reverse ? -1.8 : 1.8)} cy={-4.6} r={0.8} fill="#111" />
                  </>
                )}
              </g>
            );
          })}
        </g>
      </g>
    </g>
  );
}
