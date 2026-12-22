/**
 * The walk across the erg (V60): one camera pose per part of the day. Each chapter is one straight,
 * eased move from the last pose to its own, with the aim turned as plain yaw and pitch (no roll),
 * then a slow drift while the words are read. Poses are given relative to the sand, so they always
 * sit on it; `stops` are where each chapter's subject stands (the chapters build on them).
 */
import * as THREE from "three";
import { duneHeight } from "./dunes";
import { TOTAL } from "./layout";

export type Pose = {
  /** Eye: x, z and height above the sand (metres). */
  eye: [number, number, number];
  /** Aim point: x, z and height above the sand. */
  look: [number, number, number];
  fov: number;
  fNumber: number;
  /** Variant for tall narrow screens (phones): further back, same subject. */
  narrow?: { eye: [number, number, number]; look?: [number, number, number]; fov?: number };
};

const at = (x: number, z: number, y: number) => new THREE.Vector3(x, duneHeight(x, z) + y, z);

/**
 * Index 0 is the opening's start, 1 its end (title), then 2..10 end each chapter 01..09, and 11 the
 * finale. +x is east, +z south: the walk goes from east to west, as the sun does.
 */
export const POSES: Pose[] = [
  // Before dawn: on the gentle top of a big dune, looking west to its brink, where the fox already
  // stands; the light arrives from behind the camera.
  { eye: [200, 2, 2.6], look: [169, 12, 2.2], fov: 44, fNumber: 11 },
  { eye: [184, 7, 1.6], look: [169.2, 12, 0.7], fov: 40, fNumber: 8 },
  // 01 dawn: low beside the fox at the brink, the drop and the western sky behind it.
  {
    eye: [170.5, 11.55, 0.2],
    look: [169.05, 12.3, 0.29],
    fov: 28,
    fNumber: 2.8,
    narrow: { eye: [170.9, 11.35, 0.3], look: [169.0, 12.02, 0.1], fov: 40 },
  },
  // 02 early morning: on the flat to the west, north of the jerboa's way home, so it hops left to
  // right towards its burrow (the sun from behind on the left).
  {
    eye: [118.08, 20.55, 0.1],
    look: [118.22, 22.0, 0.06],
    fov: 36,
    fNumber: 3.5,
    narrow: { eye: [118.17, 19.9, 0.16], look: [117.89, 21.9, 0.03], fov: 44 },
  },
  // 03 morning: on a low crest, looking west down into a corridor; the caravan walks north (right).
  {
    eye: [96, 50, 1.25],
    look: [66, 56.2, 1.3],
    fov: 27,
    fNumber: 8,
    narrow: { eye: [98, 47, 1.9], look: [66, 51.2, -1.6], fov: 38 },
  },
  // 04 late morning: below a 16 m slip face, looking up it; the tongues of sand to the right.
  {
    eye: [-42.3, -5.5, 1.6],
    look: [-36.4, -26.8, -1.2],
    fov: 42,
    fNumber: 8,
    narrow: { eye: [-45, -1.8, 1.8], look: [-29.5, -24, 1.0], fov: 52 },
  },
  // 05 noon: macro, on the flat to the north, looking north (the sun behind); the beetle rolls east.
  {
    eye: [-69.98, -23.64, 0.042],
    look: [-69.955, -24.0, 0.012],
    fov: 34,
    fNumber: 3.5,
    narrow: { eye: [-69.88, -23.46, 0.075], look: [-69.88, -24.0, -0.045], fov: 38 },
  },
  // 06 afternoon: the arch ahead, on the way to the oasis (the walk goes through it).
  {
    eye: [-98, -22, 1.6],
    look: [-106.3, -11.4, 3.2],
    fov: 46,
    fNumber: 8,
    narrow: { eye: [-96, -24, 1.8], look: [-108.8, -11.6, 3.4], fov: 50 },
  },
  // 07 late afternoon: through the arch to the oasis; from a little above, so the eye sees into the
  // clear pool, the low sun beyond the palms.
  {
    eye: [-154.5, 33.5, 2.2],
    look: [-167.0, 40.0, 1.0],
    fov: 46,
    fNumber: 5.6,
    narrow: { eye: [-152.5, 33.8, 2.6], look: [-166, 36.5, 0.6], fov: 52 },
  },
  // 08 sunset: back from the pool, still looking west: the ruined ksar beyond the water, dark against
  // the glow, palms either side. The walk stays east of the ruin, on the side the scan photographed.
  {
    eye: [-149, 31, 1.7],
    look: [-190, 32.0, 3.0],
    fov: 26,
    fNumber: 8,
    narrow: { eye: [-147, 26.5, 2.0], look: [-190, 26.8, 2.2], fov: 40 },
  },
  // 09 dusk: back up on the big dune's crest, the basin and the afterglow to the west.
  { eye: [-74, 30, 1.7], look: [-140, 32, 14], fov: 50, fNumber: 11 },
  // The finale: night, looking up at the Milky Way's core in the south-west, where it stands then.
  { eye: [-75, 30, 1.6], look: [-95, 47, 15], fov: 62, fNumber: 16 },
];

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Yaw/pitch of a direction (Euler YXZ, no roll). */
function aim(eye: THREE.Vector3, look: THREE.Vector3) {
  const d = look.clone().sub(eye);
  return {
    yaw: Math.atan2(-d.x, -d.z),
    pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)),
    dist: d.length(),
  };
}
function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

type Resolved = {
  eye: THREE.Vector3;
  yaw: number;
  pitch: number;
  dist: number;
  fov: number;
  fNumber: number;
};

function resolve(p: Pose, narrow: boolean): Resolved {
  const e = narrow && p.narrow ? p.narrow.eye : p.eye;
  const l = narrow && p.narrow?.look ? p.narrow.look : p.look;
  const eye = at(e[0], e[1], e[2]);
  const look = at(l[0], l[1], l[2]);
  const a = aim(eye, look);
  return { eye, ...a, fov: narrow && p.narrow?.fov ? p.narrow.fov : p.fov, fNumber: p.fNumber };
}

/**
 * Place the camera for global progress g. Returns the lens (focus distance and f-number).
 * Opening: 0 → 1 moves POSES[0] → POSES[1]. Chapter k (g in k..k+1): from POSES[k] to POSES[k+1]
 * over the first 45%, then a slow 2% push-in while the words are read.
 */
export function placeCamera(camera: THREE.PerspectiveCamera, g: number) {
  const narrow = camera.aspect < 0.8;
  const c = THREE.MathUtils.clamp(g, 0, TOTAL);
  let from: Resolved;
  let to: Resolved;
  let t: number;
  let drift = 0;
  if (c <= 1) {
    from = resolve(POSES[0], narrow);
    to = resolve(POSES[1], narrow);
    t = smoother(c);
  } else {
    const k = Math.min(POSES.length - 2, Math.floor(c));
    const u = c - k;
    from = resolve(POSES[k], narrow);
    to = resolve(POSES[k + 1], narrow);
    t = smoother(THREE.MathUtils.clamp(u / 0.45, 0, 1));
    drift = THREE.MathUtils.clamp((u - 0.45) / 0.55, 0, 1) * 0.02;
  }
  const eye = from.eye.clone().lerp(to.eye, t);
  const yaw = lerpAngle(from.yaw, to.yaw, t);
  const pitch = THREE.MathUtils.lerp(from.pitch, to.pitch, t);
  const dist = THREE.MathUtils.lerp(from.dist, to.dist, t);
  const dir = new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
  eye.addScaledVector(dir, dist * drift);
  // Between two poses the camera lifts clear of the dunes it crosses (most at mid-move), and is never
  // inside the sand.
  const lift = Math.sin(Math.PI * t) * 2.5;
  eye.y = Math.max(eye.y, duneHeight(eye.x, eye.z) + 0.12 + lift);
  camera.position.copy(eye);
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  const fov = THREE.MathUtils.lerp(from.fov, to.fov, t);
  if (Math.abs(camera.fov - fov) > 1e-3) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return {
    focus: Math.max(0.2, dist * (1 - drift)),
    fNumber: THREE.MathUtils.lerp(from.fNumber, to.fNumber, t),
    /** Where the camera looks (for the shadow camera). */
    target: eye.clone().addScaledVector(dir, Math.min(dist, 60)),
  };
}
