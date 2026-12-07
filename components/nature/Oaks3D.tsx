"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Four old oaks in real 3D, everything generated in code: a branching skeleton grown from a seed,
// limbs as tapered, gnarled tubes wrapped in furrowed bark, and thousands of individual oak leaves
// that catch the sun, cast shadows and move in the wind. Sun by day, moonlight at night.

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
function noise2(seed: number) {
  const r = rng(seed);
  const g = Array.from({ length: 256 }, () => r() * Math.PI * 2);
  const h = (x: number, y: number) => g[((x * 73856093) ^ (y * 19349663)) & 255];
  const dot = (ix: number, iy: number, x: number, y: number) => { const a = h(ix, iy); return Math.cos(a) * (x - ix) + Math.sin(a) * (y - iy); };
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), sx = s(x - x0), sy = s(y - y0);
    const a = dot(x0, y0, x, y) + sx * (dot(x0 + 1, y0, x, y) - dot(x0, y0, x, y));
    const b = dot(x0, y0 + 1, x, y) + sx * (dot(x0 + 1, y0 + 1, x, y) - dot(x0, y0 + 1, x, y));
    return a + sy * (b - a);
  };
}

/** Bark: deep vertical furrows broken into plates, lichen here and there. */
function barkTextures(night: boolean) {
  const W = 256, H = 512;
  const n = noise2(5), m = noise2(9);
  const col = new Uint8ClampedArray(W * H * 4), nor = new Uint8ClampedArray(W * H * 4);
  const ht = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    // Furrows: ridged noise stretched along the trunk, wrapping round seamlessly.
    const f = 1 - Math.abs(n(u * 14, v * 3.2) + 0.4 * n(u * 30, v * 7));
    const plates = Math.pow(Math.max(0, f), 2.2);
    const crack = Math.max(0, 0.35 - Math.abs(m(u * 18, v * 22))) * 2;
    const hgt = plates - crack * 0.5;
    ht[y * W + x] = hgt;
    const lichen = Math.max(0, m(u * 6 + 3, v * 5) - 0.32) * 2.2;
    let r = 48 + plates * 70, g = 42 + plates * 58, b = 36 + plates * 46;
    r = r * (1 - lichen) + 128 * lichen; g = g * (1 - lichen) + 136 * lichen; b = b * (1 - lichen) + 98 * lichen;
    if (night) { r *= 0.55; g *= 0.6; b *= 0.75; }
    col.set([r, g, b, 255], (y * W + x) * 4);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = ht[y * W + ((x - 1 + W) % W)], r = ht[y * W + ((x + 1) % W)];
    const u = ht[((y - 1 + H) % H) * W + x], d = ht[((y + 1) % H) * W + x];
    const v = new THREE.Vector3((l - r) * 3, (u - d) * 3, 1).normalize();
    nor.set([(v.x * 0.5 + 0.5) * 255, (v.y * 0.5 + 0.5) * 255, (v.z * 0.5 + 0.5) * 255, 255], (y * W + x) * 4);
  }
  const mk = (d: Uint8ClampedArray, srgb: boolean) => {
    const t = new THREE.DataTexture(d, W, H);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(col, true), normalMap: mk(nor, false) };
}

/** An English oak leaf drawn on a canvas: a short stalk, five or six rounded lobes a side with deep
 *  sinuses between them, a midrib and side veins running into each lobe, and a faint waxy sheen. */
function leafTexture() {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  const L = S * 0.9, top = S * 0.04, cx = S / 2;
  const lobes = 5.5;
  // Width along the midrib: obovate (widest past the middle), scalloped by lobes.
  const half = (t: number) => {
    const body = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (0.55 + 0.45 * t);
    const lobe = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(Math.PI * lobes * t)), 0.6);
    return body * lobe * S * 0.26;
  };
  const y = (t: number) => top + L * (1 - t) - S * 0.05;
  x.beginPath();
  for (let i = 0; i <= 200; i++) { const t = i / 200; x.lineTo(cx + half(t), y(t)); }
  for (let i = 200; i >= 0; i--) { const t = i / 200; x.lineTo(cx - half(t) * (0.96 + 0.04 * Math.sin(t * 40)), y(t)); }
  x.closePath();
  const g = x.createLinearGradient(0, y(0), S * 0.2, y(1));
  g.addColorStop(0, "#5d7b33");
  g.addColorStop(0.6, "#7a9a45");
  g.addColorStop(1, "#8fae52");
  x.fillStyle = g;
  x.fill();
  // subtle mottling
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(${40 + Math.random() * 40},${70 + Math.random() * 40},${20 + Math.random() * 20},0.08)`;
    x.beginPath();
    x.arc(cx + (Math.random() - 0.5) * S * 0.45, top + Math.random() * L, 2 + Math.random() * 6, 0, Math.PI * 2);
    x.fill();
  }
  x.globalCompositeOperation = "source-atop";
  // midrib and veins into each lobe
  x.strokeStyle = "rgba(225,235,175,0.7)";
  x.lineWidth = 2.4;
  x.beginPath();
  x.moveTo(cx, y(-0.02) + S * 0.05);
  x.lineTo(cx, y(1));
  x.stroke();
  x.lineWidth = 1.1;
  for (let k = 1; k <= 5; k++) {
    const t = (k - 0.5) / lobes;
    for (const s of [1, -1]) {
      x.beginPath();
      x.moveTo(cx, y(t - 0.04));
      x.quadraticCurveTo(cx + s * half(t) * 0.45, y(t), cx + s * half(t) * 0.92, y(t + 0.03));
      x.stroke();
    }
  }
  // waxy sheen on one side
  const sh = x.createLinearGradient(cx - S * 0.2, 0, cx + S * 0.2, 0);
  sh.addColorStop(0, "rgba(255,255,230,0.12)");
  sh.addColorStop(1, "rgba(255,255,230,0)");
  x.fillStyle = sh;
  x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = "source-over";
  // stalk
  x.strokeStyle = "#6b6a35";
  x.lineWidth = 2.4;
  x.beginPath();
  x.moveTo(cx, y(0));
  x.lineTo(cx, S * 0.99);
  x.stroke();
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  return tx;
}

type Node = { p: THREE.Vector3; r: number };
function grow(seed: number, base: THREE.Vector3, scale: number) {
  const r = rng(seed);
  const limbs: [Node, Node][] = [];
  const tips: THREE.Vector3[] = [];
  const step = (from: Node, dir: THREE.Vector3, len: number, depth: number) => {
    // Each limb is a few kinked segments, so it looks grown rather than drawn.
    let cur = from;
    const segs = depth > 3 ? 3 : 2;
    let d = dir.clone();
    for (let k = 0; k < segs; k++) {
      d = d.clone().add(new THREE.Vector3((r() - 0.5) * 0.45, (r() - 0.5) * 0.25, (r() - 0.5) * 0.45)).normalize();
      const nxt: Node = { p: cur.p.clone().addScaledVector(d, len / segs), r: cur.r * 0.86 };
      limbs.push([cur, nxt]);
      cur = nxt;
    }
    if (depth === 0) { tips.push(cur.p); return; }
    if (depth <= 3) tips.push(cur.p);
    const n = depth >= 4 ? 3 : 2 + (r() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const az = (i / n) * Math.PI * 2 + r() * 1.2;
      // Old oaks: limbs reach out, nearly horizontal low down, rising towards the crown.
      const out = depth >= 4 ? 1 : 0.72;
      const nd = new THREE.Vector3(Math.cos(az) * out, 0.75 + r() * 0.4, Math.sin(az) * out * 0.7).normalize();
      nd.lerp(d, 0.25).normalize();
      step({ p: cur.p, r: cur.r * 0.68 }, nd, len * (0.66 + r() * 0.12), depth - 1);
    }
  };
  step({ p: base, r: 14 * scale }, new THREE.Vector3(0, 1, 0), 46 * scale, 5);
  return { limbs, tips };
}

export function Oaks3D({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const phone = window.innerWidth < 640;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1), 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Shadows are worked out once, not every frame: the trees only sway, the light never moves.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 4, 1, 4000);
    cam.position.set(0, 70, 620);
    cam.lookAt(0, 95, 0);

    const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a3a28, 1.6);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.6);
    sun.position.set(-420, 520, 380);
    sun.castShadow = true;
    sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -700, right: 700, top: 400, bottom: -60, near: 10, far: 2000 });
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    scene.add(sun);
    // Light from behind the trees: rims the crowns and glows through the leaves.
    const back = new THREE.DirectionalLight(0xfff3c8, 1.1);
    back.position.set(250, 420, -700);
    scene.add(back);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 800), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const leafMap = leafTexture();
    const wind = { value: 0 };
    const leafMat = new THREE.MeshStandardMaterial({
      map: leafMap, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62, metalness: 0,
      // light coming through the leaves
      emissive: new THREE.Color(0x2c4512), emissiveIntensity: 0.75,
    });
    // Wind: each leaf flutters on its own phase, and whole crowns sway together, more at the top.
    leafMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = wind;
      sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
         float ph = dot(ip, vec3(0.013, 0.021, 0.017));
         float lift = clamp(ip.y / 260.0, 0.0, 1.0);
         transformed.x += sin(uTime * 2.6 + ph * 9.0) * 1.6 * position.y / 6.0;
         transformed.z += cos(uTime * 3.1 + ph * 7.0) * 1.2 * position.y / 6.0;`,
      ).replace(
        "#include <project_vertex>",
        `#include <project_vertex>`,
      );
      sh.vertexShader = sh.vertexShader.replace(
        "vec4 mvPosition = vec4( transformed, 1.0 );",
        `vec4 mvPosition = vec4( transformed, 1.0 );`,
      );
      // Sway of the whole crown, applied after instancing in world terms.
      sh.vertexShader = sh.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>",
      );
      sh.vertexShader = sh.vertexShader.replace(
        "gl_Position = projectionMatrix * mvPosition;",
        `{
          vec3 ip2 = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float sway = sin(uTime * 0.9 + ip2.x * 0.004) * 3.0 * clamp(ip2.y / 260.0, 0.0, 1.0);
          mvPosition.x += sway;
          gl_Position = projectionMatrix * mvPosition;
        }`,
      );
    };

    const bark = barkTextures(document.documentElement.dataset.theme === "dark");
    const barkMat = new THREE.MeshStandardMaterial({ ...bark, roughness: 0.95, metalness: 0, normalScale: new THREE.Vector2(1.6, 1.6) });

    const xs = [-480, -170, 140, 450];
    const zs = [-20, 10, -30, 0];
    const sizes = [1.35, 1.5, 1.28, 1.42];
    const leavesPer = phone ? 3500 : 9000;
    const leafGeo = new THREE.PlaneGeometry(11, 14);
    leafGeo.translate(0, 7, 0);
    const greens = [0x3f6326, 0x4f7530, 0x5f8638, 0x709642, 0x82a64c, 0x96b65a].map((c) => new THREE.Color(c));

    xs.forEach((x0, ti) => {
      const { limbs, tips } = grow(31 + ti * 17, new THREE.Vector3(x0, 0, zs[ti]), sizes[ti]);
      // Limbs: tapered cylinders between joints, merged into one mesh per tree.
      const parts: THREE.BufferGeometry[] = [];
      for (const [a, b] of limbs) {
        // Overlap each segment into its parent so the joints close up with no seam.
        const len = a.p.distanceTo(b.p) + a.r * 0.9;
        const cyl = new THREE.CylinderGeometry(Math.max(0.4, b.r), Math.max(0.5, a.r), len, a.r > 3 ? 16 : 7, 1, true);
        // bark texture runs along the limb; scale UVs to keep furrows the same size everywhere
        const uv = cyl.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, a.r / 3), uv.getY(i) * (len / 60));
        cyl.translate(0, len / 2 - a.r * 0.9, 0);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.p.clone().sub(a.p).normalize());
        cyl.applyQuaternion(q);
        cyl.translate(a.p.x, a.p.y, a.p.z);
        parts.push(cyl);
      }
      const flare = new THREE.CylinderGeometry(14 * sizes[ti], 24 * sizes[ti], 18, 18, 1, true);
      const fuv = flare.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 4, fuv.getY(i) * 0.3);
      flare.translate(x0, 9, zs[ti]);
      parts.push(flare);
      const trunk = new THREE.Mesh(mergeGeometries(parts), barkMat);
      trunk.castShadow = trunk.receiveShadow = true;
      scene.add(trunk);

      // Leaves: clustered round the twig tips, dense in the crown, lighter toward the outside.
      const r = rng(97 + ti * 13);
      const inst = new THREE.InstancedMesh(leafGeo, leafMat, leavesPer);
      inst.castShadow = true;
      inst.receiveShadow = false; // self-shadowing turned the crowns muddy
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
      const centre = tips.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / tips.length);
      for (let i = 0; i < leavesPer; i++) {
        const tip = tips[Math.floor(r() * tips.length)];
        const spread = 46 * sizes[ti];
        // leaves fill a ball round each twig tip
        const dir = new THREE.Vector3(r() - 0.5, r() - 0.4, r() - 0.5).normalize().multiplyScalar(Math.cbrt(r()) * spread);
        const p = tip.clone().add(dir);
        e.set(r() * Math.PI, r() * Math.PI * 2, r() * Math.PI);
        q.setFromEuler(e);
        const s = 0.75 + r() * 0.6;
        sc.set(s, s, s);
        m.compose(p, q, sc);
        inst.setMatrixAt(i, m);
        // outer, higher leaves are lighter (newer growth, more sun)
        const outward = Math.min(1, p.clone().sub(centre).length() / 120) * 0.6 + Math.min(1, p.y / 300) * 0.4;
        const k = Math.max(0, Math.min(greens.length - 1, Math.floor(outward * greens.length + (r() - 0.5) * 2)));
        // Deep inside the crown little light reaches: darken leaves by how far in they sit.
        const depthIn = 1 - Math.min(1, p.clone().sub(centre).length() / (95 * sizes[ti]));
        const ao = 1 - depthIn * 0.55;
        inst.setColorAt(i, greens[k].clone().offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.06).multiplyScalar(ao));
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      scene.add(inst);
    });

    const setTheme = () => {
      const night = document.documentElement.dataset.theme === "dark";
      sun.color.set(night ? 0xb4c6f0 : 0xfff0d6);
      sun.intensity = night ? 1.5 : 2.6;
      back.color.set(night ? 0x9fb6ff : 0xfff3c8);
      back.intensity = night ? 2.2 : 1.1;
      hemi.color.set(night ? 0x5c6f9c : 0xcfe0ff);
      hemi.groundColor.set(night ? 0x1e1a16 : 0x4a3a28);
      hemi.intensity = night ? 1.0 : 1.6;
      leafMat.emissive.set(night ? 0x16243a : 0x2c4512);
      leafMat.emissiveIntensity = night ? 0.35 : 0.75;
      renderer.toneMappingExposure = night ? 1.0 : 1.05;
      const b = barkTextures(night);
      barkMat.map?.dispose(); barkMat.normalMap?.dispose();
      barkMat.map = b.map; barkMat.normalMap = b.normalMap; barkMat.needsUpdate = true;
    };
    setTheme();
    const mo = new MutationObserver(setTheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const resize = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * (window.visualViewport?.scale ?? 1), 2)); // re-sharpen after zoom
      renderer.setSize(w, h, false);
      renderer.shadowMap.needsUpdate = true;
      cam.aspect = w / h;
      // keep all four trees in frame whatever the width
      cam.fov = Math.max(26, Math.min(60, (2 * Math.atan(600 / cam.aspect / 640) * 180) / Math.PI));
      // Aim so the ground line (y = 0 under the trees) falls exactly on the bottom edge.
      const Yc = 26, Zc = 640;
      cam.position.set(0, Yc, Zc);
      const half = (cam.fov * Math.PI) / 360;
      const pitch = half - Math.atan((Yc + 1.5) / Zc);
      cam.lookAt(0, Yc + Math.tan(pitch) * Zc, 0);
      cam.updateProjectionMatrix();
    };
    resize();
    window.visualViewport?.addEventListener("resize", resize); // re-sharpen on pinch-zoom
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    let raf = 0, visible = true, prev = performance.now(), acc = 0;
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(cv);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = (now - prev) / 1000;
      prev = now;
      if (!visible) return;
      acc += dt;
      if (acc < 1 / 12) return; // a slow breeze: 12 frames a second is enough and keeps the page light
      if (!reduced) wind.value += acc;
      acc = 0;
      renderer.render(scene, cam);
    };
    renderer.render(scene, cam);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      window.visualViewport?.removeEventListener("resize", resize);
      scene.traverse((o) => {
        const mm = o as THREE.Mesh;
        mm.geometry?.dispose();
      });
      leafMap.dispose(); leafMat.dispose(); barkMat.map?.dispose(); barkMat.normalMap?.dispose(); barkMat.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
