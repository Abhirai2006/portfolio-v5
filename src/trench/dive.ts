/**
 * The dive (V98). The lens falls down one line, turning slowly as it goes, as a sinking thing does. Each
 * place is built in its own frame: the lens at the origin looking along -z (`stand`), so a scene is composed
 * as the eye sees it. The trench's wall steps outwards as it goes down, and so do we (V100): from a ledge the
 * lens backs off over the edge, sees what it leaves, and sinks along the cliff until that is lost in the dark. The fall between two places is eased at both ends; the lens looks down into the dark on
 * the way and comes level as the next animal rises into the light.
 */
import * as THREE from "three";
import { fallOf, STOPS, TOTAL } from "./layout";
import { DOME, waveHeight } from "./sea";

export type Pose = {
  /** Metres below the surface (negative is down). */
  y: number;
  /** Which way the place faces (radians, anticlockwise from above); how far the lens looks to its left, so
   *  that the subject stands clear of the words; and how far up. */
  yaw: number;
  aside?: number;
  pitch: number;
  fov: number;
  fNumber: number;
  /** Metres to what it is focused on. */
  focus: number;
  /** The diver's lamp: how strong, and how far it carries. */
  lamp: number;
  reach?: number;
  /** For tall narrow screens: the words fill the lower half, so look lower, wider, from further back. */
  narrow?: { yaw?: number; pitch?: number; fov?: number; back?: number };
};

const Y = (i: number) => STOPS[i].y;
/** Index 0: the opening's end; 1..9 the chapters; 10 the bottom. */
export const POSES: Pose[] = [
  { y: Y(0), yaw: 0, pitch: -0.02, fov: 52, fNumber: 16, focus: 12, lamp: 0 },
  // 01 the whale and her calf, passing a little above us, the light behind them.
  {
    y: Y(1),
    yaw: 0.35,
    aside: 0.2,
    pitch: 0.16,
    fov: 54,
    fNumber: 11,
    focus: 15,
    lamp: 0,
    narrow: { pitch: 0.05, fov: 66, back: 5, yaw: -0.02 },
  },
  // 02 jellyfish against the last blue light.
  {
    y: Y(2),
    yaw: -0.2,
    pitch: 0.24,
    fov: 48,
    fNumber: 8,
    focus: 1.15,
    lamp: 0.35,
    narrow: { pitch: 0.02, fov: 58, back: 0.35, yaw: -0.13 },
  },
  // 03 lanternfish: one comes close.
  {
    y: Y(3),
    yaw: 0.3,
    pitch: 0.02,
    fov: 44,
    fNumber: 7,
    focus: 0.68,
    lamp: 0.5,
    narrow: { pitch: -0.12, fov: 56, back: 0.2, yaw: -0.2 },
  },
  // 04 the siphonophore.
  {
    y: Y(4),
    yaw: -0.25,
    pitch: 0.05,
    fov: 42,
    fNumber: 14,
    focus: 0.82,
    lamp: 0.6,
    narrow: { pitch: -0.1, fov: 54, back: 0.32, yaw: -0.15 },
  },
  // 05 the glass amphipod.
  {
    y: Y(5),
    yaw: 0.25,
    pitch: 0,
    fov: 34,
    fNumber: 16,
    focus: 0.36,
    lamp: 0.8,
    narrow: { pitch: -0.1, fov: 46, back: 0.08, yaw: -0.13 },
  },
  // 06 the glass house on its rock.
  {
    y: Y(6),
    yaw: -0.15,
    aside: 0.16,
    pitch: -0.27,
    fov: 42,
    fNumber: 10,
    focus: 1.05,
    lamp: 0.9,
    narrow: { pitch: -0.4, fov: 52, back: 0.3, yaw: -0.13 },
  },
  // 07 the anglerfish.
  {
    y: Y(7),
    yaw: 0.2,
    pitch: 0.0,
    fov: 42,
    fNumber: 8,
    focus: 1.2,
    lamp: 0.05,
    narrow: { pitch: -0.13, fov: 52, back: 0.4, yaw: -0.2 },
  },
  // 08 the vent, thirty metres tall, and the machine at work on it.
  {
    y: Y(8),
    yaw: -0.3,
    aside: 0.13,
    pitch: 0.2,
    fov: 58,
    fNumber: 16,
    focus: 9,
    lamp: 0.0,
    narrow: { pitch: -0.09, fov: 68, back: 3, yaw: -0.1 },
  },
  // 09 the mud builders.
  {
    y: Y(10),
    yaw: 0.15,
    aside: 0.1,
    pitch: -0.3,
    fov: 40,
    fNumber: 11,
    focus: 0.72,
    lamp: 0.9,
    narrow: { pitch: -0.42, fov: 50, back: 0.2, yaw: -0.05 },
  },
  // The bottom.
  {
    y: Y(11),
    yaw: 0,
    pitch: -0.13,
    fov: 54,
    fNumber: 11,
    focus: 2.4,
    lamp: 1.5,
    reach: 16,
    narrow: { pitch: -0.24, fov: 62, back: 0.4, yaw: -0.24 },
  },
];

/** From a ledge: how far back the lens is when it starts down (clear of the edge), and when it is down. */
const LEAVE: Record<number, { clear: number; out: number }> = {
  6: { clear: 4.4, out: 11 },
  8: { clear: 11, out: 24 },
  9: { clear: 4.2, out: 24 },
};
/** Where each place is, seen from above: straight under the one before, or out from its ledge. */
const AT: THREE.Vector2[] = [];
POSES.forEach((_, k) => {
  const last = AT[k - 1] ?? new THREE.Vector2();
  const leave = LEAVE[k - 1];
  const from = POSES[k - 1];
  AT.push(
    leave
      ? new THREE.Vector2(Math.sin(from.yaw), Math.cos(from.yaw))
          .multiplyScalar(leave.out)
          .add(last)
      : last.clone(),
  );
});

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smoother = (x: number) => {
  const t = clamp01(x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const mix = THREE.MathUtils.lerp;

/** The frame of place `k`: the lens at the origin, looking along -z (before it looks up or down). */
export function stand(k: number, out = new THREE.Group()) {
  const p = POSES[k];
  out.position.set(AT[k].x, p.y, AT[k].y);
  out.rotation.set(0, p.yaw, 0);
  out.updateMatrixWorld(true);
  return out;
}

/** The snailfish's place, on the last fall: its own frame, passed at STOPS[9]. */
export const PASS = { x: AT[9].x, y: STOPS[9].y, z: AT[9].y, yaw: -0.35 };

/** How far along its way out the lens is, and how far down: out over the edge first, then down. */
function leaving(f: number, clear: number, out: number) {
  const back = smoother(f / 0.36);
  const on = smoother((f - 0.3) / 0.7);
  return { x: (clear * back + (out - clear) * on) / out, down: smoother((f - 0.24) / 0.76) };
}

/** The opening: over the water, half in and half out while the title gathers, then under. */
export function openingHeight(g: number, water: number) {
  const s = (a: number, b: number) => smoother((g - a) / (b - a));
  const float = s(0, 0.34) * (1 - s(0.74, 1));
  return 0.62 - 0.6 * s(0, 0.34) + (Y(0) - 0.02) * s(0.7, 1) + water * float;
}

export type Shot = {
  focus: number;
  fNumber: number;
  lamp: number;
  reach: number;
  target: THREE.Vector3;
  /** Height of the lens without the small sway, metres (for the gauge). */
  y: number;
  /** 0 when we rest, 1 in the middle of a fall, and how fast we sink (metres of scene per unit of g). */
  falling: number;
  /** 0..1: backing off a ledge or sinking along the wall under it: the lamp is turned up for the rock. */
  cliff: number;
};

export function placeCamera(camera: THREE.PerspectiveCamera, g: number, t: number): Shot {
  const c = Math.min(TOTAL, Math.max(0, g));
  const narrow = camera.aspect < 0.8;
  const see = (p: Pose) => ({
    yaw: p.yaw + (narrow ? (p.narrow?.yaw ?? 0) : (p.aside ?? 0)),
    pitch: (narrow ? p.narrow?.pitch : undefined) ?? p.pitch,
    fov: (narrow ? p.narrow?.fov : undefined) ?? p.fov,
    back: (narrow ? p.narrow?.back : undefined) ?? 0,
  });
  const k = c < 1 ? 0 : Math.min(POSES.length - 1, Math.floor(c));
  const to = POSES[k];
  const from = POSES[Math.max(0, k - 1)];
  const b = see(to);
  let y: number;
  let yaw = b.yaw;
  let pitch = b.pitch;
  let fov = b.fov;
  let back = b.back;
  let focus = to.focus;
  let fNumber = to.fNumber;
  let lamp = to.lamp;
  let reach = to.reach ?? 5;
  let falling = 0;
  /** Seen from above: 0 at the place we leave, 1 at the one we go to. */
  let gone = 1;
  let cliff = 0;
  if (k === 0) {
    y = openingHeight(c, waveHeight(0, -DOME, t));
  } else {
    const a = see(from);
    const F = fallOf(k);
    const u = c - k;
    const f = clamp01(u / F);
    const leave = LEAVE[k - 1];
    const off = leave ? leaving(k === 9 ? f / 0.46 : f, leave.clear, leave.out) : null;
    if (off) gone = clamp01(off.x);
    const s = off && k !== 9 ? off.down : smoother(f);
    // While it backs off, the lens keeps what it leaves in view, and the edge comes into the frame below it.
    const reveal = off ? smoother(clamp01(f / (k === 9 ? 0.17 : 0.36))) * (1 - s) : 0;
    if (k === 9) {
      // Two falls in one, with a moment by the snailfish between them.
      const mid = 0.46;
      const near = narrow ? 44 : 33;
      const pass = PASS.yaw - (narrow ? 0.2 : 0);
      y =
        f < mid
          ? mix(from.y, PASS.y, off!.down)
          : mix(PASS.y, to.y, smoother((f - mid) / (1 - mid)));
      const by = Math.exp(-Math.pow((f - mid) / 0.13, 2));
      const w = f < mid ? off!.down : smoother((f - mid) / (1 - mid));
      const [p0, p1] = f < mid ? [a.yaw, pass] : [pass, b.yaw];
      const [q0, q1] = f < mid ? [a.pitch, 0.02] : [0.02, b.pitch];
      const [v0, v1] = f < mid ? [a.fov, near] : [near, b.fov];
      const [h0, h1] = f < mid ? [a.back, 0] : [0, b.back];
      const dip =
        f < 1 ? Math.sin(Math.PI * (f < mid ? off!.down : (f - mid) / (1 - mid))) ** 2 : 0;
      yaw = mix(p0, p1, w);
      pitch = mix(q0, q1, w) - 0.34 * dip;
      fov = mix(v0, v1, w) + 5 * dip;
      back = mix(h0, h1, w);
      focus = mix(f < mid ? from.focus : 1.25, f < mid ? 1.25 : to.focus, w);
      lamp = Math.max(mix(f < mid ? from.lamp : 0.9, f < mid ? 0.9 : to.lamp, w), 0.35 * dip);
      lamp = mix(lamp, 0.9, by);
      falling = dip;
    } else {
      y = mix(from.y, to.y, s);
      yaw = mix(a.yaw, b.yaw, s);
      falling = f < 1 ? Math.sin(Math.PI * (off ? s : f)) ** 2 : 0;
      // Into the first water we look along; further down, down into the dark, then level again.
      pitch = mix(a.pitch, b.pitch, s) - (k === 1 ? 0.05 : 0.34) * falling;
      fov = mix(a.fov, b.fov, s) + 5 * falling;
      back = mix(a.back, b.back, s);
      focus = Math.exp(mix(Math.log(from.focus), Math.log(to.focus), s));
      fNumber = mix(from.fNumber, to.fNumber, s);
      lamp = Math.max(
        from.lamp * (1 - clamp01(f * 3)),
        to.lamp * smoother((f - 0.5) / 0.5),
        k > 2 ? 0.3 * falling : 0,
        // The wall is lit for as long as it is near.
        off ? 0.95 * (1 - smoother((f - 0.5) / 0.4)) : 0,
      );
      reach = mix(from.reach ?? 5, to.reach ?? 5, s);
    }
    if (off) {
      const { clear } = leave;
      // Focus goes to the edge and the wall, and the lamp must carry that far.
      const wall = clear * gone * (leave.out / clear);
      const near = smoother(Math.min(1, f * (k === 9 ? 7 : 4))) * (1 - smoother((f - 0.45) / 0.4));
      focus = mix(focus, Math.max(focus, Math.min(wall, clear * 1.3)), near);
      reach = Math.max(reach, mix(5, clear * 3.4, near));
      if (k === 9) lamp = Math.max(lamp, 2 * smoother(1 - (f - 0.24) / 0.2) * near);
      pitch = mix(pitch, -0.15, reveal * 0.85);
      cliff = near;
    }
    // While the words are read the lens drifts in, and hangs in the water as a diver does.
    const rest = clamp01((u - F) / (1 - F));
    back -= to.focus * 0.07 * rest * (k === 1 ? 2 : 1);
    if (k === 1 && u > F) yaw -= 0.1 * rest;
  }
  const hang = c < 1 ? 0 : Math.min(0.02, focus * 0.012);
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
  const level = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const here = AT[Math.max(0, k)];
  const last = AT[Math.max(0, k - 1)];
  camera.position
    .set(mix(last.x, here.x, gone), y, mix(last.y, here.y, gone))
    .addScaledVector(level, back);
  camera.position.x += hang * Math.sin(t * 0.37);
  camera.position.y += hang * Math.sin(t * 0.53 + 1);
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return {
    focus: Math.max(0.12, focus + back),
    fNumber,
    lamp,
    reach,
    y: c < 1 ? camera.position.y : y,
    falling,
    cliff,
    target: camera.position.clone().addScaledVector(dir, Math.min(focus + back, 12)),
  };
}
