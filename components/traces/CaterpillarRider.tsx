"use client";

import { useEffect, useRef, useState } from "react";
import { Caterpillar } from "./Gear";
import s from "./Reels.module.css";

// Hold the cursor still just in front of a caterpillar on the vines and it climbs on. It then rides
// along, hanging from the pointer on a little lag; only a hard shake throws it off, and it falls.
// A while later a caterpillar is back on its vine.
export function CaterpillarRider() {
  const rider = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let state: "free" | "riding" | "falling" = "free";
    let source: SVGGElement | null = null;
    const p = { x: -999, y: -999 }; // pointer
    const c = { x: 0, y: 0, vx: 0, vy: 0, a: 0 }; // rider
    let near = 0;
    let last = performance.now();
    // Shake detection: direction reversals at speed within a short window.
    const hist: { t: number; dx: number }[] = [];
    let lastPx = -999;

    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - (lastPx < -900 ? e.clientX : lastPx);
      lastPx = e.clientX;
      p.x = e.clientX;
      p.y = e.clientY;
      const now = performance.now();
      if (Math.abs(dx) > 14) hist.push({ t: now, dx });
      while (hist.length && now - hist[0].t > 450) hist.shift();
    };

    const shaken = () => {
      let flips = 0;
      for (let i = 1; i < hist.length; i++) if (Math.sign(hist[i].dx) !== Math.sign(hist[i - 1].dx)) flips++;
      return flips >= 4;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const el = rider.current;
      if (state === "free") {
        let found: SVGGElement | null = null;
        for (const g of document.querySelectorAll<SVGGElement>("[data-caterpillar]")) {
          const b = g.getBoundingClientRect();
          if (!b.width) continue;
          const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
          if (Math.hypot(p.x - cx, p.y - cy) < Math.max(34, b.width * 0.7)) found = g;
        }
        near = found ? near + dt : 0;
        if (found && near > 0.7) {
          source = found;
          const b = found.getBoundingClientRect();
          c.x = b.left + b.width / 2;
          c.y = b.top + b.height / 2;
          c.vx = c.vy = 0;
          found.style.visibility = "hidden";
          state = "riding";
          hist.length = 0;
          setOn(true);
        }
      } else if (state === "riding") {
        // Hangs just under the pointer on a soft spring, swinging a little.
        const tx = p.x + 6, ty = p.y + 22;
        c.vx += ((tx - c.x) * 60 - c.vx * 9) * dt;
        c.vy += ((ty - c.y) * 60 - c.vy * 9 + 400) * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.a += (Math.max(-0.7, Math.min(0.7, -c.vx / 900)) - c.a) * Math.min(1, dt * 8);
        if (shaken()) {
          state = "falling";
          c.vy = -120;
        }
      } else {
        c.vy += 1400 * dt;
        c.x += c.vx * dt * 0.6;
        c.y += c.vy * dt;
        c.a += dt * 7;
        if (c.y > window.innerHeight + 60) {
          state = "free";
          setOn(false);
          const back = source;
          source = null;
          setTimeout(() => { if (back) back.style.visibility = ""; }, 9000);
        }
      }
      if (el && state !== "free") el.style.transform = `translate(${c.x - 60}px, ${c.y - 20}px) rotate(${c.a}rad)`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div ref={rider} className={s.rider} hidden={!on} aria-hidden="true">
      <svg viewBox="-60 -24 120 34" width="120" height="34" overflow="visible">
        <Caterpillar id="rider" r={0} at={-90} scale={1.3} />
      </svg>
    </div>
  );
}
