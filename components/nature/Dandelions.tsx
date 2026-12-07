"use client";

import { useEffect, useRef } from "react";

// A few dandelion clocks standing on the footer line. Touch one with the cursor and its seeds let
// go: each little parachute lifts off on the wind, turning and drifting up and away across the page.
// The bare stem grows a new clock after a while.

type Seed = { a: number; len: number }; // angle and stalk length on the head
type Flying = { x: number; y: number; vx: number; vy: number; rot: number; spin: number; life: number; max: number; size: number };
type Clock = { fx: number; h: number; lean: number; seeds: Seed[]; bare: number; phase: number; fluff: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function makeSeeds(): Seed[] {
  // Spread evenly over the sphere, seen side-on: golden-angle spiral.
  const n = typeof window !== "undefined" && window.innerWidth < 640 ? 70 : 140;
  // A clock is a ball of seeds: those pointing towards you look short, so the face fills in
  // with fluff instead of being a ring.
  return Array.from({ length: n }, (_, i) => {
    const u = rand(-1, 1);
    return { a: i * 2.39996 + rand(-0.05, 0.05), len: Math.max(0.22, Math.sqrt(1 - u * u)) };
  });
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
      // Draw at the screen's real density times any pinch-zoom, at least 2x, so the clocks stay
      // crisp when zoomed in (capped at 4x to keep it light).
      dpr = Math.min(3, (window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1));
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const phone = window.innerWidth < 640;
    const clocks: Clock[] = (phone ? [0.08, 0.4, 0.66] : [0.07, 0.24, 0.41, 0.66, 0.93]).map((fx) => ({
      fx, h: rand(48, 70), lean: rand(-0.12, 0.12), seeds: makeSeeds(), bare: 0, phase: rand(0, 6), fluff: 1,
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
    window.visualViewport?.addEventListener("resize", resize);

    const HEAD = phone ? 9 : 13;
    const REGROW = reduced ? 4 : 18;

    // Grass along the footer line: a sparse meadow edge plus thick tufts around each dandelion,
    // so the clocks rise out of grass instead of standing on bare paper.
    type Blade = { x: number; h: number; lean: number; w: number; tone: number; ph: number; front: boolean };
    let blades: Blade[] = [];
    const sow = () => {
      blades = [];
      const meadow = Math.round(W / (phone ? 6 : 4));
      for (let i = 0; i < meadow; i++)
        blades.push({ x: rand(0, W), h: rand(6, 20), lean: rand(-0.25, 0.25), w: rand(1.2, 2.4), tone: Math.random(), ph: rand(0, 6), front: false });
      for (const c of clocks)
        for (let i = 0; i < 46; i++) {
          const d = (Math.random() - 0.5) * (Math.random() * 90);
          blades.push({ x: c.fx * W + d, h: rand(14, 38) * (1 - Math.abs(d) / 70), lean: rand(-0.35, 0.35) + d * 0.004, w: rand(1.4, 3), tone: Math.random(), ph: rand(0, 6), front: i % 3 === 0 });
        }
      blades.sort((a, b) => a.tone - b.tone);
    };
    sow();
    window.addEventListener("resize", sow);
    const grass = (front: boolean, night: boolean, line: number) => {
      for (const b of blades) {
        if (b.front !== front || b.h < 4) continue;
        // wind sway, plus blades bend away from a cursor brushing through them
        let bend = b.lean + Math.sin(t * 1.6 + b.ph + b.x * 0.02) * 0.08;
        const dx = b.x - mouse.x, dy = line - b.h * 0.6 - mouse.y;
        if (Math.abs(dx) < 40 && Math.abs(dy) < 40) bend += Math.sign(dx || 1) * (1 - Math.abs(dx) / 40) * 0.7;
        const tx = b.x + Math.sin(bend) * b.h, ty = line - Math.cos(bend) * b.h;
        const l = night ? 14 + b.tone * 12 : 30 + b.tone * 22;
        ctx.fillStyle = `hsl(${85 + b.tone * 25 - (b.tone > 0.93 ? 40 : 0)} ${night ? 22 : b.tone > 0.93 ? 45 : 38}% ${l}%)`; // a few dry, straw-coloured blades
        ctx.beginPath();
        ctx.moveTo(b.x - b.w, line);
        ctx.quadraticCurveTo(b.x + Math.sin(bend) * b.h * 0.5 - b.w * 0.4, line - b.h * 0.55, tx, ty);
        ctx.quadraticCurveTo(b.x + Math.sin(bend) * b.h * 0.5 + b.w * 0.4, line - b.h * 0.5, b.x + b.w, line);
        ctx.fill();
      }
    };

    // A full clock is ~140 seeds of fine curves: costly to draw every frame. Once it's fully open
    // it's painted once into its own small bitmap (at the current sharpness) and just placed.
    const paintHead = (g2: CanvasRenderingContext2D, hx: number, hy: number, c: Clock, night: boolean) => {
            g2.lineWidth = 0.35;
            for (const sd of c.seeds) {
              const k = 0.3 + 0.7 * (1 - Math.pow(1 - c.fluff, 3)); // seeds unfold outward as the clock opens
              const ex = hx + Math.cos(sd.a) * HEAD * sd.len * k, ey = hy + Math.sin(sd.a) * HEAD * sd.len * 0.92 * k;
              if (!night) {
                g2.strokeStyle = "rgba(110,100,80,0.35)";
                g2.beginPath();
                g2.moveTo(hx, hy);
                g2.lineTo(ex + 0.4, ey + 0.4);
                g2.stroke();
              }
              g2.fillStyle = night ? "rgba(120,105,80,0.8)" : "rgba(130,105,70,0.9)";
              g2.beginPath();
              g2.ellipse(hx + Math.cos(sd.a) * 1.6 * k, hy + Math.sin(sd.a) * 1.6 * k, 0.9, 0.35, sd.a, 0, Math.PI * 2);
              g2.fill();
              g2.strokeStyle = night ? "rgba(230,232,240,0.7)" : "rgba(255,255,255,0.95)";
              g2.beginPath();
              g2.moveTo(hx, hy);
              g2.lineTo(ex, ey);
              g2.stroke();
              parachute(ctx, ex, ey, sd.a, 3.2 * k, (night ? 0.5 : 0.8) * c.fluff);
            }
            // a soft bloom so the white head reads against cream paper
            const g = g2.createRadialGradient(hx, hy, 2, hx, hy, HEAD + 5);
            g.addColorStop(0, "rgba(255,255,255,0)");
            g.addColorStop(0.8, night ? "rgba(220,225,240,0.04)" : "rgba(160,150,130,0.07)");
            g.addColorStop(1, "rgba(0,0,0,0)");
            g2.fillStyle = g;
            g2.beginPath();
            g2.arc(hx, hy, HEAD + 5, 0, Math.PI * 2);
            g2.fill();
          };
    const sprites = new Map<Clock, { cv: HTMLCanvasElement; key: string }>();
    const SP = HEAD + 10;
    const sprite = (c: Clock, night: boolean) => {
      const key = `${night}|${dpr}|${c.seeds.length}`;
      let s = sprites.get(c);
      if (s && s.key === key) return s.cv;
      const cv2 = s?.cv ?? document.createElement("canvas");
      cv2.width = cv2.height = Math.ceil(SP * 2 * dpr);
      const g2 = cv2.getContext("2d")!;
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      g2.clearRect(0, 0, SP * 2, SP * 2);
      paintHead(g2, SP, SP, c, night);
      sprites.set(c, { cv: cv2, key });
      return cv2;
    };
    // Only draw while the footer is on screen.
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
    io.observe(cv);
    const frame = (now: number) => {
      // Off screen: nothing to draw. Calm (no seeds in the air): 30 frames a second is plenty
      // for grass and stalks swaying.
      if ((!onScreen && !flying.length) || (!flying.length && now - last < 30)) {
        if (!onScreen) last = now;
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.clearRect(0, 0, W, H);
      const night = document.documentElement.dataset.theme === "dark";
      const line = H; // the canvas stands on the footer line
      const wind = 30 + Math.sin(t * 0.3) * 18;

      if (line > -100 && line < H + 100) {
        grass(false, night, line);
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

          // Revival, the way a real dandelion goes round: the bare stalk withers away, a new green
          // bud pushes up, opens into a yellow flower, folds shut again, then the closed bud bursts
          // into a fresh white clock whose seeds unfold outward.
          if (c.bare > 0) {
            c.bare -= dt;
            const p = 1 - Math.max(0, c.bare) / REGROW; // 0 just blown → 1 ready
            const bloom = (p - 0.3) / 0.6; // 0..1 across bud → flower → closed
            if (p < 0.3) {
              // empty receptacle, fading as the old stalk goes
            } else if (bloom < 1) {
              const open = Math.sin(Math.min(1, Math.max(0, bloom)) * Math.PI); // opens then closes
              flower(ctx, hx, hy, open, Math.min(1, bloom * 4), night);
            }
            if (c.bare <= 0) {
              c.seeds = makeSeeds();
              c.fluff = 0;
            }
          }
          c.fluff = Math.min(1, c.fluff + dt / 1.6);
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
            c.bare = REGROW;
          }
          if (c.seeds.length) {
            if (c.fluff >= 1) ctx.drawImage(sprite(c, night), hx - SP, hy - SP, SP * 2, SP * 2);
            else paintHead(ctx, hx, hy, c, night);
          }
        }
        grass(true, night, line);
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
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      window.removeEventListener("resize", sow);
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
  // The pappus: a fine umbrella of silky filaments, each curving out slightly at the tip.
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  for (let k = -7; k <= 7; k++) {
    const a = dir + k * 0.16;
    const ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, ex + Math.cos(a + k * 0.04) * r * 0.15, ey + Math.sin(a + k * 0.04) * r * 0.15);
  }
  ctx.stroke();
  // bright knot where the filaments meet
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.beginPath();
  ctx.arc(x, y, 0.35, 0, Math.PI * 2);
  ctx.fill();
}

/** A dandelion flower head: a green bud whose bracts part to show ray florets, `open` 0..1. */
function flower(ctx: CanvasRenderingContext2D, x: number, y: number, open: number, rise: number, night: boolean) {
  const r = 4 + open * 6;
  ctx.save();
  ctx.globalAlpha = rise;
  if (open > 0.08) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + (i % 2) * 0.1;
      const len = r * (0.8 + (i % 3) * 0.12);
      ctx.strokeStyle = night ? `rgba(200,180,70,${0.55 * open})` : `rgba(246,${190 + (i % 3) * 15},30,${open})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = night ? "rgba(190,160,50,0.7)" : "#e9a915";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // green bracts cupping the head (a tight bud when closed)
  ctx.fillStyle = night ? "#34452c" : "#5f8a3a";
  ctx.beginPath();
  ctx.ellipse(x, y + 2 + open * 2, 3 + open * 1.5, 5.5 - open * 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
