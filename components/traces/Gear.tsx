import { forwardRef } from "react";

// A machined gear drawn in SVG: N trapezoid teeth, a recessed web with lightening holes, a hub.
// Rotation is set from outside (see Reels), so it turns exactly as far as the film moves.
export const Gear = forwardRef<SVGSVGElement, { teeth: number; r: number; className?: string; id: string }>(
  function Gear({ teeth, r, className, id }, ref) {
    const root = r * 0.86, tip = r;
    const pts: string[] = [];
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const w = (Math.PI * 2) / teeth;
      const p = (ang: number, rad: number) => `${(Math.cos(ang) * rad).toFixed(2)},${(Math.sin(ang) * rad).toFixed(2)}`;
      pts.push(p(a - w * 0.5, root), p(a - w * 0.22, tip), p(a + w * 0.22, tip), p(a + w * 0.5, root));
    }
    const holes = Math.max(4, Math.round(teeth / 3.5));
    return (
      <svg ref={ref} className={className} viewBox={`${-r - 2} ${-r - 2} ${2 * r + 4} ${2 * r + 4}`} width={2 * r + 4} height={2 * r + 4} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-m`} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#e6cf9c" />
            <stop offset="0.45" stopColor="#b08d57" />
            <stop offset="1" stopColor="#5e4626" />
          </radialGradient>
          <linearGradient id={`${id}-w`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8a6a3c" />
            <stop offset="1" stopColor="#4a3519" />
          </linearGradient>
        </defs>
        <polygon points={pts.join(" ")} fill={`url(#${id}-m)`} stroke="#3b2a14" strokeWidth="0.8" />
        <circle r={root * 0.82} fill={`url(#${id}-w)`} />
        <circle r={root * 0.82} fill="none" stroke="#e6cf9c" strokeOpacity="0.35" strokeWidth="0.8" />
        {Array.from({ length: holes }, (_, i) => {
          const a = (i / holes) * Math.PI * 2;
          return <circle key={i} cx={Math.cos(a) * root * 0.52} cy={Math.sin(a) * root * 0.52} r={root * 0.16} fill="#1c130a" stroke="#c9a96b" strokeOpacity="0.4" strokeWidth="0.6" />;
        })}
        <circle r={root * 0.24} fill={`url(#${id}-m)`} stroke="#3b2a14" strokeWidth="0.8" />
        <circle r={root * 0.08} fill="#1c130a" />
        <rect x={-root * 0.03} y={-root * 0.24} width={root * 0.06} height={root * 0.12} fill="#1c130a" />
      </svg>
    );
  },
);
