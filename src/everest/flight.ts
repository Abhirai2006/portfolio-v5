/**
 * The way from one place to the next (V97): a real flight over the real ground, in place of the cloud that
 * used to hide the change. It takes off and lands on a slope, goes as fast as it is high, so that the ground
 * always seems to pass at the same pace, and is lifted wherever a ridge would come near.
 */
export type Leg = {
  /** From and to: metres east, metres above the sea, metres north. */
  a: [number, number, number];
  b: [number, number, number];
  /** Metres of ground covered. */
  length: number;
  /** Where the lens is at s (0..1), and how high over the straight line between its ends. */
  at: (s: number) => { e: number; y: number; n: number; high: number };
};

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const STEPS = 400;

export function makeLeg(
  a: [number, number, number],
  b: [number, number, number],
  ground: (e: number, n: number) => number,
  /** How much of the usual height to climb. */
  climb = 1,
): Leg {
  const D = Math.max(1, Math.hypot(b[0] - a[0], b[2] - a[2]));
  // The shape of the way: steep at both ends, flattening out between them.
  const shape = (d: number) => 3 * climb * Math.pow(Math.min(d, D - d), 0.7);
  /** Points along the way are closer together near its ends. */
  const spot = (i: number) => (D * (1 - Math.cos((Math.PI * i) / STEPS))) / 2;
  const where = (d: number) => {
    const u = d / D;
    return {
      e: a[0] + (b[0] - a[0]) * u,
      n: a[2] + (b[2] - a[2]) * u,
      base: a[1] + (b[1] - a[1]) * u,
    };
  };
  // How far the ridges push up over that shape.
  const push = Array.from({ length: STEPS + 1 }, (_, i) => {
    const d = spot(i);
    const p = where(d);
    // Never nearer the ground than this; the ends themselves are where the scenes want them.
    const near = Math.min(d, D - d);
    const need = Math.min(240, 0.9 * near) * smooth(near / 60);
    return Math.max(0, ground(p.e, p.n) + need - p.base - shape(d));
  });
  // Round off what the ridges push up: wide, so the lens glides over and never hops.
  for (let turn = 0; turn < 2; turn++) {
    const reach = 22;
    const old = push.slice();
    const top = old.map((_, i) => {
      let m = old[i];
      const r = Math.min(reach, i, STEPS - i);
      for (let k = -r; k <= r; k++) m = Math.max(m, old[i + k]);
      return m;
    });
    for (let i = 1; i < STEPS; i++) {
      const r = Math.min(reach, i, STEPS - i);
      let sum = 0;
      let w = 0;
      for (let k = -r; k <= r; k++) {
        const g = 1 + Math.cos((Math.PI * k) / (r + 1));
        sum += top[i + k] * g;
        w += g;
      }
      push[i] = Math.max(old[i], sum / w);
    }
  }
  const rise = push.map((h, i) => h + shape(spot(i)));
  // The pace: as fast as we are high, so that the ground always slides by alike.
  const time = [0];
  for (let i = 1; i <= STEPS; i++) {
    const p = where(spot(i));
    const high = Math.max(0, p.base + rise[i] - ground(p.e, p.n));
    const d = spot(i) - spot(i - 1);
    const step = Math.hypot(d, rise[i] - rise[i - 1]);
    time.push(time[i - 1] + step / (5 + Math.min(1500, high)));
  }
  const all = time[STEPS];
  const at = (s: number) => {
    const t = Math.min(1, Math.max(0, s)) * all;
    let lo = 0;
    let hi = STEPS;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (time[m] <= t) lo = m;
      else hi = m;
    }
    const f = (t - time[lo]) / Math.max(1e-9, time[hi] - time[lo]);
    const p = where(spot(lo) + (spot(hi) - spot(lo)) * f);
    const high = rise[lo] + (rise[hi] - rise[lo]) * f;
    return { e: p.e, n: p.n, y: p.base + high, high };
  };
  return { a, b, length: D, at };
}
