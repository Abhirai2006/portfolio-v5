/**
 * The places of the climb (V85), each at its true position: metres east and north of the summit. From each
 * one the mountains stand where they really stand. x is east, y up, z south; heights in a pose are
 * metres above the ground at the place.
 */
import * as THREE from "three";
import { FLIGHT, placeAt, TOTAL } from "./layout";
import { makeLeg, type Leg } from "./flight";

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
  /** Local solar hour, for the sun, counted on from the first day (39 is three in the afternoon of the second);
   *  two when it moves while we are there. */
  hour: number | [number, number];
  pose: Pose;
  /** Metres the place stands above the surveyed ground (a crag the satellite does not see). */
  lift?: number;
  /** How far the light from below is that of snow (0..1). */
  snowy?: number;
  /** What the lens is focused on, metres off, when it is not the thing it looks at. */
  focus?: number;
  fNumber: number;
  /** The lens goes along with something here: which way, and how far while the words are read. */
  travel?: { bearing: number; metres: number };
  /** The sea of cloud far below, at the high camps only: bottom, top (metres above the sea), how full, how dense. */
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

/** Where the moon stands on the clear nights (degrees from north, and up). */
export const MOON = { az: 215, el: 52 };

export const PLACES: Place[] = [
  {
    name: "Above Khumjung",
    e: -20160,
    n: -18860,
    hour: 15.4,
    pose: {
      eye: [0, 9, 0],
      look: toward([0, 9, 0], 58, 7.5),
      fov: 32,
      narrow: { look: toward([0, 9, 0], 52, 1.5), fov: 46 },
    },
    focus: 400,
    fNumber: 16,
    sea: [2700, 3560, 0.66, 0],
    near: 0.4,
  },
  {
    name: "Phortse",
    e: -17700,
    n: -15752,
    hour: 16.3,
    pose: {
      eye: behind(136, 4.4, 0.7, 0.95),
      look: beside(136, -1.0, 1.55),
      fov: 42,
      narrow: { eye: behind(136, 5.6, 0.2, 1.1), look: beside(136, -0.1, 0.6), fov: 46 },
    },
    fNumber: 7,
    sea: [2700, 3500, 0.62, 0],
    near: 0.1,
  },
  {
    name: "Dingboche",
    e: -9440,
    n: -10376,
    hour: 21.5,
    pose: {
      eye: behind(138, 8.6, -1.7, 1.5),
      look: beside(138, -2.7, 2.85),
      fov: 48,
      narrow: { eye: behind(138, 11.5, -1.0, 1.6), look: beside(138, -2.0, 0.2), fov: 62 },
    },
    fNumber: 6,
    sea: [3300, 4050, 0.6, 0],
    near: 0.1,
  },
  {
    name: "Above the Gokyo lakes",
    e: -23280,
    n: -4120,
    hour: 39.2,
    // (In the air, with the geese: nothing stands within half a kilometre of their way.)
    pose: {
      eye: [0, 658, 0],
      look: toward([0, 658, 0], 112, -8, 9),
      fov: 46,
      narrow: { look: toward([0, 658, 0], 116, -13, 9), fov: 58 },
    },
    travel: { bearing: 22, metres: 420 },
    fNumber: 9,
    sea: [3000, 3900, 0.62, 0],
    near: 0.2,
  },
  {
    name: "Chhukung",
    e: -5212,
    n: -9212,
    hour: 40.6,
    pose: {
      eye: behind(42, 3.3, 0.5, 1.55),
      look: beside(42, -0.55, 2.3),
      fov: 50,
      narrow: { eye: behind(42, 4.6, 0.9, 1.5), look: beside(42, 0.2, 1.25), fov: 58 },
    },
    fNumber: 9,
    sea: [3300, 4250, 0.6, 0],
    near: 0.1,
  },
  {
    name: "Kala Patthar",
    e: -9478,
    n: 863,
    lift: 5,
    hour: 41.3,
    pose: {
      eye: behind(96, 0.92, 0.08, 0.17),
      look: beside(96, -0.1, 0.262),
      fov: 38,
      narrow: { eye: behind(96, 0.95, 0.04, 0.17), look: beside(96, 0, -0.045), fov: 66 },
    },
    fNumber: 20,
    sea: [3300, 4250, 0.6, 0],
    near: 0.1,
  },
  {
    name: "Base Camp",
    e: -7200,
    n: 1740,
    hour: 42.58,
    pose: {
      eye: behind(112, 6.4, -0.4, 1.2),
      look: beside(112, -1.7, 2.1),
      fov: 44,
      narrow: { eye: behind(112, 8.2, 0, 1.3), look: beside(112, 0, 1.15), fov: 62 },
    },
    fNumber: 6,
    sea: [3300, 4250, 0.6, 0],
    near: 0.1,
  },
  {
    name: "Khumbu Icefall",
    snowy: 0.8,
    e: -5280,
    n: 1000,
    hour: 57.1,
    pose: {
      eye: behind(104, 7, 0.4, 1.6),
      look: beside(104, -1.6, 2.4),
      fov: 48,
      narrow: { eye: behind(104, 8.4, 0.4, 1.7), look: beside(104, 0, 0.9), fov: 54 },
    },
    fNumber: 8,
    sea: [3300, 4250, 0.6, 0],
    near: 0.1,
  },
  {
    name: "The Southeast Ridge",
    snowy: 0.3,
    e: 8,
    n: -292,
    hour: 65.9,
    pose: {
      eye: behind(338, 5.6, 6.6, 0.1),
      look: beside(338, 0.6, 1.0, 5),
      fov: 50,
      narrow: { eye: behind(338, 6.4, 6.4, 0.1), look: beside(338, 0.6, -1.2, 5), fov: 62 },
    },
    fNumber: 16,
    sea: [5200, 6300, 0.62, 0.012],
    near: 0.1,
  },
  {
    name: "The South Col",
    e: 500,
    n: -1600,
    hour: [76.35, 77.2],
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
    hour: [77.24, 77.46],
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
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const turn = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** Where the page opens: beside the summit itself, metres east, above the sea, north; and the hour. */
export const START = { e: -1500, y: 8150, n: -9400, hour: 7.1, fov: 36 };
const TOP = { e: 0, y: 8849, n: 0 };

/** 0..1 along the flight to place k (k = 0: the opening), or 1 once we are there. */
export const flightAt = (k: number, g: number) =>
  k === 0 ? Math.min(1, Math.max(0, (g - 0.07) / 0.8)) : Math.min(1, Math.max(0, (g - k) / FLIGHT));

/** The hour at progress g. It runs on during the flights, through evening, night and dawn. */
export function hourAt(g: number) {
  const k = placeAt(g);
  const span = (i: number) => {
    const h = PLACES[i].hour;
    return typeof h === "number" ? [h, h] : h;
  };
  // (In the first half of a flight we still count from the place we left.)
  const to = k === 0 && g < 1 ? 0 : flightAt(k + 1, g) > 0 && k < 10 ? k + 1 : k;
  const f = flightAt(to, g);
  if (f < 1) return mix(to === 0 ? START.hour : span(to - 1)[1], span(to)[0], smoother(f));
  const u = Math.min(1, Math.max(0, (g - to - FLIGHT) / (1 - FLIGHT)));
  return mix(...(span(to) as [number, number]), u);
}

type Rest = {
  eye: THREE.Vector3;
  yaw: number;
  pitch: number;
  dist: number;
  fov: number;
  look: THREE.Vector3;
};
export type Shot = {
  place: number;
  focus: number;
  fNumber: number;
  target: THREE.Vector3;
  /** 0 when we stand still, 1 in the middle of a flight. */
  flying: number;
  /** Metres above the sea. */
  altitude: number;
  /** Which flight this is and how far along it (0..1), and the way it goes; null when we stand. */
  leg: { to: number; f: number; heading: THREE.Vector3 } | null;
};

/** The whole journey, over this ground. */
export class Journey {
  private legs: { wide: Leg[]; tall: Leg[] };
  readonly base: number[];
  constructor(private ground: (e: number, n: number) => number) {
    this.base = PLACES.map((p) => ground(p.e, p.n) + (p.lift ?? 0));
    const make = (narrow: boolean) =>
      PLACES.map((_, k) => {
        const b = this.world(k, this.rest(k, narrow, 0).eye);
        const a: V3 =
          k === 0
            ? [START.e, START.y, START.n]
            : this.world(k - 1, this.rest(k - 1, narrow, 1).eye);
        // (Over the icefall and up to the ridge the walls stand close: well up, over the middle of the valley.)
        return makeLeg(a, b, ground, k === 7 ? 1.7 : k === 8 ? 1.5 : 1);
      });
    this.legs = { wide: make(false), tall: make(true) };
  }
  private world(k: number, eye: THREE.Vector3): V3 {
    return [PLACES[k].e + eye.x, this.base[k] + eye.y, PLACES[k].n - eye.z];
  }
  /** How the lens stands at a place; `drift` 0..1 is a slow move in while the words are read. */
  private rest(k: number, narrow: boolean, drift: number): Rest {
    const p = PLACES[k];
    const n = narrow ? p.pose.narrow : undefined;
    const eye = V(n?.eye ?? p.pose.eye);
    const look = V(n?.look ?? p.pose.look);
    const d = look.clone().sub(eye);
    const dist = d.length();
    d.normalize();
    eye.addScaledVector(d, Math.min(dist, 30) * 0.05 * drift);
    if (p.travel) {
      const along = V(toward([0, 0, 0], p.travel.bearing, 0, p.travel.metres * drift));
      eye.add(along);
      look.add(along);
    }
    return {
      eye,
      look,
      dist,
      yaw: Math.atan2(-d.x, -d.z),
      pitch: Math.asin(d.y),
      fov: n?.fov ?? p.pose.fov,
    };
  }
  /** Metres flown on with the geese while the page stands still. */
  private wander = 0;
  /** Time goes on where the lens has company (03), even when nobody scrolls. */
  tick(dt: number, g: number) {
    if (g < 3.05 || g > 4.38) this.wander = 0;
    else if (g > 3.3 && g < 4) this.wander += dt * 15 * Math.exp(-this.wander / 420);
  }
  /** Where what the lens goes along with is, from where it would be at the start of the words. */
  along(k: number, g: number, out = new THREE.Vector3()) {
    const t = PLACES[k].travel;
    if (!t) return out.set(0, 0, 0);
    const u = (g - k - FLIGHT) / (1 - FLIGHT);
    return out.set(...toward([0, 0, 0], t.bearing, 0, t.metres * u + this.wander));
  }

  /** The flight to place k at s, in the scene of place `here`. */
  point(k: number, s: number, here: number, narrow: boolean, out = new THREE.Vector3()) {
    const p = this.legs[narrow ? "tall" : "wide"][k].at(s);
    return out.set(p.e - PLACES[here].e, p.y - this.base[here], PLACES[here].n - p.n);
  }
  high(k: number, s: number, narrow: boolean) {
    const p = this.legs[narrow ? "tall" : "wide"][k].at(s);
    return p.y - this.ground(p.e, p.n);
  }

  /** Put the lens where it belongs at progress g, in metres from the ground at its place. */
  place(camera: THREE.PerspectiveCamera, g: number): Shot {
    const c = Math.min(TOTAL, Math.max(0, g));
    const k = placeAt(c);
    const narrow = camera.aspect < 0.8;
    const to = k < 10 && flightAt(k + 1, c) > 0 && c >= 1 ? k + 1 : k;
    const f = flightAt(to, c);
    let near = PLACES[k].near;
    let shot: Shot;
    let fov: number;
    if (f >= 1) {
      const stand = to === 0 ? 0.87 : to + FLIGHT;
      const r = this.rest(k, narrow, Math.min(1, Math.max(0, (c - stand) / (to + 1 - stand))));
      camera.position.copy(r.eye);
      if (PLACES[k].travel) {
        const more = V(toward([0, 0, 0], PLACES[k].travel.bearing, 0, this.wander));
        camera.position.add(more);
        r.look.add(more);
      }
      camera.rotation.set(r.pitch, r.yaw, 0, "YXZ");
      fov = r.fov;
      shot = {
        place: k,
        focus: PLACES[k].focus ?? r.dist,
        fNumber: PLACES[k].fNumber,
        target: r.look,
        flying: 0,
        leg: null,
        altitude: this.base[k] + r.eye.y,
      };
    } else {
      // (The pace already falls off near the ground; a little more ease at both ends.)
      const s = mix(f, f * f * (3 - 2 * f), 0.6);
      const b = this.rest(to, narrow, 0);
      this.point(to, s, k, narrow, camera.position);
      const altitude = camera.position.y + this.base[k];
      const t = smoother(f);
      // (What we flew on with the geese is made up on the way.)
      const w = to === 4 ? 1 - t : to === 3 ? t : 0;
      if (w > 0 && this.wander > 0)
        camera.position.add(V(toward([0, 0, 0], PLACES[3].travel!.bearing, 0, this.wander * w)));
      let yaw: number;
      let pitch: number;
      if (to === 0) {
        // The opening keeps the summit in view as it falls away behind the ranges.
        const dx = TOP.e - (camera.position.x + PLACES[k].e);
        const dn = TOP.n - (PLACES[k].n - camera.position.z);
        const d = Math.hypot(dx, dn);
        const w = smoother((f - 0.35) / 0.65);
        yaw = turn(Math.atan2(-dx, dn), b.yaw, w);
        pitch = mix(Math.atan2(TOP.y - altitude, d) - 0.05, b.pitch, w);
        fov = mix(START.fov, b.fov, t);
      } else if (to === 8) {
        // Up the valley to the ridge with the summit ahead all the way.
        const a = this.rest(7, narrow, 1);
        const dx = TOP.e - (camera.position.x + PLACES[k].e);
        const dn = TOP.n - (PLACES[k].n - camera.position.z);
        const up = Math.atan2(TOP.y - altitude, Math.max(200, Math.hypot(dx, dn)));
        const w1 = smoother(f / 0.4);
        const w2 = smoother((f - 0.55) / 0.45);
        yaw = turn(turn(a.yaw, Math.atan2(-dx, dn), w1), b.yaw, w2);
        pitch = mix(mix(a.pitch, up - 0.12, w1), b.pitch, w2);
        fov = mix(a.fov, b.fov, t);
      } else {
        const a = this.rest(to - 1, narrow, 1);
        yaw = turn(a.yaw, b.yaw, t);
        // Up in the air we look a little down, at what passes under us.
        pitch = mix(a.pitch, b.pitch, t) - 0.26 * Math.sin(Math.PI * f) ** 2;
        fov = mix(a.fov, b.fov, t) + 6 * Math.sin(Math.PI * f) ** 2;
      }
      camera.rotation.set(pitch, yaw, 0, "YXZ");
      const high = Math.max(1, this.high(to, s, narrow));
      near = Math.min(2.5, Math.max(0.1, high * 0.03));
      const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      const from = to === 0 ? 1000 : (PLACES[to - 1].focus ?? this.rest(to - 1, narrow, 1).dist);
      const goal = PLACES[to].focus ?? b.dist;
      const far = Math.max(8, high * 3);
      const e = Math.min(1, Math.min(f, 1 - f) / 0.16);
      const base = f < 0.5 ? from : goal;
      shot = {
        place: k,
        focus: Math.exp(mix(Math.log(base), Math.log(Math.max(base, far)), e)),
        fNumber: mix(PLACES[f < 0.5 ? Math.max(0, to - 1) : to].fNumber, 22, e),
        target: camera.position.clone().addScaledVector(dir, 40),
        flying: Math.sin(Math.PI * f) ** 2,
        leg: {
          to,
          f,
          heading: this.point(to, Math.min(1, s + 0.004), k, narrow)
            .sub(this.point(to, Math.max(0, s - 0.004), k, narrow))
            .normalize(),
        },
        altitude,
      };
    }
    if (Math.abs(camera.fov - fov) > 1e-3 || camera.near !== near) {
      camera.fov = fov;
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    return shot;
  }
}
