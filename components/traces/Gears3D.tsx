"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// The drive machinery as real 3D: machined gears with bevelled teeth, lightening holes, a bolted hub
// and an axle, lit like a studio product shot. Every surface texture (brushed steel, brass, rust,
// pitting, grease) is generated here in code, so nothing is downloaded. The gears turn by exactly as
// much as the film has moved (read from `drive`).

// ---- Procedural noise ------------------------------------------------------------------------
function makeNoise(seed: number) {
  const p = new Uint8Array(512);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h: number, x: number, y: number) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
  const noise = (x: number, y: number) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const a = p[X] + Y, b = p[X + 1] + Y;
    const l1 = grad(p[a], x, y) + u * (grad(p[b], x - 1, y) - grad(p[a], x, y));
    const l2 = grad(p[a + 1], x, y - 1) + u * (grad(p[b + 1], x - 1, y - 1) - grad(p[a + 1], x, y - 1));
    return l1 + v * (l2 - l1); // about −1 … 1
  };
  return (x: number, y: number, oct = 5) => {
    let f = 0, amp = 0.5, fr = 1;
    for (let o = 0; o < oct; o++) { f += amp * noise(x * fr, y * fr); amp *= 0.5; fr *= 2.03; }
    return f;
  };
}

type Metal = "steel" | "brass";
const BASE: Record<Metal, [number, number, number]> = { steel: [118, 120, 122], brass: [150, 112, 58] };

/** Colour, roughness, metalness and normal maps for one gear face, all from noise. */
function surface(size: number, metal: Metal, rustAmt: number, seed: number) {
  const fbm = makeNoise(seed);
  const pit = makeNoise(seed + 11);
  const N = size;
  const col = new Uint8ClampedArray(N * N * 4);
  const rough = new Uint8ClampedArray(N * N * 4);
  const height = new Float32Array(N * N);
  const [br, bg, bb] = BASE[metal];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const u = x / N - 0.5, v = y / N - 0.5;
      const rad = Math.hypot(u, v) * 2; // 0 at the axle, 1 at the rim
      // Rust: blotchy, heavier toward the rim and in low patches; pitted inside.
      const n = fbm(u * 6, v * 6);
      const edge = Math.min(1, Math.max(0, rad - 0.55)) * 0.6;
      const n2 = fbm(u * 14 + 3, v * 14, 4);
      const rust = Math.pow(Math.min(1, Math.max(0, (n * 0.7 + n2 * 0.35 + 0.1 + edge * 0.5) * 1.8 - (1 - rustAmt) * 1.1)), 1.4);
      const pits = Math.max(0, pit(u * 60, v * 60, 2)) * rust;
      // Machining: fine concentric lathe rings, broken up a little.
      const lathe = (Math.sin(rad * 160 + fbm(u * 30, v * 30, 2) * 2) * 0.5 + 0.5) * 0.35 + 0.5;
      // Old grease near the hub.
      const grease = Math.max(0, 0.45 - rad) * 1.6;
      const tone = fbm(u * 3 + 9, v * 3, 3) * 14;
      let r = br + (lathe - 0.5) * 8 + tone, g = bg + (lathe - 0.5) * 8 + tone, b = bb + (lathe - 0.5) * 8 + tone;
      const dirt = 1 - grease * 0.55 - Math.max(0, fbm(u * 18, v * 18, 3)) * 0.25;
      r *= dirt; g *= dirt; b *= dirt;
      // Rust colours from deep oxide to orange bloom.
      const t = Math.max(0, Math.min(1, fbm(u * 22 + 5, v * 22, 3) + 0.5));
      const rr = 58 + t * 82, rg = 30 + t * 40, rb = 16 + t * 14;
      r = r * (1 - rust) + rr * rust - pits * 60;
      g = g * (1 - rust) + rg * rust - pits * 40;
      b = b * (1 - rust) + rb * rust - pits * 20;
      col.set([r, g, b, 255], i * 4);
      // Roughness in G, metalness in B (three.js packs them that way).
      const ro = 0.28 + lathe * 0.08 + grease * 0.2 + rust * 0.62;
      const me = 0.82 - rust * 0.75;
      rough.set([0, ro * 255, me * 255, 255], i * 4);
      height[i] = rust * (0.5 + n2 * 0.9) - pits * 1.2 + (lathe - 0.5) * 0.02;
    }
  }
  // Normal map from the height field.
  const nor = new Uint8ClampedArray(N * N * 4);
  const k = 2.2;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const hl = height[y * N + ((x - 1 + N) % N)], hr = height[y * N + ((x + 1) % N)];
      const hu = height[((y - 1 + N) % N) * N + x], hd = height[((y + 1) % N) * N + x];
      let nx = (hl - hr) * k, ny = (hu - hd) * k, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      nor.set([(nx * 0.5 + 0.5) * 255, (ny * 0.5 + 0.5) * 255, (nz * 0.5 + 0.5) * 255, 255], (y * N + x) * 4);
    }
  }
  const tex = (data: Uint8ClampedArray, srgb: boolean) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(col, true), roughnessMap: tex(rough, false), metalnessMap: tex(rough, false), normalMap: tex(nor, false) };
}

/** A machined spur gear: teeth with flanks, five lightening holes, an axle bore. */
function gearGeometry(r: number, teeth: number, depth: number) {
  const root = r * (1 - Math.min(0.15, 7 / teeth + 0.05));
  const shape = new THREE.Shape();
  const w = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * w;
    const pts: [number, number][] = [
      [a - w * 0.5, root], [a - w * 0.3, root], [a - w * 0.2, r], [a + w * 0.2, r], [a + w * 0.3, root],
    ];
    pts.forEach(([ang, d], k) => {
      const x = Math.cos(ang) * d, y = Math.sin(ang) * d;
      if (i === 0 && k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const holes = Math.max(4, Math.min(6, Math.round(teeth / 5)));
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2 + 0.3;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * root * 0.55, Math.sin(a) * root * 0.55, root * (holes > 5 ? 0.17 : 0.21), 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const bore = new THREE.Path();
  bore.absarc(0, 0, root * 0.09, 0, Math.PI * 2, true);
  shape.holes.push(bore);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: depth * 0.18, bevelSize: Math.max(1, r * 0.012), bevelSegments: 3, curveSegments: 18,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

const GEARS = [
  { x: 158, y: 210, r: 150, teeth: 36, metal: "steel" as Metal, rust: 0.62, depth: 22, dir: 1 },
  { x: 326, y: 64, r: 96, teeth: 24, metal: "brass" as Metal, rust: 0.42, depth: 18, dir: -1 },
  { x: 292, y: 338, r: 54, teeth: 14, metal: "steel" as Metal, rust: 0.8, depth: 16, dir: 1 },
];
const BOX = { w: 360, h: 420 };

export function Gears3D({ drive, className }: { drive: { current: number }; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 1.35;

    // A camera far back with a long lens: almost flat, with just enough depth to see bevels.
    const cam = new THREE.PerspectiveCamera(18, BOX.w / BOX.h, 10, 5000);
    cam.position.set(-40, 50, 1350);
    cam.lookAt(0, 0, 0);

    const key = new THREE.DirectionalLight(0xfff1dc, 3.2);
    key.position.set(-500, 700, 800);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 3000 });
    key.shadow.bias = -0.0008;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fb7ff, 0.8);
    rim.position.set(600, -300, -200);
    scene.add(rim);

    const meshes: { mesh: THREE.Mesh; r: number; dir: number }[] = [];
    const rig = new THREE.Group();
    rig.rotation.set(-0.16, 0.42, 0);
    scene.add(rig);
    GEARS.forEach((g, i) => {
      const tex = surface(512, g.metal, g.rust, 101 + i * 37);
      const repeat = 1 / (2 * g.r);
      for (const t of Object.values(tex)) { t.repeat.set(repeat, repeat); t.offset.set(0.5, 0.5); }
      const mat = new THREE.MeshStandardMaterial({
        ...tex, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(0.9, 0.9), 
      });
      const mesh = new THREE.Mesh(gearGeometry(g.r, g.teeth, g.depth), mat);
      mesh.position.set(g.x - BOX.w / 2, -(g.y - BOX.h / 2), i === 0 ? -14 : 8);
      mesh.castShadow = mesh.receiveShadow = true;
      rig.add(mesh);
      meshes.push({ mesh, r: g.r, dir: g.dir });
      // Axle: a polished steel pin with a nut.
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(g.r * 0.075, g.r * 0.075, g.depth * 2.2, 24),
        new THREE.MeshStandardMaterial({ color: 0xd9d9d6, metalness: 1, roughness: 0.22 }),
      );
      axle.rotation.x = Math.PI / 2;
      axle.position.copy(mesh.position);
      axle.castShadow = true;
      rig.add(axle);
      const nut = new THREE.Mesh(
        new THREE.CylinderGeometry(g.r * 0.12, g.r * 0.12, g.depth * 0.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x8a8780, metalness: 1, roughness: 0.4 }),
      );
      nut.rotation.x = Math.PI / 2;
      nut.position.set(mesh.position.x, mesh.position.y, mesh.position.z + g.depth * 0.75);
      nut.castShadow = true;
      rig.add(nut);
    });

    // A cast bracket behind the gears, holding the axles.
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(26, 330, 12),
      new THREE.MeshStandardMaterial({ ...surface(256, "steel", 0.85, 7), roughness: 1, metalness: 1 }),
    );
    bracket.position.set(GEARS[0].x - BOX.w / 2 + 8, 0, -40);
    bracket.rotation.z = -0.21;
    bracket.receiveShadow = true;
    rig.add(bracket);

    const resize = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      // Fit the box exactly, whatever the CSS size.
      const dist = cam.position.length();
      cam.fov = (2 * Math.atan(BOX.h / 2 / dist) * 180) / Math.PI;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    let raf = 0, last = NaN, visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const x = drive.current;
      if (x === last) return;
      last = x;
      for (const m of meshes) m.mesh.rotation.z = -(x / m.r) * m.dir;
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.MeshStandardMaterial | undefined;
        if (mat) {
          for (const k of ["map", "roughnessMap", "metalnessMap", "normalMap"] as const) mat[k]?.dispose();
          mat.dispose();
        }
      });
      pmrem.dispose();
      renderer.dispose();
    };
  }, [drive]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
