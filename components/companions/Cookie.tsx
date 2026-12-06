"use client";

import { useState } from "react";
import { PlushDefs, Stitch } from "./fabric";

// Cookie: a reversible plush octopus, hot pink outside and pale blue inside. Click to flip her.
export function Cookie({ className }: { className?: string }) {
  const [flipped, setFlipped] = useState(false);
  const top = flipped ? ["#cfe0f4", "#a9c4e6", "#7f9fcb"] : ["#ff7fbf", "#f2288a", "#b80e62"];
  const under = flipped ? "#ff5aa8" : "#cfdcf2";
  return (
    <svg
      className={className}
      viewBox="-8 0 136 92"
      role="img"
      aria-label={`Cookie, a plush octopus${flipped ? ", flipped to her blue side" : ""}`}
      onClick={() => setFlipped((f) => !f)}
      style={{ cursor: "pointer" }}
    >
      <defs>
        <PlushDefs id="ck" seed={5} />
        <radialGradient id="ck-head" cx="40%" cy="30%" r="70%">
          <stop offset="0" stopColor={top[0]} />
          <stop offset="0.55" stopColor={top[1]} />
          <stop offset="1" stopColor={top[2]} />
        </radialGradient>
        <linearGradient id="ck-arm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top[1]} />
          <stop offset="1" stopColor={top[2]} />
        </linearGradient>
      </defs>
      {/* shadow on the line */}
      <ellipse cx="60" cy="90" rx="44" ry="3.2" fill="#000" opacity="0.28" filter="url(#ck-shadow)" />
      <g filter="url(#ck-plush)">
        {/* Tentacles: plump tubes splaying out from under the dome, tips curling up to show the
            other colour underneath. Back ones first, then the front fan. */}
        {[
          { x: -30, len: 30, lift: -4, back: true },
          { x: 30, len: 30, lift: -4, back: true },
          { x: -40, len: 22, lift: 2 },
          { x: -24, len: 18, lift: 6 },
          { x: -8, len: 14, lift: 9 },
          { x: 8, len: 14, lift: 9 },
          { x: 24, len: 18, lift: 6 },
          { x: 40, len: 22, lift: 2 },
        ].map((arm, i) => {
          const s = Math.sign(arm.x) || 1;
          const x0 = 60 + arm.x * 0.5, y0 = 64;
          const x1 = 60 + arm.x + s * arm.len * 0.5, y1 = 80 - arm.lift * 0.3;
          // A plump tube that bows down and outward, its tip turning up.
          const d = `M${x0} ${y0} Q${(x0 + x1) / 2} ${y1 + 6} ${x1} ${y1} q${s * 4} -2 ${s * 3} -7`;
          return (
            <g key={i} opacity={arm.back ? 0.9 : 1}>
              <path d={d} fill="none" stroke={under} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2)" />
              <path d={d} fill="none" stroke={arm.back ? top[2] : top[1]} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
              <path d={d} fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="4" strokeLinecap="round" transform="translate(-1 -2.5)" />
            </g>
          );
        })}
        {/* the dome */}
        <path d="M18 66 C14 30 36 8 60 8 C84 8 106 30 102 66 C90 72 30 72 18 66Z" fill="url(#ck-head)" />
        {/* side seam */}
        <path d="M44 14 Q36 40 40 68" fill="none" stroke={top[2]} strokeOpacity="0.45" strokeWidth="0.8" />
        {/* soft sheen */}
        <ellipse cx="46" cy="24" rx="16" ry="9" fill="#fff" opacity="0.16" transform="rotate(-20 46 24)" />
      </g>
      {/* embroidered face */}
      <g>
        <ellipse cx="46" cy="44" rx="6.2" ry="8" fill="#2b1418" />
        <ellipse cx="74" cy="44" rx="6.2" ry="8" fill="#2b1418" />
        <path d="M44.5 39.5 l1.2 4" stroke="#f4eef0" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M72.5 39.5 l1.2 4" stroke="#f4eef0" strokeWidth="1.6" strokeLinecap="round" />
        {flipped ? <Stitch d="M53 60 q7 -6 14 0" w={1.7} color="#2b1418" /> : <Stitch d="M52 55 q8 8 16 0" w={1.7} color="#2b1418" />}
        {/* a faint ink mark on her cheek, as on the real one */}
        {!flipped && <ellipse cx="30" cy="50" rx="3.5" ry="2.4" fill="#7a2bb0" opacity="0.28" />}
      </g>
    </svg>
  );
}
