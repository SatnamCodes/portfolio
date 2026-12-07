"use client";

import { useEffect, useRef } from "react";

// Four old oaks standing on the footer line, painted once on a canvas in fine detail: furrowed bark
// on trunks and limbs, and crowns built from thousands of small leaves, each shaded by where it sits
// against the light. Repainted for night when the theme flips.

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

type Limb = { x0: number; y0: number; x1: number; y1: number; w0: number; w1: number; depth: number };
type Tuft = { x: number; y: number; r: number; depth: number };

function grow(seed: number, x: number, ground: number, scale: number) {
  const r = rng(seed);
  const limbs: Limb[] = [];
  const tufts: Tuft[] = [];
  const go = (x0: number, y0: number, ang: number, len: number, w: number, depth: number) => {
    // A limb in two kinked pieces, tapering.
    const k = ang + (r() - 0.5) * 0.45;
    const xm = x0 + Math.cos(k) * len * 0.5, ym = y0 + Math.sin(k) * len * 0.5;
    const x1 = xm + Math.cos(ang) * len * 0.5, y1 = ym + Math.sin(ang) * len * 0.5;
    const wm = w * 0.86, w1 = w * 0.7;
    limbs.push({ x0, y0, x1: xm, y1: ym, w0: w, w1: wm, depth }, { x0: xm, y0: ym, x1, y1, w0: wm, w1, depth });
    if (depth === 0) {
      tufts.push({ x: x1, y: y1, r: (14 + r() * 10) * scale, depth });
      return;
    }
    if (depth <= 3) tufts.push({ x: xm, y: ym, r: (12 + r() * 9) * scale, depth });
    const n = depth >= 4 ? 3 : 2 + (r() < 0.45 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const spread = (i / (n - 1 || 1) - 0.5) * (depth >= 4 ? 2.1 : 1.5);
      let a = ang + spread + (r() - 0.5) * 0.35;
      a += a < -Math.PI / 2 ? -0.14 : 0.14; // old oaks reach out, not up
      go(x1, y1, a, len * (0.68 + r() * 0.14), w1 * 0.66, depth - 1);
    }
  };
  go(x, ground + 4, -Math.PI / 2 + (r() - 0.5) * 0.1, 56 * scale, 17 * scale, 5);
  return { limbs, tufts, r };
}

type Pal = { barkDark: string; barkMid: string; barkLight: string; leaves: string[]; shadow: string; sky: number };
const DAY: Pal = {
  barkDark: "#2a221b", barkMid: "#4d4238", barkLight: "#8a7b68",
  leaves: ["#1d2f15", "#2c4520", "#3f5f2a", "#5a7d36", "#7f9f48", "#a9c063"],
  shadow: "rgba(30,24,16,0.35)", sky: 0,
};
const NIGHT: Pal = {
  barkDark: "#0d0b0a", barkMid: "#1c1915", barkLight: "#3d3c3a",
  leaves: ["#0a100b", "#101a11", "#172417", "#22321f", "#34452f", "#4f6248"],
  shadow: "rgba(0,0,0,0.5)", sky: 1,
};

function paint(cv: HTMLCanvasElement) {
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const W = cv.clientWidth, H = cv.clientHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const pal = document.documentElement.dataset.theme === "dark" ? NIGHT : DAY;
  const ground = H - 1;
  const s = Math.min(1.15, H / 260);
  // Light comes from the upper left.
  const L = { x: -0.62, y: -0.78 };

  const xs = [0.1, 0.33, 0.56, 0.8];
  const sizes = [1, 1.12, 0.92, 1.04];
  const trees = xs.map((fx, i) => grow(13 + i * 29, fx * W, ground, s * sizes[i]));

  // Fill each crown's heart: a few large clusters around the middle of its foliage.
  for (const t of trees) {
    const n = t.tufts.length;
    const mx = t.tufts.reduce((a, b) => a + b.x, 0) / n, my = t.tufts.reduce((a, b) => a + b.y, 0) / n;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      t.tufts.push({ x: mx + Math.cos(a) * 34 * s, y: my + Math.sin(a) * 20 * s + 6 * s, r: 24 * s, depth: 9 });
    }
    t.tufts.push({ x: mx, y: my + 8 * s, r: 30 * s, depth: 9 });
  }

  for (const t of trees) {
    const r = t.r;
    // Shadow pooled under the crown.
    const cx = t.limbs[0].x0;
    const g = ctx.createRadialGradient(cx + 20 * s, ground, 2, cx + 20 * s, ground, 110 * s);
    g.addColorStop(0, pal.shadow);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx + 20 * s, ground, 120 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back foliage: the shaded inside of the crown, drawn first.
    for (const tf of t.tufts) leafCluster(ctx, r, tf.x + 4 * s, tf.y + 6 * s, tf.r * 1.1, pal, L, 0.15, 40);

    // Limbs, thickest first, with bark.
    const limbs = [...t.limbs].sort((a, b) => b.depth - a.depth);
    for (const b of limbs) bark(ctx, r, b, pal, L);

    // Front foliage, lit from the light side.
    for (const tf of t.tufts) leafCluster(ctx, r, tf.x, tf.y, tf.r, pal, L, 1, 90);
  }

  // A fringe of grass along the line.
  for (let x = 0; x < W; x += 2.2) {
    const h = (3 + Math.random() * 7) * s;
    ctx.strokeStyle = pal.leaves[2 + Math.floor(Math.random() * 3)];
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, ground);
    ctx.quadraticCurveTo(x + 1, ground - h * 0.6, x + (Math.random() - 0.3) * 3, ground - h);
    ctx.stroke();
  }
}

function bark(ctx: CanvasRenderingContext2D, r: () => number, b: Limb, pal: Pal, L: { x: number; y: number }) {
  const dx = b.x1 - b.x0, dy = b.y1 - b.y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // across the limb
  // Body: a tapered quad shaded across its width (lit edge toward the light).
  const lit = nx * L.x + ny * L.y > 0 ? 1 : -1;
  const g = ctx.createLinearGradient(b.x0 + nx * b.w0 * 0.5 * lit, b.y0 + ny * b.w0 * 0.5 * lit, b.x0 - nx * b.w0 * 0.5 * lit, b.y0 - ny * b.w0 * 0.5 * lit);
  g.addColorStop(0, pal.barkLight);
  g.addColorStop(0.35, pal.barkMid);
  g.addColorStop(1, pal.barkDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(b.x0 + (nx * b.w0) / 2, b.y0 + (ny * b.w0) / 2);
  ctx.lineTo(b.x1 + (nx * b.w1) / 2, b.y1 + (ny * b.w1) / 2);
  ctx.arc(b.x1, b.y1, b.w1 / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI);
  ctx.lineTo(b.x0 - (nx * b.w0) / 2, b.y0 - (ny * b.w0) / 2);
  ctx.closePath();
  ctx.fill();
  if (b.w0 < 2.4) return;
  // Furrows: long dark cracks running with the grain, broken into plates, with lit ridges between.
  const furrows = Math.max(2, Math.round(b.w0 / 2.2));
  for (let f = 0; f < furrows; f++) {
    const u = (f + 0.5) / furrows - 0.5;
    let t0 = 0;
    while (t0 < 1) {
      const seg = 0.08 + r() * 0.2;
      const t1 = Math.min(1, t0 + seg);
      const w0 = b.w0 + (b.w1 - b.w0) * t0, w1 = b.w0 + (b.w1 - b.w0) * t1;
      const jit = (r() - 0.5) * 0.12;
      const ax = b.x0 + dx * t0 + nx * (u + jit) * w0, ay = b.y0 + dy * t0 + ny * (u + jit) * w0;
      const bx = b.x0 + dx * t1 + nx * (u + jit * 0.5) * w1, by = b.y0 + dy * t1 + ny * (u + jit * 0.5) * w1;
      ctx.strokeStyle = pal.barkDark;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = Math.max(0.4, b.w0 * 0.05);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      // ridge highlight beside the crack, on the lit side
      ctx.strokeStyle = pal.barkLight;
      ctx.globalAlpha = 0.22 * (u * lit < 0 ? 1.4 : 0.5);
      ctx.lineWidth = Math.max(0.3, b.w0 * 0.03);
      ctx.beginPath();
      ctx.moveTo(ax + nx * 0.9, ay + ny * 0.9);
      ctx.lineTo(bx + nx * 0.9, by + ny * 0.9);
      ctx.stroke();
      ctx.globalAlpha = 1;
      t0 = t1 + 0.02 + r() * 0.04;
    }
  }
  // A few knots and moss on the big limbs.
  if (b.w0 > 9 && r() < 0.6) {
    const t = 0.3 + r() * 0.4;
    const kx = b.x0 + dx * t + nx * (r() - 0.5) * b.w0 * 0.4, ky = b.y0 + dy * t + ny * (r() - 0.5) * b.w0 * 0.4;
    ctx.fillStyle = pal.barkDark;
    ctx.beginPath();
    ctx.ellipse(kx, ky, b.w0 * 0.12, b.w0 * 0.18, Math.atan2(dy, dx), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.barkLight;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function leafCluster(
  ctx: CanvasRenderingContext2D,
  r: () => number,
  cx: number,
  cy: number,
  rad: number,
  pal: Pal,
  L: { x: number; y: number },
  bright: number,
  n: number,
) {
  for (let i = 0; i < n; i++) {
    // Leaves fill a slightly flattened dome.
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
    const x = cx + Math.cos(a) * d * 1.15, y = cy + Math.sin(a) * d * 0.85;
    // How much this leaf faces the light: its offset from the cluster's centre, toward the light.
    const face = ((x - cx) * L.x + (y - cy) * L.y) / rad; // −1 … 1
    let k = Math.round(((face + 1) / 2) * (pal.leaves.length - 1) * bright + (r() - 0.5) * 1.6);
    k = Math.max(0, Math.min(pal.leaves.length - 1, k));
    ctx.fillStyle = pal.leaves[k];
    const size = 2.2 + r() * 2.2;
    const rot = r() * Math.PI;
    // An oak leaf at this size: a lobed oval, made of three overlapping lobes.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
    ctx.ellipse(-size * 0.45, 0, size * 0.42, size * 0.7, 0.4, 0, Math.PI * 2);
    ctx.ellipse(size * 0.45, 0, size * 0.42, size * 0.7, -0.4, 0, Math.PI * 2);
    ctx.fill();
    if (k >= pal.leaves.length - 2 && bright === 1) {
      // a glint on the leaves that catch the light
      ctx.fillStyle = "rgba(255,255,230,0.18)";
      ctx.beginPath();
      ctx.ellipse(-size * 0.2, -size * 0.15, size * 0.4, size * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function Oaks({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const run = () => paint(cv);
    run();
    const ro = new ResizeObserver(run);
    ro.observe(cv);
    const mo = new MutationObserver(run);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
