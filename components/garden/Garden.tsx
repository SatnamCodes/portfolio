"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import s from "./Garden.module.css";

// Jasmine vines climbing the left and right edges of every page: they sway in the wind
// and lean away from the cursor, two dragonflies that hover, dart and get curious about a resting
// cursor, and, at night, fireflies that circle it.
// One fixed canvas, no pointer events, nothing over the reading column.

type Orn = { i: number; kind: "leaf" | "flower" | "bud" | "wild"; hue?: string; dir: number; len: number; ang: number; r: number; ph: number };
type Vine = { x0: number; side: 1 | -1; h: number; ph: number; ph2: number; n: number; push: number[]; vel: number[]; orn: Orn[] };
type Fly = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; hold: number; ang: number; wing: number; hue: number; mode: "hover" | "curious" | "flee"; size: number };
type Butterfly = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; wing: number; hue: string; size: number; rest: number; scare: number };
type Bug = { x: number; y: number; vx: number; vy: number; ox: number; oy: number; seed: number; phase: number; speed: number; flash: number; head: number };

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
    const mouse = { x: -9999, y: -9999, speed: 0, still: 0, px: -9999, py: -9999 };
    let sync = 0; // a click makes nearby fireflies flash together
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
      // Small pastel wildflowers among the jasmine, seen by day.
      const WILD = ["#cdb6e6", "#f3c1a8", "#b9d3ec", "#f2dc9b", "#e9b7cf"];
      for (let i = 6; i < n - 2; i += 5 + Math.floor(Math.random() * 6))
        orn.push({ i, kind: "wild", hue: WILD[Math.floor(Math.random() * WILD.length)], dir: Math.random() < 0.5 ? 1 : -1, len: rand(4, 8) * scale, ang: rand(-0.6, 0.6), r: rand(3.2, 4.6) * scale, ph: rand(0, 6.28) });
      orn.push({ i: n - 1, kind: "flower", dir: side, len: 6 * scale, ang: -0.6, r: 7 * scale, ph: rand(0, 6.28) });
      return { x0, side, h, ph: rand(0, 6.28), ph2: rand(0, 6.28), n, push: new Array(n).fill(0), vel: new Array(n).fill(0), orn };
    }

    function setup() {
      dpr = Math.min(3, (window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1));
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
        return { x, y, vx: 0, vy: 0, tx: x, ty: y, hold: rand(0.5, 2), ang: -Math.PI / 2, wing: 0, hue: i ? 168 : 205, mode: "hover" as const, size: rand(0.95, 1.1) };
      });
      butterflies = Array.from({ length: W < 640 ? 2 : 4 }, (_, i) => {
        const b: Butterfly = { x: i % 2 ? W - 60 : 60, y: H * 0.6, vx: 0, vy: 0, tx: 0, ty: 0, wing: rand(0, 6), hue: BFLY[i % BFLY.length], size: rand(0.85, 1.15), rest: rand(1, 3), scare: 0 };
        bflyTarget(b);
        return b;
      });
      bugs = Array.from({ length: W < 640 ? 10 : 22 }, () => {
        const left = Math.random() < 0.5;
        const ox = left ? rand(10, Math.min(W * 0.11, 140)) : W - rand(10, Math.min(W * 0.11, 140));
        const oy = H - rand(20, Math.min(H * 0.6, 520));
        return { x: ox, y: oy, vx: 0, vy: 0, ox, oy, seed: rand(0, 100), phase: rand(0, 6.28), speed: rand(0.6, 1.3), flash: 0, head: 0 };
      });
    }

    function newTarget(f: Fly) {
      const left = Math.random() < 0.5;
      const reach = band();
      f.tx = left ? rand(24, reach) : W - rand(24, reach);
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


    let syncX = 0, syncY = 0;
    let butterflies: Butterfly[] = [];
    const BFLY = ["#f4d3a1", "#cfe0f3", "#e8c9e6", "#fbe6a6"];
    function bflyTarget(b: Butterfly) {
      const left = Math.random() < 0.5, reach = band();
      b.tx = left ? rand(16, reach) : W - rand(16, reach);
      b.ty = rand(H * 0.3, H - 40);
    }
    // A butterfly as it really looks up close: a pointed forewing and a rounded, scalloped hindwing
    // on each side, coloured from a darker base out to the tip, with radiating veins, a dark border
    // dotted white, a furry segmented body and clubbed antennae. Wings fold up as they beat.
    function drawButterfly(b: Butterfly) {
      const c = ctx!;
      const flap = Math.abs(Math.sin(b.wing));
      const s = b.size * 1.05;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(Math.max(-0.6, Math.min(0.6, b.vx / 300)));
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side * (0.18 + 0.82 * flap), 1);
        // hindwing first (it sits under the forewing)
        const hind = new Path2D();
        hind.moveTo(0.3 * s, 0.4 * s);
        hind.bezierCurveTo(3 * s, 0.2 * s, 6.4 * s, 1.6 * s, 6.2 * s, 4.2 * s);
        for (let k = 0; k < 4; k++) hind.quadraticCurveTo((5.6 - k * 1.3) * s, (6.2 - k * 0.2) * s, (4.8 - k * 1.3) * s, (6 - k * 0.35) * s);
        hind.quadraticCurveTo(0.6 * s, 4.4 * s, 0.3 * s, 0.4 * s);
        const fore = new Path2D();
        fore.moveTo(0.3 * s, -0.4 * s);
        fore.bezierCurveTo(2.5 * s, -4.5 * s, 6 * s, -7.6 * s, 8.6 * s, -7.2 * s);
        fore.quadraticCurveTo(9.4 * s, -4.2 * s, 7.6 * s, -1.2 * s);
        fore.quadraticCurveTo(4 * s, 0.4 * s, 0.3 * s, 0.2 * s);
        for (const [path, ox, oy, r] of [[hind, 1, 2, 6.5], [fore, 2, -2, 9.5]] as const) {
          const g = c.createRadialGradient(0, 0, 0.5, ox * s, oy * s, r * s);
          g.addColorStop(0, "rgba(70,55,45,0.85)");
          g.addColorStop(0.25, b.hue);
          g.addColorStop(0.8, b.hue);
          g.addColorStop(1, "rgba(60,45,40,0.9)");
          c.fillStyle = g;
          c.fill(path);
          c.save();
          c.clip(path);
          // dark outer border with a row of white dots, like many whites and blues
          c.strokeStyle = "rgba(55,42,38,0.75)";
          c.lineWidth = 1.5 * s;
          c.stroke(path);
          c.fillStyle = "rgba(255,255,255,0.85)";
          for (let k = 0; k < 4; k++) {
            const u = 0.3 + k * 0.17;
            const px = path === fore ? (2 + u * 6.4) * s : (5.6 - k * 1.3) * s;
            const py = path === fore ? (-2 - u * 4.6) * s : (5.3 - k * 0.25) * s;
            c.beginPath();
            c.arc(px, py, 0.32 * s, 0, Math.PI * 2);
            c.fill();
          }
          // veins radiating from the base
          c.strokeStyle = "rgba(60,48,40,0.35)";
          c.lineWidth = 0.22;
          c.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = path === fore ? -1.45 + k * 0.24 : 0.05 + k * 0.26;
            c.moveTo(0.4 * s, 0);
            c.lineTo(Math.cos(a) * 10 * s, Math.sin(a) * 10 * s);
          }
          c.stroke();
          c.restore();
        }
        c.restore();
      }
      // body: fuzzy thorax, segmented abdomen, head with clubbed antennae
      c.fillStyle = "#3e3129";
      c.beginPath();
      c.ellipse(0, -1.4 * s, 0.9 * s, 1.8 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(0, 2.6 * s, 0.6 * s, 2.6 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(200,180,150,0.35)";
      c.lineWidth = 0.2;
      for (let k = 0; k < 5; k++) {
        c.beginPath();
        c.moveTo(-0.55 * s, (0.8 + k * 0.9) * s);
        c.lineTo(0.55 * s, (0.8 + k * 0.9) * s);
        c.stroke();
      }
      c.beginPath();
      c.arc(0, -3.6 * s, 0.75 * s, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#3e3129";
      c.lineWidth = 0.35;
      c.beginPath();
      for (const d of [-1, 1]) {
        c.moveTo(0, -4 * s);
        c.quadraticCurveTo(d * 1.2 * s, -7 * s, d * 2.3 * s, -8.2 * s);
      }
      c.stroke();
      for (const d of [-1, 1]) {
        c.beginPath();
        c.arc(d * 2.3 * s, -8.2 * s, 0.38 * s, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    // The insects live beside the vines: a band along each side edge, never the middle.
    const band = () => Math.min(W * 0.13, 170);
    const inBand = (x: number) => x < band() + 20 || x > W - band() - 20;
    const clampX = (x: number, nearLeft: boolean) =>
      nearLeft ? Math.min(Math.max(x, 12), band()) : Math.max(Math.min(x, W - 12), W - band());

    function drawDragonfly(f: Fly, sp: number) {
      const L = (W < 640 ? 12 : 19) * f.size;
      const flying = sp > 35;
      ctx!.save();
      ctx!.translate(f.x, f.y);
      ctx!.rotate(f.ang);

      // Wings: fore and hind pairs, clear with faint veins and a dark pterostigma near the tip.
      const beat = Math.sin(f.wing);
      for (const [base, spread, len, wid] of [[L * 0.12, 1.42, 0.78, 0.13], [-L * 0.02, 1.68, 0.74, 0.17]] as const) {
        for (const s of [1, -1]) {
          ctx!.save();
          ctx!.translate(base, 0);
          const flex = flying ? beat * 0.35 : beat * 0.03;
          ctx!.rotate(s * (spread + flex));
          const wl = L * len;
          ctx!.scale(1, flying ? 0.55 + 0.45 * Math.abs(Math.cos(f.wing)) : 1);
          const g = ctx!.createLinearGradient(0, 0, wl, 0);
          g.addColorStop(0, `hsla(${f.hue},40%,${night > 0.5 ? 80 : 60}%,0.32)`);
          g.addColorStop(1, `hsla(${f.hue + 30},30%,${night > 0.5 ? 92 : 85}%,0.16)`);
          ctx!.beginPath();
          ctx!.moveTo(0, 0);
          ctx!.bezierCurveTo(wl * 0.3, -L * wid * 1.2, wl * 0.85, -L * wid, wl, -L * wid * 0.25);
          ctx!.bezierCurveTo(wl * 1.02, L * wid * 0.4, wl * 0.4, L * wid * 0.7, 0, 0);
          ctx!.fillStyle = g;
          ctx!.fill();
          ctx!.strokeStyle = night > 0.5 ? "rgba(230,240,240,0.35)" : "rgba(60,70,70,0.32)";
          ctx!.lineWidth = 0.5;
          ctx!.stroke();
          // Veins: a strong leading edge, long veins along the wing and a fine net of cross-veins,
          // with a faint rainbow sheen like real dragonfly wings catching light.
          ctx!.beginPath();
          ctx!.moveTo(0, 0); ctx!.lineTo(wl * 0.96, -L * wid * 0.45);
          ctx!.moveTo(wl * 0.15, 0); ctx!.lineTo(wl * 0.8, L * wid * 0.18);
          ctx!.moveTo(wl * 0.1, -L * wid * 0.2); ctx!.lineTo(wl * 0.9, -L * wid * 0.1);
          ctx!.lineWidth = 0.35;
          ctx!.stroke();
          ctx!.beginPath();
          for (let k = 1; k < 14; k++) {
            const u = k / 14;
            ctx!.moveTo(wl * u, -L * wid * (0.9 - u * 0.5));
            ctx!.lineTo(wl * (u + 0.02), L * wid * (0.55 - u * 0.4));
          }
          ctx!.lineWidth = 0.16;
          ctx!.stroke();
          const sheen = ctx!.createLinearGradient(0, -L * wid, wl, L * wid);
          sheen.addColorStop(0.2, "rgba(255,120,200,0)");
          sheen.addColorStop(0.45, "rgba(160,120,255,0.10)");
          sheen.addColorStop(0.6, "rgba(120,255,210,0.10)");
          sheen.addColorStop(0.8, "rgba(255,230,120,0)");
          ctx!.fillStyle = sheen;
          ctx!.beginPath();
          ctx!.moveTo(0, 0);
          ctx!.bezierCurveTo(wl * 0.3, -L * wid * 1.2, wl * 0.85, -L * wid, wl, -L * wid * 0.25);
          ctx!.bezierCurveTo(wl * 1.02, L * wid * 0.4, wl * 0.4, L * wid * 0.7, 0, 0);
          ctx!.fill();
          // Pterostigma.
          ctx!.fillStyle = night > 0.5 ? "rgba(240,220,200,0.7)" : "rgba(50,35,30,0.75)";
          ctx!.fillRect(wl * 0.8, -L * wid * 0.62, wl * 0.08, L * 0.025 + 0.6);
          ctx!.restore();
        }
      }

      // Abdomen: ten tapering segments with dark rings.
      const segs = 10;
      for (let i = segs - 1; i >= 0; i--) {
        const u = i / segs;
        const x = -L * 0.12 - u * L * 0.9;
        const w = L * (0.055 - u * 0.025);
        ctx!.beginPath();
        ctx!.ellipse(x, Math.sin(t * 2 + i * 0.4) * 0.25, L * 0.05, w, 0, 0, Math.PI * 2);
        ctx!.fillStyle = `hsl(${f.hue},${70 - u * 20}%,${night > 0.5 ? 58 : 42}%)`;
        ctx!.fill();
        ctx!.fillStyle = `hsla(${f.hue},50%,12%,0.55)`;
        ctx!.fillRect(x - L * 0.045, -w, L * 0.012, w * 2);
        // a glint along the top, like a metallic body
        ctx!.fillStyle = "rgba(255,255,255,0.28)";
        ctx!.fillRect(x - L * 0.03, -w * 0.7, L * 0.05, w * 0.35);
      }
      // Thorax.
      const th = ctx!.createLinearGradient(0, -L * 0.1, 0, L * 0.1);
      th.addColorStop(0, `hsl(${f.hue + 15},55%,${night > 0.5 ? 62 : 48}%)`);
      th.addColorStop(1, `hsl(${f.hue - 10},60%,${night > 0.5 ? 40 : 26}%)`);
      ctx!.beginPath();
      ctx!.ellipse(L * 0.04, 0, L * 0.14, L * 0.085, 0, 0, Math.PI * 2);
      ctx!.fillStyle = th;
      ctx!.fill();
      // Head with two large compound eyes.
      for (const s of [1, -1]) {
        ctx!.beginPath();
        ctx!.arc(L * 0.22, s * L * 0.045, L * 0.058, 0, Math.PI * 2);
        ctx!.fillStyle = `hsl(${f.hue - 25},55%,${night > 0.5 ? 55 : 35}%)`;
        ctx!.fill();
        ctx!.beginPath();
        ctx!.arc(L * 0.235, s * L * 0.035, L * 0.018, 0, Math.PI * 2);
        ctx!.fillStyle = "rgba(255,255,255,0.55)";
        ctx!.fill();
      }
      ctx!.restore();
    }

    function drawFirefly(b: Bug, glow: number) {
      // The light, from the tip of the abdomen.
      const tx = b.x - Math.cos(b.head) * 2.2, ty = b.y - Math.sin(b.head) * 2.2;
      if (glow > 0.02) {
        const R = 6 + glow * 16;
        const g = ctx!.createRadialGradient(tx, ty, 0, tx, ty, R);
        g.addColorStop(0, `rgba(250,255,190,${0.95 * glow})`);
        g.addColorStop(0.18, `rgba(222,245,110,${0.6 * glow})`);
        g.addColorStop(0.5, `rgba(180,225,80,${0.16 * glow})`);
        g.addColorStop(1, "rgba(180,225,80,0)");
        ctx!.fillStyle = g;
        ctx!.fillRect(tx - R, ty - R, R * 2, R * 2);
      }
      // The beetle: dark body, orange shield behind the head, faint wings.
      ctx!.save();
      ctx!.translate(b.x, b.y);
      ctx!.rotate(b.head);
      ctx!.globalAlpha = 0.85 * night;
      ctx!.fillStyle = "rgba(235,235,215,0.16)";
      ctx!.beginPath();
      ctx!.ellipse(-0.5, -2, 2.6, 1.2, -0.5 + Math.sin(t * 60 + b.seed) * 0.3, 0, Math.PI * 2);
      ctx!.ellipse(-0.5, 2, 2.6, 1.2, 0.5 - Math.sin(t * 60 + b.seed) * 0.3, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.fillStyle = "#2a2420";
      ctx!.beginPath();
      ctx!.ellipse(-0.6, 0, 2.8, 1.25, 0, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.fillStyle = "#c9743a";
      ctx!.beginPath();
      ctx!.ellipse(2.2, 0, 1, 1.05, 0, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.fillStyle = `rgba(240,250,170,${0.5 + glow * 0.5})`;
      ctx!.beginPath();
      ctx!.ellipse(-2.6, 0, 1.1, 1, 0, 0, Math.PI * 2);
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
      const stem = night > 0.5 ? "#7f9a62" : "#6f8f4f";
      const leafC = night > 0.5 ? "#55704a" : "#93b46f";
      const petalInk = night > 0.5 ? "rgba(255,255,255,0.35)" : "#d9cfc4";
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
        ctx!.strokeStyle = stem;
        ctx!.lineWidth = 1.3;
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
            ctx!.fillStyle = leafC;
            ctx!.fill();
            ctx!.strokeStyle = stem;
            ctx!.lineWidth = 0.5;
            ctx!.beginPath();
            ctx!.moveTo(0, 0);
            ctx!.lineTo(o.len * 0.9, 0);
            ctx!.stroke();
            ctx!.restore();
            continue;
          }
          const a = -Math.PI / 2 + o.dir * (0.9 + o.ang * 0.5) + sway;
          const fx = px + Math.cos(a) * o.len, fy = py + Math.sin(a) * o.len;
          ctx!.beginPath();
          ctx!.moveTo(px, py);
          ctx!.quadraticCurveTo(px + Math.cos(a) * o.len * 0.5, py + Math.sin(a) * o.len * 0.2, fx, fy);
          ctx!.strokeStyle = stem;
          ctx!.lineWidth = 0.7;
          ctx!.stroke();
          if (o.kind === "wild") {
            const day = 1 - night;
            if (day < 0.03) continue;
            ctx!.save();
            ctx!.globalAlpha = day;
            ctx!.translate(fx, fy);
            ctx!.rotate(o.ph + sway);
            for (let k = 0; k < 5; k++) {
              ctx!.rotate((Math.PI * 2) / 5);
              ctx!.beginPath();
              ctx!.ellipse(0, -o.r * 0.55, o.r * 0.42, o.r * 0.58, 0, 0, Math.PI * 2);
              ctx!.fillStyle = o.hue!;
              ctx!.fill();
            }
            ctx!.beginPath();
            ctx!.arc(0, 0, o.r * 0.22, 0, Math.PI * 2);
            ctx!.fillStyle = "#f7e7a6";
            ctx!.fill();
            ctx!.restore();
            continue;
          }
          if (o.kind === "bud") {
            ctx!.save();
            ctx!.translate(fx, fy);
            ctx!.rotate(a + Math.PI / 2);
            ctx!.beginPath();
            ctx!.ellipse(0, -3.5 * scale, 1.8 * scale, 4.2 * scale, 0, 0, Math.PI * 2);
            ctx!.fillStyle = night > 0.5 ? "#e8b9c4" : "#f4c9d3";
            ctx!.fill();
            ctx!.lineWidth = 0.6;
            ctx!.stroke();
            ctx!.restore();
            continue;
          }
          if (night > 0.05) {
            ctx!.beginPath();
            ctx!.arc(fx, fy, o.r * 1.7, 0, Math.PI * 2);
            ctx!.fillStyle = `rgba(255,250,235,${0.035 * night})`;
            ctx!.fill();
          }
          flower(fx, fy, o.r, o.ph + sway, petalInk, petal);
        }
      }

      // Cursor: how fast it moves, and how long it has rested.
      const mvx = mouse.x - mouse.px, mvy = mouse.y - mouse.py;
      mouse.speed = mouse.speed * 0.85 + (Math.hypot(mvx, mvy) / Math.max(dt, 0.001)) * 0.15;
      mouse.still = mouse.speed < 40 ? mouse.still + dt : 0;
      mouse.px = mouse.x; mouse.py = mouse.y;
      const onScreen = mouse.x > -999;
      sync = Math.max(0, sync - dt);

      // Dragonflies. They hover and dart in straight lines; a sudden cursor scares them off, a
      // cursor that has rested for a while draws the nearest one in to hover and look at it.
      let curiousTaken = false;
      for (const f of flies) {
        const md = Math.hypot(f.x - mouse.x, f.y - mouse.y);
        if (onScreen && md < 175 && (mouse.speed > 140 || md < 70)) {
          f.mode = "flee";
          const a = Math.atan2(f.y - mouse.y, f.x - mouse.x) + rand(-0.5, 0.5);
          f.tx = clampX(f.x + Math.cos(a) * rand(80, 160), f.x < W / 2);
          f.ty = Math.min(H - 30, Math.max(H * 0.3, f.y + Math.sin(a) * rand(140, 240)));
          f.hold = rand(1.5, 2.5);
        } else if (onScreen && !curiousTaken && mouse.still > 1.4 && md < 420 && inBand(mouse.x) && (mouse.x < W / 2) === (f.x < W / 2) && f.mode !== "flee") {
          f.mode = "curious";
          curiousTaken = true;
          const side = f.x < mouse.x ? -1 : 1;
          f.tx = clampX(mouse.x + side * 46 + Math.sin(t * 0.9) * 6, mouse.x < W / 2);
          f.ty = mouse.y - 18 + Math.cos(t * 1.3) * 5;
        } else if (f.mode === "curious") {
          f.mode = "hover";
          newTarget(f);
        }
        f.hold -= dt;
        const dist = Math.hypot(f.tx - f.x, f.ty - f.y);
        if (f.mode === "flee" && dist < 10) f.mode = "hover";
        if (f.mode === "hover" && f.hold <= 0 && dist < 6) newTarget(f);
        // Darting: stiff spring, strong damping. Hovering: tiny jitter.
        const k = f.mode === "flee" ? 26 : 11, c = f.mode === "flee" ? 7 : 5.2;
        f.vx += ((f.tx - f.x) * k - f.vx * c) * dt;
        f.vy += ((f.ty - f.y) * k - f.vy * c) * dt;
        f.x += f.vx * dt + Math.sin(t * 9 + f.hue) * 0.12;
        f.y += f.vy * dt + Math.cos(t * 7 + f.hue) * 0.12;
        const fl = f.x < W / 2, fx2 = clampX(f.x, fl);
        if (fx2 !== f.x) { f.x = fx2; f.vx *= -0.3; }
        const sp = Math.hypot(f.vx, f.vy);
        let want = f.ang;
        if (sp > 35) want = Math.atan2(f.vy, f.vx);
        else if (f.mode === "curious") want = Math.atan2(mouse.y - f.y, mouse.x - f.x);
        let da = want - f.ang;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        f.ang += da * Math.min(1, dt * 8);
        f.wing += dt * (sp > 35 ? 95 : 70);
        drawDragonfly(f, sp);
      }

      // Butterflies, by day: they drift and flutter between the vines and bolt from the slightest
      // approach of the cursor.
      const day = 1 - night;
      if (day > 0.05) {
        ctx!.globalAlpha = day;
        for (const b of butterflies) {
          const md = Math.hypot(b.x - mouse.x, b.y - mouse.y);
          if (onScreen && md < 150) {
            b.scare = 1.2;
            const a = Math.atan2(b.y - mouse.y, b.x - mouse.x);
            b.tx = clampX(b.x + Math.cos(a) * 160, b.x < W / 2);
            b.ty = Math.max(H * 0.25, Math.min(H - 30, b.y + Math.sin(a) * 140 - 40));
          }
          b.scare = Math.max(0, b.scare - dt);
          b.rest -= dt;
          if (b.rest <= 0 && Math.hypot(b.tx - b.x, b.ty - b.y) < 12) { bflyTarget(b); b.rest = rand(1.5, 4); }
          const k = b.scare > 0 ? 7 : 1.6;
          b.vx += ((b.tx - b.x) * k - b.vx * (b.scare > 0 ? 3 : 1.8)) * dt + Math.sin(t * 3 + b.size * 9) * 30 * dt;
          b.vy += ((b.ty - b.y) * k - b.vy * (b.scare > 0 ? 3 : 1.8)) * dt + Math.cos(t * 4.2 + b.size * 5) * 40 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.x = clampX(b.x, b.x < W / 2);
          b.wing += dt * (b.scare > 0 ? 38 : 14);
          drawButterfly(b);
        }
        ctx!.globalAlpha = 1;
      }

      // Fireflies, only after dark. They wander slowly and flash in pairs; a resting cursor is a
      // light they drift towards and circle; a fast one scatters them; a click flashes them together.
      if (night > 0.02) {
        for (const b of bugs) {
          const dx = mouse.x - b.x, dy = mouse.y - b.y, d = Math.hypot(dx, dy) || 1;
          let ax = Math.sin(t * 0.37 * b.speed + b.seed) * 14 + (b.ox - b.x) * 0.25;
          let ay = Math.cos(t * 0.31 * b.speed + b.seed * 1.7) * 10 - 3 + (b.oy - b.y) * 0.25;
          if (onScreen && d < 260 && inBand(mouse.x)) {
            if (mouse.speed > 500 && d < 140) { ax -= (dx / d) * 260; ay -= (dy / d) * 260; }
            else if (mouse.still > 0.6) {
              // Orbit at ~40px, each at its own angle.
              const orbit = 34 + (b.seed % 3) * 10;
              const pull = (d - orbit) * 1.4;
              ax += (dx / d) * pull + (-dy / d) * 22;
              ay += (dy / d) * pull + (dx / d) * 22;
            }
          }
          b.vx += (ax - b.vx * 1.6) * dt;
          b.vy += (ay - b.vy * 1.6) * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          const bx2 = clampX(b.x, b.ox < W / 2);
          if (bx2 !== b.x) { b.x = bx2; b.vx *= -0.5; }
          if (Math.hypot(b.vx, b.vy) > 2) b.head = Math.atan2(b.vy, b.vx);
          // Double-flash pattern; synced after a click.
          const cyc = (t * 0.55 * b.speed + b.phase) % 3;
          let glow = Math.max(0, Math.sin(Math.min(cyc, 0.5) * 2 * Math.PI)) * (cyc < 0.5 ? 1 : 0)
            + Math.max(0, Math.sin(Math.min(Math.max(cyc - 0.7, 0), 0.5) * 2 * Math.PI)) * (cyc > 0.7 && cyc < 1.2 ? 0.8 : 0);
          if (sync > 0 && Math.hypot(b.x - syncX, b.y - syncY) < 300) glow = Math.max(glow, Math.pow(Math.sin(sync * Math.PI), 2));
          b.flash = glow;
          drawFirefly(b, glow * night);
        }
      }

      if (!reduced) raf = requestAnimationFrame(frame);
    }

    const onMove = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const onLeave = () => { mouse.x = mouse.y = mouse.px = mouse.py = -9999; mouse.still = 0; };
    const onClick = (e: PointerEvent) => { sync = 1; syncX = e.clientX; syncY = e.clientY; };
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
    window.addEventListener("pointerdown", onClick, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onClick);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // Hidden on the reading views, where the corners belong to the text.
  const hide = path.startsWith("/shelves/") || path.startsWith("/style-guide");
  return <canvas ref={ref} className={s.garden} aria-hidden="true" hidden={hide} />;
}
