/**
 * The places of the climb (V85), each at its true position: metres east and north of the summit. From each
 * one the mountains stand where they really stand. x is east, y up, z south; heights in a pose are
 * metres above the ground at the place.
 */
import * as THREE from "three";
import { placeAt, SWITCH, TOTAL } from "./layout";

type V3 = [number, number, number];
export type Pose = {
  eye: V3;
  look: V3;
  fov: number;
  narrow?: { eye?: V3; look?: V3; fov?: number };
};
export type Place = {
  name: string;
  e: number;
  n: number;
  /** Local solar hour, for the sun; two when it moves while we are there. */
  hour: number | [number, number];
  /** Where the lens comes from (out of the cloud), as an offset from its pose, metres. */
  from: V3;
  /** Where it goes when it leaves (into the cloud). */
  leave: V3;
  pose: Pose;
  /** Metres the place stands above the surveyed ground (a crag the satellite does not see). */
  lift?: number;
  /** How far the light from below is that of snow (0..1). */
  snowy?: number;
  /** At night: where the moon stands (degrees from north, and up), and how strong it is. */
  moon?: { az: number; el: number; power: number };
  /** What the lens is focused on, metres off, when it is not the thing it looks at. */
  focus?: number;
  fNumber: number;
  /** The sea of cloud below: bottom, top (metres above the sea), how full, how dense. */
  sea: [number, number, number, number];
  /** Nearest thing the lens must draw, metres. */
  near: number;
};

/** A look towards a compass bearing (degrees from north, clockwise) and a height angle. */
const toward = (eye: V3, bearing: number, up: number, d = 1000): V3 => {
  const b = (bearing * Math.PI) / 180;
  const a = (up * Math.PI) / 180;
  return [
    eye[0] + Math.sin(b) * Math.cos(a) * d,
    eye[1] + Math.sin(a) * d,
    eye[2] - Math.cos(b) * Math.cos(a) * d,
  ];
};
/** A lens `back` metres behind the subject (and `side` to its right) looking along a bearing. */
const behind = (bearing: number, back: number, side: number, up: number): V3 => {
  const b = (bearing * Math.PI) / 180;
  return [-Math.sin(b) * back + Math.cos(b) * side, up, Math.cos(b) * back + Math.sin(b) * side];
};
/** Aim past a point beside the subject: `side` metres to its right, `up` above the ground. */
const beside = (bearing: number, side: number, up: number, deep = 0): V3 => {
  const b = (bearing * Math.PI) / 180;
  return [Math.cos(b) * side + Math.sin(b) * deep, up, Math.sin(b) * side - Math.cos(b) * deep];
};

export const PLACES: Place[] = [
  {
    name: "Above Khumjung",
    e: -20160,
    n: -18860,
    hour: 16.3,
    from: [-14, -9, 16],
    leave: [0, 16, 6],
    pose: {
      eye: [0, 9, 0],
      look: toward([0, 9, 0], 58, 7.5),
      fov: 32,
      narrow: { look: toward([0, 9, 0], 52, 1.5), fov: 46 },
    },
    focus: 400,
    fNumber: 16,
    sea: [2700, 3560, 0.66, 0.012],
    near: 0.4,
  },
  {
    name: "Phortse",
    e: -17700,
    n: -15752,
    hour: 15.6,
    from: behind(136, 5, 2, 3.4),
    leave: [0, 9, 3],
    pose: {
      eye: behind(136, 4.4, 0.7, 0.95),
      look: beside(136, -1.0, 1.55),
      fov: 42,
      narrow: { eye: behind(136, 5.6, 0.2, 1.1), look: beside(136, -0.1, 0.6), fov: 46 },
    },
    fNumber: 7,
    sea: [2700, 3500, 0.62, 0.012],
    near: 0.1,
  },
  {
    name: "Dingboche",
    e: -9440,
    n: -10376,
    hour: 21.5,
    moon: { az: 215, el: 52, power: 1 },
    from: behind(138, 5, -2, 4),
    leave: [0, 11, 4],
    pose: {
      eye: behind(138, 8.6, -1.7, 1.5),
      look: beside(138, -2.7, 2.85),
      fov: 48,
      narrow: { eye: behind(138, 11.5, -1.0, 1.6), look: beside(138, -2.0, 0.2), fov: 62 },
    },
    fNumber: 6,
    sea: [3300, 4050, 0.6, 0.012],
    near: 0.1,
  },
  {
    name: "Above the Gokyo lakes",
    e: -23880,
    n: -3720,
    hour: 15.2,
    from: [0, 14, 8],
    leave: [0, 18, 5],
    pose: {
      eye: [0, 2.1, 0],
      look: toward([0, 2.1, 0], 112, -5),
      fov: 50,
      narrow: { look: toward([0, 2.1, 0], 123, -12), fov: 60 },
    },
    focus: 16,
    fNumber: 9,
    sea: [3000, 3900, 0.62, 0.012],
    near: 0.2,
  },
  {
    name: "Chhukung",
    e: -5212,
    n: -9212,
    hour: 9.6,
    from: behind(42, 5, 1, 4),
    leave: [0, 9, 3],
    pose: {
      eye: behind(42, 3.3, 0.5, 1.55),
      look: beside(42, -0.55, 2.3),
      fov: 50,
      narrow: { eye: behind(42, 4.6, 0.9, 1.5), look: beside(42, 0.2, 1.25), fov: 58 },
    },
    fNumber: 9,
    sea: [3300, 4250, 0.6, 0.012],
    near: 0.1,
  },
  {
    name: "Kala Patthar",
    e: -9478,
    n: 863,
    lift: 5,
    hour: 9.2,
    from: behind(96, 1.2, 0.2, 1.3),
    leave: [0, 2, 0.5],
    pose: {
      eye: behind(96, 1.2, 0.1, 0.17),
      look: beside(96, -0.13, 0.4),
      fov: 38,
      narrow: { eye: behind(96, 1.35, 0.06, 0.2), look: beside(96, 0.02, 0.22), fov: 50 },
    },
    fNumber: 9,
    sea: [3300, 4250, 0.6, 0.012],
    near: 0.1,
  },
  {
    name: "Base Camp",
    e: -7200,
    n: 1740,
    hour: 18.52,
    from: behind(112, 5, 1, 4),
    leave: [0, 9, 3],
    pose: {
      eye: behind(112, 6.4, -0.4, 1.2),
      look: beside(112, -1.7, 1.75),
      fov: 44,
      narrow: { eye: behind(112, 8.2, 0, 1.3), look: beside(112, 0, 0.7), fov: 50 },
    },
    fNumber: 6,
    sea: [3300, 4250, 0.6, 0.012],
    near: 0.1,
  },
  {
    name: "Khumbu Icefall",
    snowy: 0.8,
    e: -5280,
    n: 1000,
    hour: 9.1,
    from: behind(104, 5, 0, 5),
    leave: [0, 8, 2],
    pose: {
      eye: behind(104, 7, 0.4, 1.6),
      look: beside(104, -1.6, 2.4),
      fov: 48,
      narrow: { eye: behind(104, 8.4, 0.4, 1.7), look: beside(104, 0, 0.9), fov: 54 },
    },
    fNumber: 8,
    sea: [3300, 4250, 0.6, 0.012],
    near: 0.1,
  },
  {
    name: "The Southeast Ridge",
    snowy: 0.3,
    e: 8,
    n: -292,
    hour: 17.9,
    from: behind(4, 5, 4, 5),
    leave: [0, 9, 3],
    pose: {
      eye: behind(338, 5.6, 6.6, 0.1),
      look: beside(338, 0.6, 1.0, 5),
      fov: 50,
      narrow: { eye: behind(338, 6.4, 6.4, 0.1), look: beside(338, 0.6, -1.2, 5), fov: 62 },
    },
    fNumber: 9,
    sea: [5200, 6300, 0.62, 0.012],
    near: 0.1,
  },
  {
    name: "The South Col",
    e: 500,
    n: -1600,
    hour: [4.35, 5.2],
    from: behind(345, 6, 0, 5),
    leave: [0, 11, 3],
    pose: {
      eye: behind(345, 7, 0, 1.7),
      look: toward(behind(345, 7, 0, 1.7), 327, 23),
      fov: 54,
      narrow: { look: toward(behind(345, 7, 0, 1.7), 345, 14), fov: 62 },
    },
    focus: 60,
    fNumber: 5,
    sea: [5200, 6300, 0.6, 0.012],
    near: 0.1,
  },
  {
    name: "The summit",
    snowy: 0.8,
    e: 48,
    n: 112,
    hour: [5.24, 5.6],
    from: behind(90, 4, 0, 3),
    leave: [0, 0, 0],
    pose: {
      eye: behind(90, 5.2, 0, 1.9),
      look: toward(behind(90, 5.2, 0, 1.9), 90, -1.5),
      fov: 52,
      narrow: {
        eye: behind(90, 5.2, 3.0, 1.8),
        look: toward(behind(90, 5.2, 3.0, 1.8), 72, -11),
        fov: 60,
      },
    },
    focus: 60,
    fNumber: 14,
    sea: [5400, 6600, 0.66, 0.012],
    near: 0.1,
  },
];

const smoother = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const V = (p: V3) => new THREE.Vector3(...p);

/** The hour at progress g: it moves on through a chapter where the light is the story. */
export function hourAt(k: number, g: number) {
  const h = PLACES[k].hour;
  if (typeof h === "number") return h;
  const u = Math.min(1, Math.max(0, (g - k - SWITCH) / (1 - SWITCH)));
  return h[0] + (h[1] - h[0]) * u;
}

/** Place the lens for progress g, in metres from the ground at its place. */
export function placeCamera(camera: THREE.PerspectiveCamera, g: number) {
  const k = placeAt(g);
  const p = PLACES[k];
  const narrow = camera.aspect < 0.8 ? p.pose.narrow : undefined;
  const eye = V(narrow?.eye ?? p.pose.eye);
  const look = V(narrow?.look ?? p.pose.look);
  const d = look.clone().sub(eye);
  const dist = d.length();
  d.normalize();
  const c = Math.min(TOTAL, Math.max(0, g));
  // Coming: a straight line out of the cloud to the pose; then a slow drift in; then up and away.
  const start = k === 0 ? 0 : k + SWITCH;
  const come = k === 0 ? smoother(c / 0.55) : smoother((c - start) / 0.32);
  const go = k < 10 ? smoother((c - (k + 1)) / SWITCH) : 0;
  const drift = Math.min(1, Math.max(0, (c - (start + 0.3)) / 0.6));
  eye.addScaledVector(V(p.from), 1 - come);
  eye.addScaledVector(d, Math.min(dist, 30) * 0.05 * drift);
  eye.addScaledVector(V(p.leave), go);
  camera.position.copy(eye);
  camera.rotation.set(Math.asin(d.y), Math.atan2(-d.x, -d.z), 0, "YXZ");
  const fov = narrow?.fov ?? p.pose.fov;
  if (Math.abs(camera.fov - fov) > 1e-3 || camera.near !== p.near) {
    camera.fov = fov;
    camera.near = p.near;
    camera.updateProjectionMatrix();
  }
  return { place: k, focus: p.focus ?? dist, fNumber: p.fNumber, target: look, go, come };
}
