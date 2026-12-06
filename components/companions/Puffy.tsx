import { PlushDefs, Stitch } from "./fabric";

// Puffy: a round brown-and-cream plush pup with a pink ribbon and a red felt star.
export function Puffy({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 132" role="img" aria-label="Puffy, a plush puppy">
      <defs>
        <PlushDefs id="pf" seed={9} />
        <radialGradient id="pf-cream" cx="45%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.6" stopColor="#f3ead6" />
          <stop offset="1" stopColor="#d9ccb0" />
        </radialGradient>
        <radialGradient id="pf-brown" cx="40%" cy="25%" r="80%">
          <stop offset="0" stopColor="#d39a5c" />
          <stop offset="0.6" stopColor="#b5753b" />
          <stop offset="1" stopColor="#80501f" />
        </radialGradient>
        <radialGradient id="pf-star" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#c8323a" />
          <stop offset="1" stopColor="#7d1218" />
        </radialGradient>
      </defs>
      <ellipse cx="55" cy="129" rx="40" ry="3.2" fill="#000" opacity="0.28" filter="url(#pf-shadow)" />
      <g filter="url(#pf-plush)">
        {/* body */}
        <path d="M20 90 C16 64 34 54 55 54 C76 54 94 64 90 90 C88 112 76 122 55 122 C34 122 22 112 20 90Z" fill="url(#pf-cream)" />
        {/* brown arms */}
        <path d="M22 72 q-9 6 -8 18 q4 8 12 3 q2 -10 4 -18Z" fill="url(#pf-brown)" />
        <path d="M88 72 q9 6 8 18 q-4 8 -12 3 q-2 -10 -4 -18Z" fill="url(#pf-brown)" />
        <path d="M14.5 88 q4 6 11 4" fill="none" stroke="#fffaf0" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
        {/* legs: brown thighs, round cream feet facing us */}
        <ellipse cx="34" cy="110" rx="13" ry="11" fill="url(#pf-brown)" />
        <ellipse cx="76" cy="110" rx="13" ry="11" fill="url(#pf-brown)" />
        <ellipse cx="32" cy="119" rx="12" ry="10" fill="url(#pf-cream)" />
        <ellipse cx="78" cy="119" rx="12" ry="10" fill="url(#pf-cream)" />
        {/* head: brown cap, cream face */}
        <path d="M8 46 C8 18 30 6 55 6 C80 6 102 18 102 46 C102 70 82 80 55 80 C28 80 8 70 8 46Z" fill="url(#pf-cream)" />
        <path d="M8 46 C8 18 30 6 55 6 C80 6 102 18 102 46 C96 36 84 30 70 32 C64 28 58 26 55 32 C52 26 46 28 40 32 C26 30 14 36 8 46Z" fill="url(#pf-brown)" />
        {/* ears */}
        <path d="M18 22 L22 2 L38 12Z" fill="url(#pf-brown)" />
        <path d="M92 22 L88 2 L72 12Z" fill="url(#pf-brown)" />
        <path d="M23 18 L25 7 L33 13Z" fill="#e8c9a0" opacity="0.7" />
        <path d="M87 18 L85 7 L77 13Z" fill="#e8c9a0" opacity="0.7" />
        {/* soft sheen on the head */}
        <ellipse cx="40" cy="20" rx="16" ry="7" fill="#fff" opacity="0.14" transform="rotate(-15 40 20)" />
      </g>
      {/* face: closed happy eyes, nose, open mouth with a pink tongue */}
      <Stitch d="M34 48 q5 -5 10 0" w={1.5} />
      <Stitch d="M66 48 q5 -5 10 0" w={1.5} />
      <ellipse cx="55" cy="52" rx="3" ry="2.3" fill="#1d1414" />
      <Stitch d="M47 55 q4 4 8 0 q4 4 8 0" w={1.3} />
      <path d="M51 57.5 q4 6 8 0 Z" fill="#e27a93" stroke="#1d1414" strokeWidth="0.9" />
      {/* ribbon collar */}
      <path d="M28 76 q27 8 54 0" fill="none" stroke="#f6a7c4" strokeWidth="2.4" />
      <path d="M28 76 q27 8 54 0" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="0.8" />
      {/* red felt star with a yellow button */}
      <g transform="translate(78 84) rotate(12)">
        <path d="M0 -13 L4 -4 L13 -3 L6 3 L8 13 L0 7 L-8 13 L-6 3 L-13 -3 L-4 -4Z" fill="url(#pf-star)" stroke="#5c0d11" strokeWidth="0.6" strokeLinejoin="round" />
        <circle r="3.4" fill="#f5cf1d" stroke="#b28e00" strokeWidth="0.6" />
        <ellipse cx="-1" cy="-1.2" rx="1.2" ry="0.7" fill="#fff" opacity="0.7" />
      </g>
    </svg>
  );
}
