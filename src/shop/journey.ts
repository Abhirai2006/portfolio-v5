/** The walk (V95): straight lines, level, one eased move between two stops and a rest at each. */
import * as THREE from "three";
import { TOTAL } from "./layout";

type Pose = {
  eye: [number, number, number];
  look: [number, number, number];
  fov: number;
  f: number;
};
const POSES: (Pose & { narrow: Pose })[] = [
  // The street.
  {
    eye: [1.9, 1.3, 8.2],
    look: [0.3, 1.52, 0],
    fov: 40,
    f: 5.6,
    narrow: { eye: [0.35, 1.35, 8.6], look: [0.1, 1.7, 0], fov: 56, f: 5.6 },
  },
  // The two windows.
  {
    eye: [-1.95, 1.34, 1.72],
    look: [-1.95, 1.05, -0.5],
    fov: 44,
    f: 5,
    narrow: { eye: [-1.95, 1.4, 3.0], look: [-1.95, 0.8, -0.5], fov: 66, f: 5 },
  },
  {
    eye: [1.95, 1.34, 1.72],
    look: [1.95, 1.05, -0.5],
    fov: 44,
    f: 5,
    narrow: { eye: [1.95, 1.4, 3.0], look: [1.95, 0.8, -0.5], fov: 66, f: 5 },
  },
  // Inside the door.
  {
    eye: [-0.3, 1.55, -0.5],
    look: [0.05, 1.38, -6],
    fov: 58,
    f: 6.3,
    narrow: { eye: [0.05, 1.55, -0.5], look: [0.4, 1.2, -6], fov: 72, f: 6.3 },
  },
  // The big one, from low down.
  {
    eye: [0.0, 0.98, -1.85],
    look: [0.5, 1.42, -4.6],
    fov: 52,
    f: 4.5,
    narrow: { eye: [0.55, 1.05, -1.3], look: [0.76, 1.2, -4.6], fov: 60, f: 4.5 },
  },
  // Along the shelves.
  {
    eye: [-0.66, 1.4, -3.1],
    look: [-2.8, 1.21, -3.1],
    fov: 45,
    f: 5,
    narrow: { eye: [0, 1.4, -2.7], look: [-2.8, 0.92, -2.7], fov: 66, f: 5 },
  },
  {
    eye: [-0.66, 1.4, -6.4],
    look: [-2.8, 1.21, -6.4],
    fov: 45,
    f: 5,
    narrow: { eye: [0, 1.4, -6.8], look: [-2.8, 0.92, -6.8], fov: 66, f: 5 },
  },
  // The wall of boxes, then the merch.
  {
    eye: [0, 1.4, -7.55],
    look: [0, 1.2, -10.5],
    fov: 46,
    f: 6.3,
    narrow: { eye: [0, 1.4, -6.4], look: [0, 0.85, -10.5], fov: 68, f: 6.3 },
  },
  {
    eye: [0.5, 1.5, -8.05],
    look: [3.1, 1.38, -8.05],
    fov: 50,
    f: 6.3,
    narrow: { eye: [-0.5, 1.5, -8.05], look: [3.1, 1.05, -8.05], fov: 60, f: 6.3 },
  },
  // Along the same wall, to the manga and manhwa.
  {
    eye: [1.28, 1.4, -5.55],
    look: [2.95, 1.31, -4.55],
    fov: 54,
    f: 6.3,
    narrow: { eye: [0.7, 1.42, -5.2], look: [2.95, 1.02, -5.05], fov: 58, f: 6.3 },
  },
];

const eyeA = new THREE.Vector3();
const eyeB = new THREE.Vector3();
const lookA = new THREE.Vector3();
const lookB = new THREE.Vector3();
const dir = new THREE.Vector3();
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** The camera at progress p; and how far off the thing it looks at is. */
export function placeCamera(camera: THREE.PerspectiveCamera, p: number) {
  const narrow = camera.aspect < 0.8;
  const at = (i: number) => (narrow ? POSES[i].narrow : POSES[i]);
  const k = Math.min(TOTAL - 1, Math.floor(p));
  const a = at(k);
  const b = at(k + 1);
  const u = smoother(THREE.MathUtils.clamp((p - k - 0.12) / 0.7, 0, 1));
  eyeA.set(...a.eye);
  eyeB.set(...b.eye);
  lookA.set(...a.look).sub(eyeA);
  lookB.set(...b.look).sub(eyeB);
  camera.position.lerpVectors(eyeA, eyeB, u);
  // Heading and tilt as plain angles, no roll. (The turn into the shelves is part of the same ease.)
  const yaw = (v: THREE.Vector3) => Math.atan2(-v.x, -v.z);
  const tilt = (v: THREE.Vector3) => Math.atan2(v.y, Math.hypot(v.x, v.z));
  camera.rotation.set(
    THREE.MathUtils.lerp(tilt(lookA), tilt(lookB), u),
    THREE.MathUtils.lerp(yaw(lookA), yaw(lookB), u),
    0,
    "YXZ",
  );
  camera.fov = THREE.MathUtils.lerp(a.fov, b.fov, u);
  camera.updateProjectionMatrix();
  dir.set(0, 0, -1).applyEuler(camera.rotation);
  return {
    focus: THREE.MathUtils.lerp(lookA.length(), lookB.length(), u),
    fNumber: THREE.MathUtils.lerp(a.f, b.f, u),
  };
}
