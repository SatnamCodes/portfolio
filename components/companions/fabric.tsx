// Shared SVG filters for soft toys: a fuzzy plush edge and nap, and knitted yarn.
export function PlushDefs({ id, seed = 3 }: { id: string; seed?: number }) {
  return (
    <>
      {/* Fuzz: roughen the outline a hair and add a fine nap across the fabric. */}
      <filter id={`${id}-plush`} x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed={seed + 1} result="nap" />
        <feColorMatrix in="nap" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -0.9 0.62" result="napA" />
        <feComposite in="napA" in2="d" operator="in" result="napIn" />
        <feBlend in="napIn" in2="d" mode="soft-light" />
      </filter>
      <filter id={`${id}-shadow`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
    </>
  );
}

/** Embroidered thread: a line drawn as short satin stitches with a sheen. */
export function Stitch({ d, w = 1.6, color = "#1d1414" }: { d: string; w?: number; color?: string }) {
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth={w * 0.4} strokeDasharray={`${w * 0.9} ${w * 0.7}`} strokeLinecap="round" />
    </g>
  );
}
