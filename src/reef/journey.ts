/**
 * The dive (V83): one lens pose per chapter. Each chapter is one straight, eased move from the last pose
 * to its own, with the aim turned as plain yaw and pitch (no roll), then a slow drift while the words are
 * read. Heights are metres from the surface (negative is down).
 */
import * as THREE from "three";
import { fineBed, HOLE, PADS, seabed } from "./ground";
import { TOTAL } from "./layout";
import { DOME, waveHeight } from "./sea";

type V3 = [number, number, number];
export type Pose = {
  eye: V3;
  look: V3;
  fov: number;
  fNumber: number;
  /** How strongly the photographer's light is used (underwater, colour up close needs one). */
  lamp?: number;
  /** Variant for tall narrow screens (phones): the caption fills the lower half. */
  narrow?: { eye?: V3; look?: V3; fov?: number };
};

/** Where each chapter's subject is; the chapters build on them. */
const pad = (c: { x: number; z: number }) => new THREE.Vector3(c.x, fineBed(c.x, c.z), c.z);
export const AT = {
  /** 01: the middle of the turtle's glide, over a groove of sand. */
  turtle: new THREE.Vector3(2.7, -3.55, -15.2),
  /** 02: the lobster's hole, under a table coral on the groove's wall. */
  ledge: pad(PADS.ledge),
  /** 03: the axis the school turns about. */
  school: new THREE.Vector3(8.2, -9.3, -37.5),
  /** 04: the brain coral. */
  brain: pad(PADS.brain),
  /** 05: the sand by the mantis shrimp's burrow. */
  burrow: new THREE.Vector3(HOLE.x, seabed(HOLE.x, HOLE.z), HOLE.z),
  /** 06: the anemone, near the top of its mound. */
  anemone: pad(PADS.anemone),
  /** 07: jellyfish, in open water. */
  jelly: new THREE.Vector3(1.2, -11.2, -108),
  /** 08: the crab, on the terrace below the reef's edge, by the wreck. */
  crab: pad(PADS.crab),
  /** 09 and the finale: open sand among mounds. */
  sand: pad(PADS.sand),
  /** 09: the floor of the deep, where no daylight comes. */
  deep: pad(PADS.deep),
};
/** 08: where the old ship's stem stands; it lies away from there. */
export const WRECK = new THREE.Vector3(6.1, 0, -131.5);

const by = (p: THREE.Vector3, x: number, y: number, z: number): V3 => [p.x + x, p.y + y, p.z + z];

/** Index 0 is the opening's start, 1 its end, then 2..10 end each chapter 01..09, and 11 the finale. */
export const POSES: Pose[] = [
  { eye: [0, 0.62, 7], look: [0.4, 0.42, -40], fov: 44, fNumber: 22 },
  { eye: [0.6, -1.25, 2.2], look: [1.6, -2.7, -11], fov: 50, fNumber: 16 },
  // 01 the turtle seen from above and ahead, coming down over the sand, its shadow under it.
  {
    eye: by(AT.turtle, -0.15, 1.35, 2.35),
    look: by(AT.turtle, -0.62, -0.25, 0),
    fov: 46,
    fNumber: 8,
    lamp: 0.4,
    narrow: { eye: by(AT.turtle, -0.1, 1.7, 2.9), look: by(AT.turtle, -0.05, -0.85, 0.2), fov: 54 },
  },
  // 02 low and close at the hole under the table coral.
  {
    eye: by(AT.ledge, 0.5, 0.15, 0.6),
    look: by(AT.ledge, -0.1, 0.1, 0.06),
    fov: 34,
    fNumber: 9,
    lamp: 0.55,
    narrow: { eye: by(AT.ledge, 0.6, 0.26, 0.82), look: by(AT.ledge, 0.0, -0.01, 0.06), fov: 42 },
  },
  // 03 out from the slope, the school turning in open water.
  {
    eye: by(AT.school, -2.3, -0.55, 7.4),
    look: by(AT.school, -1.5, 0.3, 0),
    fov: 52,
    fNumber: 9,
    narrow: { eye: by(AT.school, -1.6, -0.3, 8.6), look: by(AT.school, -0.1, -1.4, 0), fov: 58 },
  },
  // 04 a hand's width from the brain coral.
  {
    eye: by(AT.brain, 0.14, 0.34, 0.36),
    look: by(AT.brain, -0.085, 0.2, 0.06),
    fov: 26,
    fNumber: 10,
    lamp: 0.8,
    narrow: { eye: by(AT.brain, 0.1, 0.4, 0.46), look: by(AT.brain, 0.0, 0.15, 0.06), fov: 34 },
  },
  // 05 at the burrow's mouth, eye to eye with the shrimp.
  {
    eye: by(AT.burrow, 0.1, 0.075, 0.34),
    look: by(AT.burrow, -0.045, 0.042, 0.04),
    fov: 30,
    fNumber: 11,
    lamp: 1,
    narrow: {
      eye: by(AT.burrow, 0.08, 0.11, 0.42),
      look: by(AT.burrow, 0.01, -0.005, 0.04),
      fov: 36,
    },
  },
  // 06 the anemone and its fish.
  {
    eye: by(AT.anemone, 0.46, 0.36, 0.98),
    look: by(AT.anemone, -0.33, 0.19, 0),
    fov: 34,
    fNumber: 9,
    lamp: 1,
    narrow: { eye: by(AT.anemone, 0.25, 0.42, 1.2), look: by(AT.anemone, 0, 0.03, 0), fov: 42 },
  },
  // 07 looking up a little at jellyfish in clear water.
  {
    eye: by(AT.jelly, 0.12, -0.28, 1.02),
    look: by(AT.jelly, -0.2, 0.14, 0),
    fov: 42,
    fNumber: 8,
    lamp: 0.5,
    narrow: { eye: by(AT.jelly, 0, -0.3, 1.35), look: by(AT.jelly, 0.07, -0.1, 0), fov: 48 },
  },
  // 08 on the terrace: the crab among what people have let fall, the old ship standing behind it.
  {
    eye: by(AT.crab, -0.21, 0.24, 0.74),
    look: by(AT.crab, -0.36, 0.23, -1.2),
    fov: 46,
    fNumber: 26,
    lamp: 0.8,
    narrow: { eye: by(AT.crab, 0.02, 0.36, 1.25), look: by(AT.crab, 0.2, 0.0, -1), fov: 60 },
  },
  // 09 in the dark, by the light the animals make.
  {
    eye: by(AT.deep, -0.1, 0.92, 1.75),
    look: by(AT.deep, -0.36, 0.78, 0),
    fov: 44,
    fNumber: 8,
    lamp: 0.05,
    narrow: { eye: by(AT.deep, 0.2, 0.95, 2.1), look: by(AT.deep, 0.24, 0.55, 0), fov: 52 },
  },
  // The finale: back on the reef, after dark and before the moon is up, as the corals spawn.
  {
    eye: by(AT.sand, 0.2, 1.25, 1.4),
    look: by(AT.sand, -0.6, 3.9, -7),
    fov: 62,
    fNumber: 5.6,
    lamp: 0.9,
    narrow: { look: by(AT.sand, 0, 3.2, -7), fov: 66 },
  },
];

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const V = (p: V3) => new THREE.Vector3(...p);

function aim(eye: THREE.Vector3, look: THREE.Vector3) {
  const d = look.clone().sub(eye);
  return {
    yaw: Math.atan2(-d.x, -d.z),
    pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)),
    dist: d.length(),
  };
}
function resolve(p: Pose, narrow: boolean) {
  const n = narrow ? p.narrow : undefined;
  const eye = V(n?.eye ?? p.eye);
  return {
    eye,
    ...aim(eye, V(n?.look ?? p.look)),
    fov: n?.fov ?? p.fov,
    fNumber: p.fNumber,
    lamp: p.lamp ?? 0,
  };
}
const lerpAngle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/**
 * The opening sinks through the surface in three parts: over the water, half in and half out while the
 * title gathers, then under. The height is written out so the waterline sits still in the frame.
 */
export function openingHeight(g: number, water: number) {
  const s = (a: number, b: number) => smoother(THREE.MathUtils.clamp((g - a) / (b - a), 0, 1));
  // At the waterline the lens floats: it rides the waves, so the line stays across the frame.
  const float = s(0, 0.34) * (1 - s(0.74, 1));
  return 0.62 - 0.6 * s(0, 0.34) - 1.27 * s(0.7, 1) + water * float;
}

/** Place the lens for global progress g. Returns its focus distance and f-number. */
export function placeCamera(camera: THREE.PerspectiveCamera, g: number, t: number) {
  const narrow = camera.aspect < 0.8;
  const c = THREE.MathUtils.clamp(g, 0, TOTAL);
  const k = c <= 1 ? 0 : Math.min(POSES.length - 2, Math.floor(c));
  const from = resolve(POSES[k], narrow);
  const to = resolve(POSES[k + 1], narrow);
  const u = c - k;
  const k2 = c <= 1 ? smoother(u) : smoother(THREE.MathUtils.clamp(u / 0.46, 0, 1));
  const drift = c <= 1 ? 0 : THREE.MathUtils.clamp((u - 0.46) / 0.54, 0, 1) * 0.045;
  const eye = from.eye.clone().lerp(to.eye, k2);
  if (c <= 1) eye.y = openingHeight(c, waveHeight(eye.x, eye.z - DOME, t));
  const yaw = lerpAngle(from.yaw, to.yaw, k2);
  // (The lens stays level while it is half in the water, and tips down once it is under.)
  const pt = c <= 1 ? smoother(THREE.MathUtils.clamp((u - 0.62) / 0.38, 0, 1)) : k2;
  const pitch = THREE.MathUtils.lerp(from.pitch, to.pitch, pt);
  const dist = THREE.MathUtils.lerp(from.dist, to.dist, k2);
  const dir = new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
  eye.addScaledVector(dir, dist * drift);
  // Down into the deep, and up from it to the reef again: both ways lead through water with no light in it,
  // so the lens goes until nothing can be seen, and comes out of the same dark somewhere else.
  let light = 1;
  if (k >= 9) {
    const drop = k === 9 ? 8 : -0.8;
    const up = THREE.MathUtils.smootherstep(u, 0, 0.2);
    // (Going down takes longer: two animals are met on the way, each alone.)
    const out = THREE.MathUtils.smootherstep(u, 0.2, k === 9 ? 0.6 : 0.5);
    light =
      u < 0.2
        ? 1 - THREE.MathUtils.smoothstep(u, 0.06, 0.19)
        : THREE.MathUtils.smoothstep(u, 0.21, k === 9 ? 0.29 : 0.4);
    const at = u < 0.2 ? from : to;
    eye.copy(at.eye);
    eye.y += u < 0.2 ? (k === 9 ? 1.6 : 3.4) * up : drop * (1 - out);
    camera.position.copy(eye);
    camera.rotation.set(
      at.pitch + (u < 0.2 ? 0.12 * up : (k === 9 ? -0.16 : -0.1) * (1 - out)),
      at.yaw,
      0,
      "YXZ",
    );
    if (Math.abs(camera.fov - at.fov) > 1e-3) {
      camera.fov = at.fov;
      camera.updateProjectionMatrix();
    }
    const see = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    return {
      focus: at.dist,
      fNumber: at.fNumber,
      lamp: at.lamp * light,
      light,
      target: eye.clone().addScaledVector(see, Math.min(at.dist, u < 0.2 ? 12 : 3)),
    };
  }
  if (c > 1) {
    // Between two places the lens rises over what lies between them, and is never in the ground.
    const lift = Math.sin(Math.PI * k2) * 1.3;
    eye.y = Math.min(-0.6, Math.max(eye.y, seabed(eye.x, eye.z) + 0.07 + lift));
  }
  camera.position.copy(eye);
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  const fov = THREE.MathUtils.lerp(from.fov, to.fov, k2);
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return {
    focus: Math.max(0.12, dist * (1 - drift)),
    fNumber: THREE.MathUtils.lerp(from.fNumber, to.fNumber, k2),
    // (The light goes off as the lens leaves, and comes on as it settles.)
    lamp:
      from.lamp * (1 - THREE.MathUtils.smoothstep(k2, 0.05, 0.4)) +
      to.lamp * THREE.MathUtils.smoothstep(k2, 0.55, 1),
    light,
    target: eye.clone().addScaledVector(dir, Math.min(dist, 12)),
  };
}
/** The straight lines the lens flies along, for keeping them clear. */
export const WAY: [THREE.Vector3, THREE.Vector3][] = POSES.slice(1).map((p, i) => [
  V(POSES[i].eye),
  V(p.eye),
]);
