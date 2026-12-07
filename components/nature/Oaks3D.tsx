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

/** An oak leaf drawn on a canvas: lobed outline, midrib and side veins, a little sheen. */
function leafTexture() {
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  x.translate(S / 2, S * 0.95);
  // Lobed outline: a long leaf with five rounded lobes each side.
  x.beginPath();
  x.moveTo(0, 0);
  const L = S * 0.86;
  for (let side of [1, -1]) {
    x.moveTo(0, 0);
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const yy = -L * (0.08 + t * 0.88);
      const w = Math.sin(Math.PI * (0.15 + t * 0.85)) * S * 0.3;
      const lobe = i % 1 === 0 ? w : w * 0.6;
      x.quadraticCurveTo(side * lobe * 1.15, yy + L * 0.06, side * lobe * 0.55, yy - L * 0.04);
    }
    x.lineTo(0, -L);
  }
  const g = x.createLinearGradient(0, 0, 0, -L);
  g.addColorStop(0, "#5f7d35");
  g.addColorStop(1, "#86a64a");
  x.fillStyle = g;
  x.fill();
  // Veins.
  x.strokeStyle = "rgba(220,230,170,0.55)";
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(0, -2);
  x.lineTo(0, -L * 0.95);
  x.stroke();
  x.lineWidth = 0.8;
  for (let i = 1; i < 6; i++) {
    const yy = -L * (i / 6.4);
    for (const s of [1, -1]) {
      x.beginPath();
      x.moveTo(0, yy);
      x.quadraticCurveTo(s * S * 0.12, yy - L * 0.04, s * S * 0.22, yy - L * 0.1);
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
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
  step({ p: base, r: 9 * scale }, new THREE.Vector3(0, 1, 0), 50 * scale, 5);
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
    const leavesPer = phone ? 4500 : 12000;
    const leafGeo = new THREE.PlaneGeometry(11, 14);
    leafGeo.translate(0, 7, 0);
    const greens = [0x3f6326, 0x4f7530, 0x5f8638, 0x709642, 0x82a64c, 0x96b65a].map((c) => new THREE.Color(c));

    xs.forEach((x0, ti) => {
      const { limbs, tips } = grow(31 + ti * 17, new THREE.Vector3(x0, 0, zs[ti]), sizes[ti]);
      // Limbs: tapered cylinders between joints, merged into one mesh per tree.
      const parts: THREE.BufferGeometry[] = [];
      for (const [a, b] of limbs) {
        const len = a.p.distanceTo(b.p);
        const cyl = new THREE.CylinderGeometry(Math.max(0.4, b.r), Math.max(0.5, a.r), len, a.r > 3 ? 12 : 6, 1, true);
        // bark texture runs along the limb; scale UVs to keep furrows the same size everywhere
        const uv = cyl.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, a.r / 3), uv.getY(i) * (len / 60));
        cyl.translate(0, len / 2, 0);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.p.clone().sub(a.p).normalize());
        cyl.applyQuaternion(q);
        cyl.translate(a.p.x, a.p.y, a.p.z);
        parts.push(cyl);
      }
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
        inst.setColorAt(i, greens[k].clone().offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.06));
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      scene.add(inst);
    });

    const setTheme = () => {
      const night = document.documentElement.dataset.theme === "dark";
      sun.color.set(night ? 0xa9bce6 : 0xfff0d6);
      sun.intensity = night ? 0.9 : 2.6;
      hemi.color.set(night ? 0x34405e : 0xcfe0ff);
      hemi.groundColor.set(night ? 0x16120e : 0x4a3a28);
      hemi.intensity = night ? 0.6 : 1.6;
      leafMat.emissiveIntensity = night ? 0.14 : 0.75;
      renderer.toneMappingExposure = night ? 0.85 : 1.05;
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
      renderer.setSize(w, h, false);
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
      if (acc < 1 / 30) return; // 30 fps is plenty for leaves in a breeze
      if (!reduced) wind.value += acc;
      acc = 0;
      renderer.render(scene, cam);
    };
    renderer.render(scene, cam);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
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
