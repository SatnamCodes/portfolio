"use client";

import { useEffect, useRef } from "react";

// A few dandelion clocks standing on the footer line. Touch one with the cursor and its seeds let
// go: each little parachute lifts off on the wind, turning and drifting up and away across the page.
// The bare stem grows a new clock after a while.

type Seed = { a: number; len: number }; // angle and stalk length on the head
type Flying = { x: number; y: number; vx: number; vy: number; rot: number; spin: number; life: number; max: number; size: number };
type Clock = { fx: number; h: number; lean: number; seeds: Seed[]; bare: number; phase: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function makeSeeds(): Seed[] {
  // Spread evenly over the sphere, seen side-on: golden-angle spiral.
  const n = typeof window !== "undefined" && window.innerWidth < 640 ? 45 : 90;
  return Array.from({ length: n }, (_, i) => ({ a: i * 2.39996 + rand(-0.05, 0.05), len: rand(0.82, 1) }));
}

export function Dandelions() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const phone = window.innerWidth < 640;
    const clocks: Clock[] = (phone ? [0.08, 0.4, 0.66] : [0.07, 0.24, 0.46, 0.61, 0.93]).map((fx) => ({
      fx, h: rand(48, 70), lean: rand(-0.12, 0.12), seeds: makeSeeds(), bare: 0, phase: rand(0, 6),
    }));
    const flying: Flying[] = [];
    const mouse = { x: -999, y: -999 };
    let t = 0, last = performance.now(), raf = 0;

    const onMove = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect();
      mouse.x = e.clientX - b.left;
      mouse.y = e.clientY - b.top;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("resize", resize);

    const HEAD = phone ? 9 : 13;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.clearRect(0, 0, W, H);
      const night = document.documentElement.dataset.theme === "dark";
      const line = H; // the canvas stands on the footer line
      const wind = 30 + Math.sin(t * 0.3) * 18;

      if (line > -100 && line < H + 100) {
        for (const c of clocks) {
          const sway = Math.sin(t * 1.1 + c.phase) * 0.05 + c.lean;
          const bx = c.fx * W, by = line;
          const hx = bx + Math.sin(sway) * c.h, hy = by - Math.cos(sway) * c.h;
          // stem: a hollow, slightly translucent green tube
          ctx.strokeStyle = night ? "#3f5136" : "#6f8f4a";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + Math.sin(sway) * c.h * 0.3, by - c.h * 0.55, hx, hy);
          ctx.stroke();
          // a couple of toothed leaves at the base
          ctx.fillStyle = night ? "#26331f" : "#5d7f3a";
          for (const s of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(bx, by);
            for (let k = 0; k <= 6; k++) {
              const u = k / 6;
              ctx.lineTo(bx + s * u * 22, by - Math.sin(u * Math.PI) * (k % 2 ? 7 : 4));
            }
            ctx.closePath();
            ctx.fill();
          }
          // receptacle
          ctx.fillStyle = night ? "#6b6a57" : "#9a8f62";
          ctx.beginPath();
          ctx.arc(hx, hy, 2.6, 0, Math.PI * 2);
          ctx.fill();

          if (c.bare > 0) {
            c.bare -= dt;
            if (c.bare <= 0) c.seeds = makeSeeds();
          }
          // touched: let every seed go
          if (c.seeds.length && Math.hypot(mouse.x - hx, mouse.y - hy) < HEAD + 10) {
            for (const sd of c.seeds) {
              const a = sd.a;
              const sx = hx + Math.cos(a) * HEAD * sd.len, sy = hy + Math.sin(a) * HEAD * sd.len * 0.92;
              flying.push({
                x: sx, y: sy,
                vx: Math.cos(a) * rand(15, 45) + wind * 0.6, vy: Math.sin(a) * rand(10, 30) - rand(20, 45),
                rot: a, spin: rand(-1.5, 1.5), life: 0, max: rand(3.5, 6.5), size: rand(0.85, 1.15),
              });
            }
            c.seeds = [];
            c.bare = reduced ? 4 : 28;
          }
          // the clock: seeds radiating out, each a stalk ending in a little white parachute
          if (c.seeds.length) {
            ctx.lineWidth = 0.35;
            for (const sd of c.seeds) {
              const ex = hx + Math.cos(sd.a) * HEAD * sd.len, ey = hy + Math.sin(sd.a) * HEAD * sd.len * 0.92;
              ctx.strokeStyle = night ? "rgba(230,232,240,0.55)" : "rgba(255,255,255,0.85)";
              ctx.beginPath();
              ctx.moveTo(hx, hy);
              ctx.lineTo(ex, ey);
              ctx.stroke();
              parachute(ctx, ex, ey, sd.a, 3.2, night ? 0.5 : 0.8);
            }
            // a soft bloom so the white head reads against cream paper
            const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, HEAD + 5);
            g.addColorStop(0, "rgba(255,255,255,0)");
            g.addColorStop(0.8, night ? "rgba(220,225,240,0.08)" : "rgba(160,150,130,0.12)");
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(hx, hy, HEAD + 5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Seeds in the air: carried by the wind, rising on warm air, slowing, turning, fading.
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.life += dt;
        f.vx += (wind - f.vx) * dt * 0.6 + Math.sin(t * 2 + f.rot * 3) * 6 * dt;
        f.vy += (-14 - f.vy) * dt * 0.5 + Math.cos(t * 1.7 + f.rot) * 5 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.spin * dt;
        const alpha = Math.min(1, f.life * 3) * Math.max(0, 1 - f.life / f.max);
        if (alpha <= 0 || f.y < 0 || f.x > W + 20) { flying.splice(i, 1); continue; }
        // the seed hangs below its parachute
        const up = -Math.PI / 2 + Math.sin(f.rot) * 0.3;
        const px = f.x + Math.cos(up) * 6 * f.size, py = f.y + Math.sin(up) * 6 * f.size;
        ctx.strokeStyle = night ? `rgba(230,232,240,${0.6 * alpha})` : `rgba(120,110,90,${0.6 * alpha})`;
        ctx.lineWidth = 0.4;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = night ? `rgba(200,190,160,${alpha})` : `rgba(110,90,60,${alpha})`;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, 0.7, 1.6, up + Math.PI / 2, 0, Math.PI * 2);
        ctx.fill();
        parachute(ctx, px, py, up, 3.4 * f.size, (night ? 0.65 : 0.95) * alpha, !night);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Stands on the footer line and reaches a little way up; seeds fly and fade within it.
  return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "360px", pointerEvents: "none", zIndex: 3 }} />;
}

/** A pappus: a fan of fine white filaments spreading from the tip of the stalk. */
function parachute(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, r: number, alpha: number, outline = false) {
  if (outline) {
    // On light paper, a faint grey edge so the white parachute is visible at all.
    ctx.strokeStyle = `rgba(150,140,120,${alpha * 0.35})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.85, dir - 1.1, dir + 1.1);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (let k = -4; k <= 4; k++) {
    const a = dir + k * 0.26;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.stroke();
}
