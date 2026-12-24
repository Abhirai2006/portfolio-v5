/**
 * The real ground (V85): heights of the Everest region from the Copernicus satellite survey (GLO-30),
 * within 32 metres, and of the 200 km round it within 320. Coordinates are metres east and north of the
 * summit. Sharp tops, which the satellite rounds off, were brought back to their surveyed heights.
 */
import * as THREE from "three";

export type Map2 = { W: number; N: number; res: number; w: number; h: number; step: number };
export const NEAR: Map2 = { W: -24320, N: 8192, res: 32, w: 1280, h: 960, step: 0.5 };
export const WIDE: Map2 = { W: -102400, N: 76800, res: 320, w: 640, h: 480, step: 4 };

/** The files hold differences between neighbours, low bytes first, then high bytes. */
export function unpack(b: Uint8Array, m: Map2) {
  const n = m.w * m.h;
  const out = new Float32Array(n);
  const q = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const z = b[i] | (b[i + n] << 8);
    q[i] = (z >>> 1) ^ -(z & 1);
  }
  for (let i = m.w; i < n; i++) q[i] += q[i - m.w];
  for (let y = 0; y < m.h; y++) {
    let s = 0;
    for (let x = 0; x < m.w; x++) {
      s += q[y * m.w + x];
      out[y * m.w + x] = s * m.step;
    }
  }
  return out;
}

async function load(url: string, m: Map2) {
  const r = await fetch(url);
  const s = r.body!.pipeThrough(new DecompressionStream("deflate"));
  return unpack(new Uint8Array(await new Response(s).arrayBuffer()), m);
}

/** Smooth (Catmull-Rom) height in one map, metres above the sea. */
export function sample(d: Float32Array, m: Map2, e: number, n: number) {
  const fx = (e - m.W) / m.res - 0.5;
  const fy = (m.N - n) / m.res - 0.5;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const at = (x: number, y: number) =>
    d[Math.min(m.h - 1, Math.max(0, y)) * m.w + Math.min(m.w - 1, Math.max(0, x))];
  const c = (a: number, b: number, p: number, q: number, t: number) =>
    b + 0.5 * t * (p - a + t * (2 * a - 5 * b + 4 * p - q + t * (3 * (b - p) + q - a)));
  const row = (y: number) => c(at(ix - 1, y), at(ix, y), at(ix + 1, y), at(ix + 2, y), tx);
  return c(row(iy - 1), row(iy), row(iy + 1), row(iy + 2), ty);
}

export class Ground {
  constructor(
    readonly near: Float32Array,
    readonly wide: Float32Array,
  ) {}
  static async load() {
    const [a, b] = await Promise.all([
      load("/3d/everest/near.bin", NEAR),
      load("/3d/everest/wide.bin", WIDE),
    ]);
    return new Ground(a, b);
  }
  height(e: number, n: number) {
    return sample(this.near, NEAR, e, n);
  }

  /** The maps for the graphics card: heights as they are, and which way the ground faces. */
  textures() {
    const height = (d: Float32Array, m: Map2) => {
      const t = new THREE.DataTexture(d, m.w, m.h, THREE.RedFormat, THREE.FloatType);
      t.needsUpdate = true;
      return t;
    };
    const facing = (d: Float32Array, m: Map2) => {
      const o = new Uint8Array(m.w * m.h * 4);
      const at = (x: number, y: number) =>
        d[Math.min(m.h - 1, Math.max(0, y)) * m.w + Math.min(m.w - 1, Math.max(0, x))];
      for (let y = 0; y < m.h; y++)
        for (let x = 0; x < m.w; x++) {
          const nx = -(at(x + 1, y) - at(x - 1, y)) / (2 * m.res);
          const nz = -(at(x, y + 1) - at(x, y - 1)) / (2 * m.res);
          // Slopes are kept on a curve, so that gentle ones do not come out in steps.
          const k = (s: number) =>
            127.5 + 127.5 * Math.sign(s) * Math.sqrt(Math.min(1, Math.abs(s) / 4));
          o.set([k(nx), k(nz), 0, 255], (y * m.w + x) * 4);
        }
      const t = new THREE.DataTexture(o, m.w, m.h, THREE.RGBAFormat);
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };
    return {
      tNear: height(this.near, NEAR),
      tWide: height(this.wide, WIDE),
      tNearN: facing(this.near, NEAR),
      tWideN: facing(this.wide, WIDE),
    };
  }
}

const f = (x: number) => x.toFixed(1);
/** The same heights on the graphics card. `p` is metres east and north of the summit. */
export const HEIGHT_GLSL = /* glsl */ `
uniform highp sampler2D tNear, tWide; uniform sampler2D tNearN, tWideN;
float hTap(highp sampler2D t, ivec2 i, ivec2 s){ return texelFetch(t, clamp(i, ivec2(0), s - 1), 0).r; }
vec4 cr(float t){ return 0.5 * vec4(((2.0 - t) * t - 1.0) * t, (3.0 * t - 5.0) * t * t + 2.0, ((4.0 - 3.0 * t) * t + 1.0) * t, (t - 1.0) * t * t); }
float hSmooth(highp sampler2D t, vec2 q, ivec2 s){ vec2 b = floor(q); vec4 x = cr(q.x - b.x), y = cr(q.y - b.y); ivec2 i = ivec2(b); float h = 0.0;
  for (int j = 0; j < 4; j++) { float r = 0.0; for (int k = 0; k < 4; k++) r += x[k] * hTap(t, i + ivec2(k - 1, j - 1), s); h += y[j] * r; } return h; }
vec2 nearQ(vec2 p){ return vec2(p.x - ${f(NEAR.W)}, ${f(NEAR.N)} - p.y) / ${f(NEAR.res)}; }
vec2 wideQ(vec2 p){ return vec2(p.x - ${f(WIDE.W)}, ${f(WIDE.N)} - p.y) / ${f(WIDE.res)}; }
/** 1 inside the finely known region, 0 outside it. */
float isNear(vec2 p){ vec2 q = nearQ(p) / vec2(${f(NEAR.w)}, ${f(NEAR.h)}); vec2 m = min(q, 1.0 - q); return smoothstep(0.001, 0.011, min(m.x, m.y)); }
/** Ribs and gullies finer than the survey, metres up or down (tools: everest_relief.py). */
uniform sampler2D tRelief;
float relief(vec2 p){ return (texture2D(tRelief, nearQ(p) / vec2(${f(NEAR.w)}, ${f(NEAR.h)})).r * 2.0 - 1.0) * 48.0; }
float farRelief(vec2 p){ vec2 q = abs(fract(p / vec2(81920.0, 61440.0)) * 2.0 - 1.0); return (texture2D(tRelief, q).r * 2.0 - 1.0) + 0.5 * (texture2D(tRelief, abs(fract(p.yx / 23000.0 + 0.37) * 2.0 - 1.0)).r * 2.0 - 1.0); }
float farTall(float h){ return 210.0 * smoothstep(4300.0, 6600.0, h) + 40.0; }
float landHeight(vec2 p){ float k = isNear(p); float a = k > 0.0 ? hSmooth(tNear, nearQ(p) - 0.5, ivec2(${NEAR.w}, ${NEAR.h})) : 0.0; float b = k < 1.0 ? hSmooth(tWide, wideQ(p) - 0.5, ivec2(${WIDE.w}, ${WIDE.h})) : 0.0; if (k < 1.0) b += farRelief(p) * farTall(b); if (k > 0.0) a += relief(p); return mix(b, a, k); }
vec2 unslope(vec2 c){ vec2 s = c * 2.0 - 1.0; return sign(s) * s * s * 4.0; }
/** (d/dx, d/dz) of the falling ground, as the x and z of an unnormalised upward normal. */
vec2 landSlope(vec2 p){ float k = isNear(p); vec2 r = vec2(0.0); if (k > 0.0) { const float E = 11.0; r = vec2(relief(p - vec2(E, 0.0)) - relief(p + vec2(E, 0.0)), relief(p + vec2(0.0, E)) - relief(p - vec2(0.0, E))) / (2.0 * E); }
  vec2 far_ = vec2(0.0); if (k < 1.0) { const float F = 110.0; far_ = vec2(farRelief(p - vec2(F, 0.0)) - farRelief(p + vec2(F, 0.0)), farRelief(p + vec2(0.0, F)) - farRelief(p - vec2(0.0, F))) * (farTall(hTap(tWide, ivec2(wideQ(p)), ivec2(${WIDE.w}, ${WIDE.h}))) / (2.0 * F)); }
  return r * k + mix(unslope(texture2D(tWideN, wideQ(p) / vec2(${f(WIDE.w)}, ${f(WIDE.h)})).rg) + far_, unslope(texture2D(tNearN, nearQ(p) / vec2(${f(NEAR.w)}, ${f(NEAR.h)})).rg), k); }`;
