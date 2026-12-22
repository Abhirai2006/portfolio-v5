/**
 * The stream's flow map (V77): which way the water moves at every point, and where it carries foam.
 * Worked out once, on the stream's own grid (s along it, d across), from what a stream does: fast in
 * the middle and still at the banks; pushed outwards from under a waterfall; round the boulders, not
 * through them; turning slowly in the slack water to each side of the fall. The foam starts where the
 * water lands and is carried along that flow while its bubbles burst.
 *
 * Each texel: velocity (world x, z, m/s), foam 0..1, chop 0..1 (how broken the surface is). The water
 * (lib/water.ts) slides its ripples and foam along it.
 */
import * as THREE from "three";

export type Splash = { s: number; d: number; power: number };
export type Stone = { s: number; d: number; r: number };

export function bakeFlow(o: {
  from: number;
  to: number;
  /** Half the width covered, metres. */
  half: number;
  splashes: Splash[];
  stones: Stone[];
  /** (s, d) velocity → world (x, z), at s. */
  world: (s: number, vs: number, vd: number) => [number, number];
  lite: boolean;
}) {
  const NS = o.lite ? 220 : 380;
  const ND = o.lite ? 40 : 72;
  const ds = (o.to - o.from) / (NS - 1);
  const dd = (2 * o.half) / (ND - 1);
  const vs = new Float32Array(NS * ND);
  const vd = new Float32Array(NS * ND);
  const src = new Float32Array(NS * ND);
  const chop = new Float32Array(NS * ND);
  const foot = o.splashes.length
    ? o.splashes.reduce((a, p) => a + p.s, 0) / o.splashes.length
    : -1e3;
  for (let i = 0; i < NS; i++)
    for (let j = 0; j < ND; j++) {
      const s = o.from + i * ds;
      const d = -o.half + j * dd;
      const k = i * ND + j;
      const w = Math.max(0, 1 - (d / (o.half * 0.86)) ** 2);
      // The pool under the fall is wide and slack; past it the stream gathers itself.
      const pool = Math.exp(-(((s - foot - 1.5) / 3.2) ** 2));
      let u = (0.05 + 0.3 * w) * (1 - 0.45 * pool);
      let v = 0;
      for (const p of o.splashes) {
        const rs = s - p.s;
        const rd = d - p.d;
        const r2 = rs * rs + rd * rd;
        const push = (p.power * 1.15 * Math.exp(-r2 / 3.2)) / Math.sqrt(r2 + 0.06);
        u += rs * push;
        v += rd * push;
        src[k] += p.power * Math.exp(-r2 / 0.16);
        chop[k] += p.power * Math.exp(-r2 / 2.2);
      }
      // Slack water turns back on itself to each side of the fall.
      for (const side of [-1, 1]) {
        const rs = s - (foot + 2.4);
        const rd = d - side * o.half * 0.6;
        const e = 0.5 * Math.exp(-(rs * rs + rd * rd) / 2.4);
        u += side * rd * e;
        v -= side * rs * e;
      }
      for (const b of o.stones) {
        const rs = s - b.s;
        const rd = d - b.d;
        const r = Math.hypot(rs, rd) + 1e-3;
        const near = Math.exp(-((r / (b.r * 1.5)) ** 2));
        const into = Math.min(0, (u * rs + v * rd) / r);
        u -= (into * rs * near) / r;
        v -= (into * rd * near) / r;
      }
      vs[k] = u * Math.min(1, w * 5);
      vd[k] = v * Math.min(1, w * 5);
    }
  // Carry the foam: where the water at each point came from a moment ago, and what is left of it.
  let foam = new Float32Array(NS * ND);
  const read = (a: Float32Array, x: number, y: number) => {
    const cx = Math.min(NS - 1.001, Math.max(0, x));
    const cy = Math.min(ND - 1.001, Math.max(0, y));
    const i = Math.floor(cx);
    const j = Math.floor(cy);
    const fx = cx - i;
    const fy = cy - j;
    const k = i * ND + j;
    return (
      (a[k] * (1 - fy) + a[k + 1] * fy) * (1 - fx) +
      (a[k + ND] * (1 - fy) + a[k + ND + 1] * fy) * fx
    );
  };
  const dt = 0.25;
  for (let step = 0; step < 90; step++) {
    const next = new Float32Array(NS * ND);
    for (let i = 0; i < NS; i++)
      for (let j = 0; j < ND; j++) {
        const k = i * ND + j;
        const f = read(foam, i - (vs[k] * dt) / ds, j - (vd[k] * dt) / dd);
        next[k] = Math.min(1.6, f * 0.86 + Math.min(1.1, src[k]) * dt);
      }
    foam = next;
  }
  const data = new Uint16Array(NS * ND * 4);
  const h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < NS; i++)
    for (let j = 0; j < ND; j++) {
      const k = i * ND + j;
      const [x, z] = o.world(o.from + i * ds, vs[k], vd[k]);
      data.set([h(x), h(z), h(Math.min(1, foam[k])), h(Math.min(1, chop[k]))], (j * NS + i) * 4);
    }
  const t = new THREE.DataTexture(data, NS, ND, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
