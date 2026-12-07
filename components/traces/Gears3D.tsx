"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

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
  // Brushing runs round the gear: the direction at each texel is tangential (RG), strength in B.
  const aniso = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const a = Math.atan2(y / N - 0.5, x / N - 0.5) + Math.PI / 2;
      aniso.set([(Math.cos(a) * 0.5 + 0.5) * 255, (Math.sin(a) * 0.5 + 0.5) * 255, 255, 255], (y * N + x) * 4);
    }
  }
  return {
    map: tex(col, true), roughnessMap: tex(rough, false), metalnessMap: tex(rough, false), normalMap: tex(nor, false),
    anisotropyMap: tex(aniso, false),
  };
}

/** Outline of a toothed rim: involute-ish teeth with rounded tips and filleted roots. */
function teethShape(r: number, teeth: number) {
  const root = r * (1 - Math.min(0.15, 7 / teeth + 0.05));
  const s = new THREE.Shape();
  const w = (Math.PI * 2) / teeth;
  const P = (a: number, d: number) => new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
  for (let i = 0; i < teeth; i++) {
    const a = i * w;
    const p0 = P(a - w * 0.5, root), p1 = P(a - w * 0.27, root * 1.01), p2 = P(a - w * 0.17, r * 0.985);
    const p3 = P(a + w * 0.17, r * 0.985), p4 = P(a + w * 0.27, root * 1.01);
    if (i === 0) s.moveTo(p0.x, p0.y);
    else s.lineTo(p0.x, p0.y);
    // root fillet → flank → rounded tip → flank → root fillet
    const f1 = P(a - w * 0.36, root * 0.995);
    s.quadraticCurveTo(f1.x, f1.y, p1.x, p1.y);
    const m1 = P(a - w * 0.24, (root + r) / 2);
    s.quadraticCurveTo(m1.x, m1.y, p2.x, p2.y);
    const tip = P(a, r * 1.005);
    s.quadraticCurveTo(tip.x, tip.y, p3.x, p3.y);
    const m2 = P(a + w * 0.24, (root + r) / 2);
    s.quadraticCurveTo(m2.x, m2.y, p4.x, p4.y);
    const f2 = P(a + w * 0.36, root * 0.995);
    s.quadraticCurveTo(f2.x, f2.y, P(a + w * 0.5, root).x, P(a + w * 0.5, root).y);
  }
  s.closePath();
  return { s, root };
}

/** A gear as a machinist would make it: a thick toothed rim, a thinner web with lightening holes,
 *  and a raised hub boss round the bore. */
function gearParts(r: number, teeth: number, depth: number) {
  const { s: rim, root } = teethShape(r, teeth);
  const inner = new THREE.Path();
  inner.absarc(0, 0, root * 0.8, 0, Math.PI * 2, true);
  rim.holes.push(inner);
  const bevel = (d: number) => ({ depth: d, bevelEnabled: true, bevelThickness: d * 0.12, bevelSize: Math.max(0.8, r * 0.01), bevelSegments: 4, curveSegments: 24 });
  const rimG = new THREE.ExtrudeGeometry(rim, bevel(depth));
  rimG.translate(0, 0, -depth / 2);

  const web = new THREE.Shape();
  web.absarc(0, 0, root * 0.82, 0, Math.PI * 2, false);
  const holes = Math.max(4, Math.min(6, Math.round(teeth / 5)));
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2 + 0.3;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * root * 0.53, Math.sin(a) * root * 0.53, root * (holes > 5 ? 0.15 : 0.19), 0, Math.PI * 2, true);
    web.holes.push(h);
  }
  const bore = new THREE.Path();
  bore.absarc(0, 0, root * 0.09, 0, Math.PI * 2, true);
  web.holes.push(bore);
  const webD = depth * 0.42;
  const webG = new THREE.ExtrudeGeometry(web, bevel(webD));
  webG.translate(0, 0, -webD / 2);

  const hub = new THREE.Shape();
  hub.absarc(0, 0, root * 0.24, 0, Math.PI * 2, false);
  const hubBore = new THREE.Path();
  hubBore.absarc(0, 0, root * 0.09, 0, Math.PI * 2, true);
  hub.holes.push(hubBore);
  const hubD = depth * 1.3;
  const hubG = new THREE.ExtrudeGeometry(hub, bevel(hubD));
  hubG.translate(0, 0, -hubD / 2);
  return [rimG, webG, hubG];
}

/** A studio built in code: a dim gradient room with two large soft light panels, for reflections. */
function studio(renderer: THREE.WebGLRenderer) {
  const env = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {},
      vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: "varying vec3 p; void main(){ float h = p.y*.5+.5; vec3 c = mix(vec3(.05,.045,.04), vec3(.32,.3,.28), smoothstep(.2,.9,h)); gl_FragColor = vec4(c,1.); }",
    }),
  );
  env.add(dome);
  const panel = (w: number, h: number, pos: [number, number, number], k: number, tint: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(30, 18, [-22, 26, 30], 6, 0xfff0dc); // big warm softbox, upper left
  panel(6, 40, [34, 4, 10], 2.2, 0xcfdcff); // cool strip on the right
  panel(40, 6, [0, -30, 20], 0.6, 0xffe6c8); // faint floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.02);
  pm.dispose();
  return rt.texture;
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
    renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1), 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // refreshed now and then below, not every frame
    renderer.shadowMap.needsUpdate = true;

    const scene = new THREE.Scene();
    scene.environment = studio(renderer);
    scene.environmentIntensity = 1;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.15;

    // A camera far back with a long lens: almost flat, with just enough depth to see bevels.
    const cam = new THREE.PerspectiveCamera(18, BOX.w / BOX.h, 10, 5000);
    cam.position.set(-40, 50, 1350);
    cam.lookAt(0, 0, 0);

    const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
    key.position.set(-500, 700, 800);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 6;
    Object.assign(key.shadow.camera, { left: -320, right: 320, top: 320, bottom: -320, near: 10, far: 3000 });
    key.shadow.bias = -0.0006;
    scene.add(key);

    const rig = new THREE.Group();
    rig.rotation.set(-0.16, 0.42, 0);
    scene.add(rig);

    const meshes: { group: THREE.Group; r: number; dir: number }[] = [];
    GEARS.forEach((g, i) => {
      const tex = surface(512, g.metal, g.rust, 101 + i * 37);
      const repeat = 1 / (2 * g.r);
      for (const tx of Object.values(tex)) { tx.repeat.set(repeat, repeat); tx.offset.set(0.5, 0.5); }
      const mat = new THREE.MeshPhysicalMaterial({
        ...tex,
        roughness: 1,
        metalness: 1,
        normalScale: new THREE.Vector2(1.1, 1.1),
        anisotropy: 0.75, // brushed: highlights stretch round the gear
        clearcoat: 0.25, // a thin film of old oil
        clearcoatRoughness: 0.45,
      });
      const group = new THREE.Group();
      for (const geo of gearParts(g.r, g.teeth, g.depth)) {
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = m.receiveShadow = true;
        group.add(m);
      }
      group.position.set(g.x - BOX.w / 2, -(g.y - BOX.h / 2), i === 0 ? -14 : 8);
      rig.add(group);
      meshes.push({ group, r: g.r, dir: g.dir });
      const steel = new THREE.MeshPhysicalMaterial({ color: 0xcfcfcb, metalness: 1, roughness: 0.18, clearcoat: 0.4 });
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(g.r * 0.07, g.r * 0.07, g.depth * 2.4, 32), steel);
      axle.rotation.x = Math.PI / 2;
      axle.position.copy(group.position);
      axle.castShadow = true;
      rig.add(axle);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(g.r * 0.13, g.r * 0.13, g.depth * 0.45, 6), new THREE.MeshPhysicalMaterial({ color: 0x77736b, metalness: 1, roughness: 0.42 }));
      nut.rotation.x = Math.PI / 2;
      nut.position.set(group.position.x, group.position.y, group.position.z + g.depth * 0.85);
      nut.castShadow = true;
      rig.add(nut);
    });

    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(26, 330, 12, 1, 8, 1),
      new THREE.MeshPhysicalMaterial({ ...surface(256, "steel", 0.85, 7), roughness: 1, metalness: 1 }),
    );
    bracket.position.set(GEARS[0].x - BOX.w / 2 + 8, 0, -40);
    bracket.rotation.z = -0.21;
    bracket.receiveShadow = true;
    rig.add(bracket);

    const resize = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1), 2)); // re-sharpen after zoom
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

    let raf = 0, visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv);
    // The machine has weight: the shown angle chases the film on a damped spring, and a reversal
    // takes up a little play in the teeth before the gears follow.
    let shown = drive.current, vel = 0, lastTarget = drive.current, play = 0;
    const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      tilt.tx = (e.clientY / window.innerHeight - 0.5) * 0.06;
      tilt.ty = (e.clientX / window.innerWidth - 0.5) * 0.1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    let prev = performance.now(), frames = 0, acc = 0, shots = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (!visible) return;
      const target = drive.current;
      const d = target - lastTarget;
      lastTarget = target;
      if (d !== 0 && Math.sign(d) !== Math.sign(vel) && Math.abs(vel) > 2) play = 6 * Math.sign(d);
      play *= Math.pow(0.02, dt);
      vel += ((target - play - shown) * 90 - vel * 17) * dt;
      shown += vel * dt;
      tilt.x += (tilt.tx - tilt.x) * Math.min(1, dt * 3);
      tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 3);
      const moving = Math.abs(vel) > 0.02 || Math.abs(tilt.tx - tilt.x) > 1e-4 || Math.abs(tilt.ty - tilt.y) > 1e-4;
      if (!moving && frames++ > 3) return;
      if (moving) frames = 0;
      // 30 frames a second is plenty for heavy gears; shadows follow every sixth frame.
      acc += dt;
      if (acc < 1 / 30) return;
      acc = 0;
      if (++shots % 6 === 0) renderer.shadowMap.needsUpdate = true;
      // a hint of vibration while the train is running
      const hum = Math.min(1, Math.abs(vel) / 400) * Math.sin(now * 0.09) * 0.0015;
      for (const m of meshes) m.group.rotation.z = -(shown / m.r) * m.dir + hum;
      rig.rotation.x = -0.16 + tilt.x;
      rig.rotation.y = 0.42 + tilt.y;
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.MeshStandardMaterial | undefined;
        if (mat) {
          for (const k of ["map", "roughnessMap", "metalnessMap", "normalMap"] as const) mat[k]?.dispose();
          (mat as THREE.MeshPhysicalMaterial).anisotropyMap?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
    };
  }, [drive]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
