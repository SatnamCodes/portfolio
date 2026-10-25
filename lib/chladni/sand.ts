// Sand on the plate. Each grain, each step:
//   • a random kick whose size scales with the local vibration (grains on antinodes bounce),
//   • a small drift down the gradient of |w|² (grains are thrown off loud regions),
//   • nothing at all where the plate's acceleration is below gravity, so grains that reach a nodal
//     line come to rest there, and every grain stays put once the drive stops.
// The excitation field e ∈ [0, 1) is |w| through a soft saturation, computed by PlateField.
//
// GPU path: WebGL2 transform feedback (no float render targets needed, so it runs on every WebGL2
// phone). Fallback: the same rules on the CPU, drawn into an ImageData.
import { color } from "@/lib/tokens";

export type Sand = {
  readonly kind: "webgl2" | "canvas2d";
  readonly count: number;
  setField(excitation: Float32Array): void;
  step(dt: number): void;
  draw(): void;
  scatter(): void;
  resize(width: number, height: number, dpr: number): void;
  destroy(): void;
};

export const SAND = {
  /** Random-kick size at full excitation, in plate widths per √second. */
  kick: 0.08,
  /** Drift down ∇(e²), in plate widths per second per unit gradient. */
  drift: 0.012,
  /** Excitation below which a grain does not leave the plate (plate acceleration < g). */
  floor: 0.035,
  /** How far grains fade while airborne: they are photographed mid-bounce, slightly blurred. */
  airborne: 0.45,
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const CREAM = hex(color.seaSand);

function randomPositions(n: number) {
  const p = new Float32Array(n * 2);
  for (let i = 0; i < p.length; i++) p[i] = 0.004 + Math.random() * 0.992;
  return p;
}

// ---------------------------------------------------------------------------------------------
// WebGL2

const UPDATE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vPos;
uniform sampler2D uField;
uniform float uTexel;
uniform uint uSeed;
uniform float uKick;
uniform float uDrift;
uniform float uFloor;
uniform float uDt;

uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float rand(inout uint s) { s = pcg(s); return (float(s) + 0.5) / 4294967296.0; }

float ex(vec2 p) {
  float e = texture(uField, p).r;
  return max(0.0, e - uFloor) / (1.0 - uFloor);
}

void main() {
  vec2 p = aPos;
  float e = ex(p);
  if (e > 0.0) {
    uint s = pcg(uint(gl_VertexID) ^ pcg(uSeed));
    float r1 = rand(s);
    float r2 = rand(s);
    vec2 gauss = sqrt(-2.0 * log(r1)) * vec2(cos(6.2831853 * r2), sin(6.2831853 * r2));
    vec2 dx = vec2(uTexel, 0.0);
    vec2 dy = vec2(0.0, uTexel);
    float l = ex(p - dx), r = ex(p + dx), d = ex(p - dy), u = ex(p + dy);
    vec2 grad = vec2(r * r - l * l, u * u - d * d) / (2.0 * uTexel);
    p += gauss * (uKick * e * sqrt(uDt)) - grad * (uDrift * uDt);
    // Grains stay on the plate: reflect off the edges.
    p = abs(p);
    p = 1.0 - abs(1.0 - p);
    p = clamp(p, 0.001, 0.999);
  }
  vPos = p;
}`;

const DRAW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform sampler2D uField;
uniform float uSize;
uniform float uFloor;
uniform float uAirborne;
out float vAlpha;
void main() {
  float e = max(0.0, texture(uField, aPos).r - uFloor) / (1.0 - uFloor);
  vAlpha = 1.0 - uAirborne * e;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
  gl_PointSize = uSize;
}`;

const DRAW_FS = `#version 300 es
precision mediump float;
in float vAlpha;
uniform vec3 uColor;
uniform float uOpacity;
out vec4 outColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = uOpacity * vAlpha * (1.0 - smoothstep(0.3, 0.5, length(c)));
  outColor = vec4(uColor * a, a);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "");
  return sh;
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string | null, feedback?: string[]) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(
    p,
    compile(
      gl,
      gl.FRAGMENT_SHADER,
      fs ?? "#version 300 es\nprecision lowp float;\nout vec4 o;\nvoid main(){o=vec4(0);}",
    ),
  );
  if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.SEPARATE_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "");
  return p;
}

export function createWebGLSand(
  canvas: HTMLCanvasElement,
  grid: number,
  count: number,
  onLost: () => void,
): Sand | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  let update: WebGLProgram;
  let draw: WebGLProgram;
  try {
    update = program(gl, UPDATE_VS, null, ["vPos"]);
    draw = program(gl, DRAW_VS, DRAW_FS);
  } catch {
    return null;
  }
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  const buffers = [gl.createBuffer()!, gl.createBuffer()!];
  const vaos = buffers.map((b) => {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, count * 8, gl.DYNAMIC_COPY);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return vao;
  });
  gl.bindVertexArray(null);
  const tf = gl.createTransformFeedback()!;
  let cur = 0;

  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R16F,
    grid,
    grid,
    0,
    gl.RED,
    gl.FLOAT,
    new Float32Array(grid * grid),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const u = {
    field: U(update, "uField"),
    texel: U(update, "uTexel"),
    seed: U(update, "uSeed"),
    kick: U(update, "uKick"),
    drift: U(update, "uDrift"),
    floor: U(update, "uFloor"),
    dt: U(update, "uDt"),
  };
  const d = {
    field: U(draw, "uField"),
    size: U(draw, "uSize"),
    floor: U(draw, "uFloor"),
    airborne: U(draw, "uAirborne"),
    color: U(draw, "uColor"),
    opacity: U(draw, "uOpacity"),
  };
  let pointSize = 1.5;
  let opacity = 0.9;
  let seed = 1;

  const scatter = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[cur]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, randomPositions(count));
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  };
  scatter();

  return {
    kind: "webgl2",
    count,
    setField(excitation) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, grid, grid, gl.RED, gl.FLOAT, excitation);
    },
    step(dt) {
      const next = 1 - cur;
      gl.useProgram(update);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u.field, 0);
      gl.uniform1f(u.texel, 1 / grid);
      gl.uniform1ui(u.seed, (seed = (seed * 1664525 + 1013904223) >>> 0));
      gl.uniform1f(u.kick, SAND.kick);
      gl.uniform1f(u.drift, SAND.drift);
      gl.uniform1f(u.floor, SAND.floor);
      gl.uniform1f(u.dt, dt);
      gl.bindVertexArray(vaos[cur]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffers[next]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindVertexArray(null);
      cur = next;
    },
    draw() {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(draw);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(d.field, 0);
      gl.uniform1f(d.size, pointSize);
      gl.uniform1f(d.floor, SAND.floor);
      gl.uniform1f(d.airborne, SAND.airborne);
      gl.uniform3fv(d.color, CREAM);
      gl.uniform1f(d.opacity, opacity);
      gl.bindVertexArray(vaos[cur]);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.bindVertexArray(null);
    },
    scatter,
    resize(width, height, dpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      // Grains about a third of a millimetre on a 240 mm plate, never below a device pixel.
      pointSize = Math.max(1, (canvas.width / 720) * 1.6);
      // Denser grains on small plates would read as a solid sheet; thin them visually.
      opacity = Math.min(0.92, 0.45 + canvas.width / 1600);
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", lost);
      buffers.forEach((b) => gl.deleteBuffer(b));
      vaos.forEach((v) => gl.deleteVertexArray(v));
      gl.deleteTransformFeedback(tf);
      gl.deleteTexture(tex);
      gl.deleteProgram(update);
      gl.deleteProgram(draw);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Canvas2D fallback: the same rules on the CPU with fewer grains.

export function createCanvasSand(
  canvas: HTMLCanvasElement,
  grid: number,
  count: number,
): Sand | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let pos = randomPositions(count);
  let field = new Float32Array(grid * grid);
  let image: ImageData | null = null;
  const [cr, cg, cb] = CREAM.map((c) => Math.round(c * 255));

  // Bilinear sample of the excitation, cell-centred like the GPU texture.
  const ex = (x: number, y: number) => {
    const fx = Math.min(grid - 1.001, Math.max(0, x * grid - 0.5));
    const fy = Math.min(grid - 1.001, Math.max(0, y * grid - 0.5));
    const ix = fx | 0;
    const iy = fy | 0;
    const tx = fx - ix;
    const ty = fy - iy;
    const i = iy * grid + ix;
    const v =
      (field[i] * (1 - tx) + field[i + 1] * tx) * (1 - ty) +
      (field[i + grid] * (1 - tx) + field[i + grid + 1] * tx) * ty;
    return Math.max(0, v - SAND.floor) / (1 - SAND.floor);
  };
  const gaussian = () => {
    const r1 = Math.random() || 1e-9;
    return Math.sqrt(-2 * Math.log(r1)) * Math.cos(2 * Math.PI * Math.random());
  };

  return {
    kind: "canvas2d",
    count,
    setField(excitation) {
      field = excitation.slice();
    },
    step(dt) {
      const h = 1 / grid;
      const kick = SAND.kick * Math.sqrt(dt);
      const drift = SAND.drift * dt;
      for (let i = 0; i < pos.length; i += 2) {
        let x = pos[i];
        let y = pos[i + 1];
        const e = ex(x, y);
        if (e <= 0) continue;
        const l = ex(x - h, y);
        const r = ex(x + h, y);
        const d = ex(x, y - h);
        const u = ex(x, y + h);
        x += gaussian() * kick * e - ((r * r - l * l) / (2 * h)) * drift;
        y += gaussian() * kick * e - ((u * u - d * d) / (2 * h)) * drift;
        x = Math.min(0.999, Math.max(0.001, 1 - Math.abs(1 - Math.abs(x))));
        y = Math.min(0.999, Math.max(0.001, 1 - Math.abs(1 - Math.abs(y))));
        pos[i] = x;
        pos[i + 1] = y;
      }
    },
    draw() {
      if (!image) return;
      const data = image.data;
      data.fill(0);
      const w = image.width;
      const hgt = image.height;
      for (let i = 0; i < pos.length; i += 2) {
        const px = (pos[i] * w) | 0;
        const py = (pos[i + 1] * hgt) | 0;
        const o = (py * w + px) * 4;
        const a = Math.round(255 * (1 - SAND.airborne * ex(pos[i], pos[i + 1])) * 0.9);
        data[o] = cr;
        data[o + 1] = cg;
        data[o + 2] = cb;
        data[o + 3] = Math.max(data[o + 3], a);
      }
      ctx.putImageData(image, 0, 0);
    },
    scatter() {
      pos = randomPositions(count);
    },
    resize(width, height, dpr) {
      // One grain per pixel reads best at about 1.5 device pixels per CSS pixel.
      const s = Math.min(dpr, 1.5);
      canvas.width = Math.round(width * s);
      canvas.height = Math.round(height * s);
      image = ctx.createImageData(canvas.width, canvas.height);
    },
    destroy() {},
  };
}
