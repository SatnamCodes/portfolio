"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import s from "./Garden.module.css";

// Jasmine vines climbing the left and right edges of every page: they sway in the wind
// and lean away from the cursor, two dragonflies that hover and dart, and, at night, fireflies.
// One fixed canvas, no pointer events, nothing over the reading column.

type Orn = { i: number; kind: "leaf" | "flower" | "bud"; dir: number; len: number; ang: number; r: number; ph: number };
type Vine = { x0: number; side: 1 | -1; h: number; ph: number; ph2: number; n: number; push: number[]; vel: number[]; orn: Orn[] };
type Fly = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; hold: number; ang: number; wing: number };
type Bug = { x: number; y: number; ox: number; oy: number; seed: number; phase: number; speed: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function Garden() {
  const ref = useRef<HTMLCanvasElement>(null);
  const path = usePathname();

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, dpr = 1, scale = 1;
    let vines: Vine[] = [];
    const STEP = 7;
    let flies: Fly[] = [];
    let bugs: Bug[] = [];
    const mouse = { x: -9999, y: -9999 };
    let night = document.documentElement.dataset.theme === "dark" ? 1 : 0;

    function vine(x0: number, side: 1 | -1, h: number): Vine {
      const n = Math.floor(h / STEP);
      const orn: Orn[] = [];
      for (let i = 3; i < n; i++) {
        if (i % 3 === 0) orn.push({ i, kind: "leaf", dir: (i / 3) % 2 ? 1 : -1, len: rand(7, 11) * scale, ang: rand(0.5, 0.9), r: 0, ph: rand(0, 6.28) });
        if (i > 8 && Math.random() < 0.09) {
          const k = Math.random() < 0.3 ? 1 : Math.random() < 0.6 ? 2 : 3;
          for (let j = 0; j < k; j++)
            orn.push({ i, kind: j === 2 ? "bud" : "flower", dir: Math.random() < 0.35 ? -side : side, len: rand(5, 10) * scale, ang: rand(-0.7, 0.7), r: rand(5.5, 7.5) * scale, ph: rand(0, 6.28) });
        }
      }
      orn.push({ i: n - 1, kind: "flower", dir: side, len: 6 * scale, ang: -0.6, r: 7 * scale, ph: rand(0, 6.28) });
      return { x0, side, h, ph: rand(0, 6.28), ph2: rand(0, 6.28), n, push: new Array(n).fill(0), vel: new Array(n).fill(0), orn };
    }

    function setup() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv!.width = W * dpr; cv!.height = H * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = W < 640 ? 0.62 : 1;
      const narrow = W < 640;
      const tall = narrow ? Math.min(H * 0.3, 260) : Math.min(H * 0.62, 560);
      vines = narrow
        ? [vine(5, 1, tall * rand(0.8, 1)), vine(W - 5, -1, tall * rand(0.7, 0.95))]
        : [
            vine(8, 1, tall * rand(0.85, 1)),
            vine(18, 1, tall * rand(0.45, 0.65)),
            vine(W - 8, -1, tall * rand(0.8, 1)),
            vine(W - 19, -1, tall * rand(0.4, 0.6)),
          ];
      const n = W < 640 ? 1 : 2;
      flies = Array.from({ length: n }, (_, i) => {
        const x = i ? W - 90 : 90, y = H * 0.7;
        return { x, y, vx: 0, vy: 0, tx: x, ty: y, hold: rand(0.5, 2), ang: 0, wing: 0 };
      });
      bugs = Array.from({ length: W < 640 ? 10 : 22 }, () => {
        const left = Math.random() < 0.5;
        const ox = left ? rand(10, 170 * scale) : W - rand(10, 170 * scale);
        const oy = H - rand(20, Math.min(H * 0.6, 520));
        return { x: ox, y: oy, ox, oy, seed: rand(0, 100), phase: rand(0, 6.28), speed: rand(0.6, 1.3) };
      });
    }

    function newTarget(f: Fly) {
      const left = Math.random() < 0.5;
      const reach = Math.min(W * 0.16, 200);
      f.tx = left ? rand(30, reach) : W - rand(30, reach);
      f.ty = rand(H * 0.38, H - 50);
      f.hold = rand(1.2, 3.5);
    }

    const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

    function flower(x: number, y: number, r: number, rot: number, ink: string, petal: string) {
      ctx!.save();
      ctx!.translate(x, y);
      ctx!.rotate(rot);
      for (let k = 0; k < 5; k++) {
        ctx!.rotate((Math.PI * 2) / 5);
        ctx!.beginPath();
        ctx!.ellipse(0, -r * 0.62, r * 0.27, r * 0.6, 0.18, 0, Math.PI * 2);
        ctx!.fillStyle = petal;
        ctx!.fill();
        ctx!.lineWidth = 0.6;
        ctx!.strokeStyle = ink;
        ctx!.stroke();
      }
      ctx!.beginPath();
      ctx!.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx!.fillStyle = "#e9c46a";
      ctx!.fill();
      ctx!.restore();
    }

    let t = 0, last = performance.now(), raf = 0;

    function frame(now: number) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      const wantNight = document.documentElement.dataset.theme === "dark" ? 1 : 0;
      night += (wantNight - night) * Math.min(1, dt * 2.5);

      const ink = css("--color-espresso-tint-2") || "#7d6055";
      const faint = css("--color-espresso-tint-3") || "#bcaaa4";
      ctx!.clearRect(0, 0, W, H);

      // Wind: a slow swell with occasional gusts that travel across the screen.
      const gust = Math.max(0, Math.sin(t * 0.23) * Math.sin(t * 0.61 + 1)) * 9;

      // Vines. The stem is pinned to the wall near the ground and frees up towards the tip.
      ctx!.lineCap = "round";
      ctx!.lineJoin = "round";
      const petal = night > 0.5 ? "rgba(255,252,245,0.96)" : "#ffffff";
      for (const v of vines) {
        const pts: [number, number][] = [];
        for (let i = 0; i < v.n; i++) {
          const y = H + 2 - i * STEP;
          const f = i / v.n;
          const free = Math.pow(f, 1.7);
          const wind = (Math.sin(t * 1.1 + v.ph + y * 0.004) * 5 + gust) * free;
          const bx = v.x0 + v.side * (Math.sin(y * 0.024 + v.ph) * 5 + Math.sin(y * 0.067 + v.ph2) * 2.5) * scale;
          const dx = bx + wind + v.push[i] - mouse.x, dy = y - mouse.y;
          const d = Math.hypot(dx, dy);
          const reach = 95;
          const target = d < reach ? Math.sign(dx || v.side) * (1 - d / reach) * 26 * (0.25 + free) : 0;
          v.vel[i] += (target - v.push[i]) * 40 * dt;
          v.vel[i] *= Math.pow(0.03, dt);
          v.push[i] += v.vel[i] * dt * 6;
          pts.push([bx + wind + v.push[i], y]);
        }
        ctx!.beginPath();
        ctx!.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
          ctx!.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        ctx!.strokeStyle = ink;
        ctx!.lineWidth = 1.2;
        ctx!.stroke();
        // A curling tendril at the tip.
        const [tx, ty] = pts[pts.length - 1];
        ctx!.beginPath();
        for (let k = 0; k <= 14; k++) {
          const a = k * 0.45 + Math.sin(t * 1.3 + v.ph) * 0.3, r = 7 * scale * (1 - k / 16);
          const px = tx + v.side * (Math.cos(a) - 1) * r * -1, py = ty - 4 - Math.sin(a) * r;
          if (k) ctx!.lineTo(px, py); else ctx!.moveTo(px, py);
        }
        ctx!.lineWidth = 0.7;
        ctx!.stroke();

        for (const o of v.orn) {
          const [px, py] = pts[Math.min(o.i, pts.length - 1)];
          const sway = Math.sin(t * 1.7 + o.ph) * 0.18 + (v.push[o.i] ?? 0) * 0.02 * v.side;
          if (o.kind === "leaf") {
            const a = -Math.PI / 2 + o.dir * (o.ang + sway);
            ctx!.save();
            ctx!.translate(px, py);
            ctx!.rotate(a);
            ctx!.beginPath();
            ctx!.moveTo(0, 0);
            ctx!.quadraticCurveTo(o.len * 0.5, -o.len * 0.32, o.len, 0);
            ctx!.quadraticCurveTo(o.len * 0.5, o.len * 0.32, 0, 0);
            ctx!.fillStyle = faint;
            ctx!.fill();
            ctx!.restore();
            continue;
          }
          const a = -Math.PI / 2 + o.dir * (0.9 + o.ang * 0.5) + sway;
          const fx = px + Math.cos(a) * o.len, fy = py + Math.sin(a) * o.len;
          ctx!.beginPath();
          ctx!.moveTo(px, py);
          ctx!.quadraticCurveTo(px + Math.cos(a) * o.len * 0.5, py + Math.sin(a) * o.len * 0.2, fx, fy);
          ctx!.strokeStyle = ink;
          ctx!.lineWidth = 0.7;
          ctx!.stroke();
          if (o.kind === "bud") {
            ctx!.save();
            ctx!.translate(fx, fy);
            ctx!.rotate(a + Math.PI / 2);
            ctx!.beginPath();
            ctx!.ellipse(0, -3.5 * scale, 1.8 * scale, 4.2 * scale, 0, 0, Math.PI * 2);
            ctx!.fillStyle = petal;
            ctx!.fill();
            ctx!.lineWidth = 0.6;
            ctx!.stroke();
            ctx!.restore();
            continue;
          }
          if (night > 0.05) {
            ctx!.beginPath();
            ctx!.arc(fx, fy, o.r * 1.7, 0, Math.PI * 2);
            ctx!.fillStyle = `rgba(255,250,235,${0.07 * night})`;
            ctx!.fill();
          }
          flower(fx, fy, o.r, o.ph + sway, ink, petal);
        }
      }

      // Dragonflies: hover, then dart; flee a close cursor.
      for (const f of flies) {
        const md = Math.hypot(f.x - mouse.x, f.y - mouse.y);
        if (md < 90 && f.hold > 0) f.hold = 0;
        f.hold -= dt;
        if (f.hold <= 0 && Math.hypot(f.tx - f.x, f.ty - f.y) < 6) newTarget(f);
        if (f.hold <= 0 && md < 90 && Math.hypot(f.tx - f.x, f.ty - f.y) < 40) newTarget(f);
        const ax = (f.tx - f.x) * 9 - f.vx * 4.2, ay = (f.ty - f.y) * 9 - f.vy * 4.2;
        f.vx += ax * dt; f.vy += ay * dt;
        f.x += f.vx * dt + Math.sin(t * 7 + f.tx) * 0.15;
        f.y += f.vy * dt + Math.cos(t * 5.3 + f.ty) * 0.15;
        const sp = Math.hypot(f.vx, f.vy);
        if (sp > 20) f.ang = Math.atan2(f.vy, f.vx);
        f.wing += dt * 60;
        const L = 17 * (scale + 0.15);
        ctx!.save();
        ctx!.translate(f.x, f.y);
        ctx!.rotate(f.ang);
        const flap = 0.55 + 0.45 * Math.abs(Math.sin(f.wing));
        ctx!.fillStyle = night > 0.5 ? `rgba(243,230,208,${0.16 * flap})` : `rgba(62,39,35,${0.1 * flap})`;
        ctx!.strokeStyle = night > 0.5 ? "rgba(243,230,208,0.35)" : "rgba(62,39,35,0.3)";
        ctx!.lineWidth = 0.5;
        for (const [ox, a, len] of [[2, 1.25, 0.62], [2, -1.25, 0.62], [-1, 1.85, 0.55], [-1, -1.85, 0.55]] as const) {
          ctx!.save();
          ctx!.translate(ox, 0);
          ctx!.rotate(a + Math.sin(f.wing) * 0.12);
          ctx!.beginPath();
          ctx!.ellipse(L * len * 0.5, 0, L * len * 0.5, L * 0.09, 0, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.stroke();
          ctx!.restore();
        }
        ctx!.strokeStyle = ink;
        ctx!.lineWidth = 1.6;
        ctx!.beginPath();
        ctx!.moveTo(-L * 0.9, 0);
        ctx!.lineTo(L * 0.25, 0);
        ctx!.stroke();
        ctx!.beginPath();
        ctx!.arc(L * 0.32, 0, 2, 0, Math.PI * 2);
        ctx!.fillStyle = ink;
        ctx!.fill();
        ctx!.restore();
      }

      // Fireflies, only after dark.
      if (night > 0.02) {
        for (const b of bugs) {
          b.x = b.ox + Math.sin(t * 0.3 * b.speed + b.seed) * 40 + Math.sin(t * 0.71 + b.seed * 2) * 14;
          b.y = b.oy + Math.cos(t * 0.27 * b.speed + b.seed * 1.7) * 26;
          const dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 80) { b.ox += (dx / d) * 40 * dt; b.oy += (dy / d) * 40 * dt; }
          const glow = Math.pow(Math.max(0, Math.sin(t * 1.6 * b.speed + b.phase)), 3) * night;
          if (glow < 0.02) continue;
          const g = ctx!.createRadialGradient(b.x, b.y, 0, b.x, b.y, 10);
          g.addColorStop(0, `rgba(240,255,170,${0.95 * glow})`);
          g.addColorStop(0.3, `rgba(214,240,120,${0.4 * glow})`);
          g.addColorStop(1, "rgba(214,240,120,0)");
          ctx!.fillStyle = g;
          ctx!.fillRect(b.x - 10, b.y - 10, 20, 20);
        }
      }

      if (!reduced) raf = requestAnimationFrame(frame);
    }

    const onMove = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const onLeave = () => { mouse.x = mouse.y = -9999; };
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    const onResize = () => { setup(); if (reduced) frame(performance.now()); };
    // Redraw the still frame when the theme flips under reduced motion.
    const mo = new MutationObserver(() => { if (reduced) { night = document.documentElement.dataset.theme === "dark" ? 1 : 0; t = 2; frame(performance.now()); } });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    setup();
    if (reduced) { t = 2; frame(performance.now()); } else raf = requestAnimationFrame(frame);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Hidden on the reading views, where the corners belong to the text.
  const hide = path.startsWith("/shelves/") || path.startsWith("/style-guide");
  return <canvas ref={ref} className={s.garden} aria-hidden="true" hidden={hide} />;
}
