"use client";

import { useEffect, useRef } from "react";

// Happie: a crocheted sunflower in a small white pot. Puff-stitch petals, a rounded crochet face with
// bead eyes and a stitched smile, two crocheted leaves and a bed of moss. She sways a little and turns
// her face towards the cursor.
export function Happie({ className }: { className?: string }) {
  const head = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = head.current;
    if (!g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, t = 0, look = 0, want = 0, last = performance.now();
    const onMove = (e: PointerEvent) => {
      const b = g.getBoundingClientRect();
      want = Math.max(-1, Math.min(1, (e.clientX - (b.left + b.width / 2)) / 400));
    };
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      look += (want - look) * Math.min(1, Math.max(0, dt) * 3);
      if (!Number.isFinite(look)) look = 0;
      g.setAttribute("transform", `rotate(${Math.max(-10, Math.min(10, Math.sin(t * 0.9) * 2.2 + look * 7)).toFixed(2)} 60 118)`);
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
  }, []);

  const petals = 13;
  return (
    <svg className={className} viewBox="0 0 120 190" role="img" aria-label="Happie, a crocheted sunflower in a white pot">
      <defs>
        {/* Single-crochet fabric: rows of small rounded V stitches. */}
        <pattern id="hp-sc" width="4.4" height="3.8" patternUnits="userSpaceOnUse">
          <rect width="4.4" height="3.8" fill="#f07c12" />
          <path d="M0.4 0.6 Q1.1 3.2 2.2 3.4 Q3.3 3.2 4 0.6" fill="none" stroke="#c75a05" strokeWidth="0.55" />
          <path d="M1 0.9 Q1.6 2.6 2.2 2.7" fill="none" stroke="#ffb15c" strokeWidth="0.5" strokeOpacity="0.8" />
        </pattern>
        <pattern id="hp-moss" width="5" height="4" patternUnits="userSpaceOnUse">
          <rect width="5" height="4" fill="#6f9b2e" />
          <circle cx="1.2" cy="1.2" r="1.2" fill="#8bb83e" />
          <circle cx="3.6" cy="2.6" r="1.3" fill="#557a1f" />
        </pattern>
        <pattern id="hp-leaf" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="3" height="3" fill="#86b13c" />
          <path d="M0 1.5h3" stroke="#6a9228" strokeWidth="0.9" />
        </pattern>
        <radialGradient id="hp-face" cx="42%" cy="35%" r="65%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#7a3300" stopOpacity="0.35" />
        </radialGradient>
        <radialGradient id="hp-petal" cx="50%" cy="30%" r="80%">
          <stop offset="0" stopColor="#ffd69a" />
          <stop offset="0.6" stopColor="#ffb966" />
          <stop offset="1" stopColor="#e0892e" />
        </radialGradient>
        <linearGradient id="hp-pot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d9d6e2" />
          <stop offset="0.3" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#f4f2f7" />
          <stop offset="1" stopColor="#bdb9c8" />
        </linearGradient>
        <filter id="hp-fuzz" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="hp-sh" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
      </defs>

      <ellipse cx="60" cy="187" rx="30" ry="3" fill="#000" opacity="0.3" filter="url(#hp-sh)" />
      {/* pot: matte white, bellied, with a rolled rim */}
      <path d="M36 148 C34 162 38 178 46 184 L74 184 C82 178 86 162 84 148Z" fill="url(#hp-pot)" />
      <path d="M33 146 Q60 150 87 146 Q88 152 84 153 Q60 156 36 153 Q32 152 33 146Z" fill="url(#hp-pot)" />
      <path d="M40 158 Q42 172 48 180" fill="none" stroke="#fff" strokeWidth="2.2" strokeOpacity="0.8" strokeLinecap="round" />
      {/* moss */}
      <path d="M36 148 Q40 138 50 141 Q56 136 64 140 Q74 136 84 147 Q60 152 36 148Z" fill="url(#hp-moss)" filter="url(#hp-fuzz)" />

      <g ref={head}>
        {/* stem: wrapped yarn */}
        <path d="M60 142 Q57 124 60 104" fill="none" stroke="#7fae35" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M60 142 Q57 124 60 104" fill="none" stroke="#a8d05a" strokeWidth="3.4" strokeDasharray="0.8 1.6" strokeLinecap="round" />
        {/* leaves */}
        <path d="M58 132 Q40 112 22 120 Q34 138 58 136Z" fill="url(#hp-leaf)" stroke="#5c8520" strokeWidth="0.8" filter="url(#hp-fuzz)" />
        <path d="M58 134 Q40 122 26 121" fill="none" stroke="#5c8520" strokeWidth="0.9" />
        <path d="M62 128 Q80 106 98 112 Q88 132 62 132Z" fill="url(#hp-leaf)" stroke="#5c8520" strokeWidth="0.8" filter="url(#hp-fuzz)" />
        <path d="M62 130 Q80 116 94 114" fill="none" stroke="#5c8520" strokeWidth="0.9" />

        {/* puff-stitch petals: each a pillow of ridged yarn */}
        {Array.from({ length: petals }, (_, i) => {
          const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
          const cx = 60 + Math.cos(a) * 33, cy = 62 + Math.sin(a) * 33;
          const deg = (a * 180) / Math.PI + 90;
          return (
            <g key={i} transform={`translate(${cx} ${cy}) rotate(${deg})`} filter="url(#hp-fuzz)">
              <ellipse rx="10.5" ry="11.5" fill="url(#hp-petal)" stroke="#d17d26" strokeWidth="0.6" />
              {[-6, -2, 2, 6].map((x) => (
                <path key={x} d={`M${x} -9 Q${x * 1.25} 0 ${x} 9`} fill="none" stroke="#e39a45" strokeWidth="1" strokeOpacity="0.8" />
              ))}
              <ellipse cx="-2" cy="-4" rx="4" ry="2.5" fill="#fff" opacity="0.22" />
            </g>
          );
        })}
        {/* the crochet face */}
        <g filter="url(#hp-fuzz)">
          <circle cx="60" cy="62" r="30" fill="url(#hp-sc)" />
          <circle cx="60" cy="62" r="30" fill="url(#hp-face)" />
        </g>
        {/* bead eyes */}
        {[48, 72].map((x) => (
          <g key={x}>
            <circle cx={x} cy="54" r="3.8" fill="#1b0f0a" />
            <circle cx={x - 1.2} cy="52.6" r="1.1" fill="#fff" opacity="0.85" />
          </g>
        ))}
        {/* stitched smile: short black stitches following a wide curve */}
        <path d="M37 62 Q60 92 83 62" fill="none" stroke="#120a06" strokeWidth="1.5" strokeDasharray="3 1.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
