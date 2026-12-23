/**
 * Our galaxy (V31, V43): after "One of these galaxies is ours", one galaxy at the heart of the cosmic
 * web brightens, and scrolling flies straight at it, the same line the camera pulled back along. It
 * grows from a smudge into a spiral seen at a slant (70° from face-on, like the classic photos of
 * Andromeda), and we glide down into its disc at the Sun's place, 26,000 of its 50,000 light-years
 * out (NASA). Stars stream past at every scale; every star drawn is a point in space, so all of
 * them move as the camera does (no painted sky). Each shell of stars shows only while the camera's
 * moves are large enough against its size to carry it past; the ones that would sit still fade.
 * Through the Sun-to-Earth part (solar.ts) this camera keeps following the solar camera, so the
 * stars keep streaming there too.
 *
 * Built from points in code: an exponential disc with two major and two minor logarithmic arms,
 * a warm bulge and bar, dark dust lanes on the arms' inner edges and pink star-forming knots.
 * Everything is placed relative to the Sun, at the world origin, so the last, tiny distances of
 * the approach stay precise.
 */
import * as THREE from "three";
import type { BangTier } from "./bang";

/** Galaxy radius in world units (the web's galaxies are 1–4.6 across). 3 units = 50,000 light-years. */
const R = 3;
/** The Sun's distance from the centre: 26,000 of 50,000 light-years (NASA). */
const SUN_R = R * (26 / 50);
/** Where the camera starts this leg (bang.ts ends at z = 120, looking down -z at the web). */
const START = 120;
/** Seen 70° from face-on: the view line meets the disc at 20°. */
const TILT = THREE.MathUtils.degToRad(70);

/**
 * The flight, as camera distance from the Sun against this leg's progress g: a pause to find it
 * among the others, the approach until it fills the view, the glide down into the disc, and the
 * settle among the nearby stars. Knots in log distance, joined by a monotone cubic, so the speed
 * never jumps and the camera never backs up.
 */
const FLIGHT: [number, number][] = [
  [0, START],
  [0.2, 96],
  [0.55, 4.2],
  [0.86, 0.05],
  [1, 0.004],
];
/** How fast (log distance per unit of g) the flight still moves at its end: solar.ts carries on at
 * the same pace, so the stars never stop streaming at the hand-over. */
export const FLIGHT_END_SLOPE = -16;
const LN = FLIGHT.map(([g, d]) => [g, Math.log(d)] as const);
const SLOPES = (() => {
  const n = LN.length;
  const dk = LN.slice(1).map(([g, v], i) => (v - LN[i][1]) / (g - LN[i][0]));
  const m = LN.map((_, i) => (i === 0 ? dk[0] : i === n - 1 ? dk[n - 2] : (dk[i - 1] + dk[i]) / 2));
  // Fritsch–Carlson: keep each segment monotone.
  for (let i = 0; i < n - 1; i++) {
    const a = m[i] / dk[i];
    const b = m[i + 1] / dk[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * dk[i];
      m[i + 1] = t * b * dk[i];
    }
  }
  // Hand over still moving: the next part (solar.ts) starts at the same pace.
  m[n - 1] = FLIGHT_END_SLOPE;
  return m;
})();
/** Camera distance from the Sun at progress g (0..1). */
export function flightDistance(g: number) {
  const x = Math.min(1, Math.max(0, g));
  let i = 0;
  while (i < LN.length - 2 && x > LN[i + 1][0]) i++;
  const [g0, v0] = LN[i];
  const [g1, v1] = LN[i + 1];
  const h = g1 - g0;
  const t = (x - g0) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const v =
    (2 * t3 - 3 * t2 + 1) * v0 +
    (t3 - 2 * t2 + t) * h * SLOPES[i] +
    (-2 * t3 + 3 * t2) * v1 +
    (t3 - t2) * h * SLOPES[i + 1];
  return Math.exp(v);
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The disc's frame, in world directions (the camera looks down -z; its line runs through the Sun). */
function frame() {
  const n = new THREE.Vector3(0, -Math.sin(TILT), Math.cos(TILT)); // disc normal, towards the viewer
  const x = new THREE.Vector3(1, 0, 0);
  const fwd = new THREE.Vector3().crossVectors(x, n).normalize(); // in the disc, forward and 20° down
  // From the Sun, the centre lies along the disc, 40° to the left of straight ahead.
  const beta = THREE.MathUtils.degToRad(40);
  const toCentre = fwd
    .clone()
    .multiplyScalar(Math.cos(beta))
    .addScaledVector(x, -Math.sin(beta))
    .normalize();
  const side = new THREE.Vector3().crossVectors(n, toCentre).normalize();
  const centre = toCentre.clone().multiplyScalar(SUN_R); // the Sun is at the origin
  return { n, toCentre, side, centre };
}

type Pop = { pos: number[]; col: number[]; size: number[] };

/**
 * The shells of near stars (world units; 3 = 50,000 light-years). Through the solar part one
 * astronomical unit maps to SOLAR_K world units, so the last shell lies about 70 to 160 AU out,
 * beyond Neptune (30 AU).
 */
export const SOLAR_K = 1e-6;
const NEAR_SCALES = [0.3, 0.06, 0.012, 0.0024, 4.8e-4, 1.6e-4];
const NEAR_LAST = NEAR_SCALES[NEAR_SCALES.length - 1];
const HOLE = 70 * SOLAR_K;

function buildStars(tier: BangTier) {
  const rand = rng(4242);
  const gauss = () => {
    let u = 0;
    for (let i = 0; i < 6; i++) u += rand();
    return (u - 3) / 1.2247;
  };
  const F = frame();
  const lite = tier !== "high";
  const stars: Pop = { pos: [], col: [], size: [] };
  const dust: Pop = { pos: [], col: [], size: [] };
  const near: Pop & { scale: number[] } = { pos: [], col: [], size: [], scale: [] };
  // A galactic point (radius, angle from the Sun's direction, height) → world, relative to the Sun.
  const put = (p: Pop, r: number, th: number, z: number) => {
    const ox = -Math.cos(th) * r; // angle 0 points from the centre towards the Sun
    const oy = Math.sin(th) * r;
    p.pos.push(
      F.centre.x + F.toCentre.x * ox + F.side.x * oy + F.n.x * z,
      F.centre.y + F.toCentre.y * ox + F.side.y * oy + F.n.y * z,
      F.centre.z + F.toCentre.z * ox + F.side.z * oy + F.n.z * z,
    );
  };
  const PITCH = Math.tan(THREE.MathUtils.degToRad(17));
  // The arms begin at the ends of the central bar, not at the very centre.
  const ARM_START = 0.2 * R;
  const ARMS = [
    { off: 0.3, w: 1, spread: 0.24 },
    { off: 0.3 + Math.PI, w: 1, spread: 0.24 },
    { off: 0.3 + Math.PI / 2, w: 0.55, spread: 0.34 },
    { off: 0.3 + (3 * Math.PI) / 2, w: 0.55, spread: 0.34 },
  ];
  const armAngle = (a: (typeof ARMS)[number], r: number) =>
    a.off + Math.log(Math.max(r, ARM_START) / ARM_START) / PITCH;

  // Along each arm: star clouds (where young stars crowd) and gaps, so no arm is an even ribbon.
  const clumps = ARMS.map(() => Array.from({ length: 16 }, () => R * (0.15 + 0.85 * rand())));
  const gap = (a: (typeof ARMS)[number], r: number) =>
    0.5 + 0.5 * Math.sin(r * 5.3 + a.off * 2.1) * Math.sin(r * 2.2 - a.off);

  // The disc: old yellow-white stars everywhere, young blue-white ones crowding the arms.
  const nDisc = lite ? 60000 : 160000;
  for (let i = 0; i < nDisc; i++) {
    // An exponential disc: surface density falls as exp(-r / h), so r follows a gamma(2) law.
    let r = -0.32 * R * Math.log((1 - rand() * 0.999) * (1 - rand() * 0.999));
    if (r > R * 1.05 || r < 0.08 * R) r = 0.08 * R + rand() * R * 0.95;
    const ai = rand() < 0.68 ? Math.floor(rand() * 2) : 2 + Math.floor(rand() * 2);
    const a = ARMS[ai];
    // Fewer arm stars where the arm thins out (the rest join the disc between the arms).
    const inArm = r > ARM_START * 0.9 && rand() < 0.6 * (0.35 + 0.65 * gap(a, r));
    let th: number;
    let young = false;
    if (inArm) {
      const pick = rand();
      if (pick < 0.22) {
        // A star cloud: a knot of young stars on the arm.
        r = clumps[ai][Math.floor(rand() * 16)] + gauss() * 0.025 * R;
        th = armAngle(a, r) + gauss() * 0.06;
        young = rand() < 0.8;
      } else if (pick < 0.36) {
        // A spur: a feather of stars peeling off the arm's outer edge at a shallower angle.
        const t = rand();
        th = armAngle(a, r) + t * 0.45 + gauss() * 0.04;
        r += t * 0.16 * R;
        young = rand() < 0.5;
      } else {
        // Arms are ragged, not drawn with a compass: the spread breathes along each arm.
        th =
          armAngle(a, r) +
          gauss() * a.spread * (0.6 + 0.8 * Math.abs(Math.sin(r * 4.1 + a.off * 3)));
        young = rand() < 0.55 * a.w;
      }
    } else th = rand() * Math.PI * 2;
    put(stars, r, th, gauss() * 0.012 * R * (young ? 0.6 : 1.2));
    const k = Math.pow(rand(), 3);
    if (young) stars.col.push(0.42 + 0.2 * k, 0.6 + 0.15 * k, 1);
    else stars.col.push(1, 0.8 + 0.08 * k, 0.6 + 0.15 * k);
    stars.size.push((young ? 1.3 : 0.9) * (0.5 + 1.6 * k));
  }
  // The bulge and its bar: warm, old, dense.
  const nBulge = lite ? 15000 : 40000;
  const bar = 0.3; // along the two major arms' starting points
  for (let i = 0; i < nBulge; i++) {
    const barStar = rand() < 0.55;
    const a = barStar ? gauss() * 0.11 * R : gauss() * 0.06 * R;
    const b = barStar ? gauss() * 0.035 * R : gauss() * 0.06 * R;
    const r = Math.hypot(a, b);
    const th = Math.atan2(b, a) + bar;
    put(stars, r, th, gauss() * (barStar ? 0.03 : 0.05) * R);
    const k = rand();
    stars.col.push(0.55, 0.42 + 0.06 * k, 0.28 + 0.07 * k);
    stars.size.push(0.6 + 0.7 * k);
  }
  // Star-forming knots: pink, along the arms.
  const nKnots = lite ? 260 : 650;
  for (let i = 0; i < nKnots; i++) {
    const r = R * (0.25 + 0.7 * rand());
    const a = ARMS[Math.floor(rand() * 4)];
    put(stars, r, armAngle(a, r) + gauss() * 0.08, gauss() * 0.006 * R);
    stars.col.push(1, 0.42, 0.62);
    stars.size.push(2 + 1.8 * rand());
  }
  // Dust lanes: dark grains on the inner edges of the arms.
  const nDust = lite ? 12000 : 30000;
  for (let i = 0; i < nDust; i++) {
    const r = R * (0.12 + 0.8 * Math.pow(rand(), 0.8));
    const a = ARMS[rand() < 0.75 ? Math.floor(rand() * 2) : 2 + Math.floor(rand() * 2)];
    put(dust, r, armAngle(a, r) - 0.11 + gauss() * 0.05, gauss() * 0.005 * R);
    dust.col.push(0, 0, 0);
    dust.size.push(2.5 + 3 * rand());
  }
  // Stars near the Sun, in shells of ever smaller size (5,000 light-years down to the last one,
  // which surrounds the planets during the solar part), so something streams past at every moment
  // of the descent. Each shell shows once the camera is inside it, and fades once the camera's
  // moves have become too small against it to carry its stars visibly past (they would sit still).
  // None comes closer to the Sun than HOLE: no star sits among the planets.
  for (const L of NEAR_SCALES) {
    const flat = L === NEAR_SCALES[0] ? 0.3 : 1;
    const n = Math.round((lite ? 900 : 1800) * (L === NEAR_LAST ? 2 : 1));
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(gauss(), gauss(), gauss()).normalize();
      // Uniform in the ball, outside the hole.
      const h3 = (HOLE / L) ** 3;
      const u = dir.multiplyScalar(L * Math.cbrt(h3 + (1 - h3) * rand()));
      const z = u.z * flat;
      near.pos.push(
        F.toCentre.x * u.x + F.side.x * u.y + F.n.x * z,
        F.toCentre.y * u.x + F.side.y * u.y + F.n.y * z,
        F.toCentre.z * u.x + F.side.z * u.y + F.n.z * z,
      );
      const t = rand();
      // Pinpoints: most faint, a few bright (as in the real sky, where faint stars far outnumber
      // bright ones).
      const mag = 0.18 + 0.82 * Math.pow(rand(), 3);
      const c = t < 0.15 ? [0.7, 0.8, 1] : t < 0.75 ? [1, 0.93, 0.82] : [1, 0.75, 0.55];
      near.col.push(c[0] * mag, c[1] * mag, c[2] * mag);
      near.size.push(0.6 + 0.9 * mag);
      near.scale.push(L);
    }
  }
  return { stars, dust, near };
}

function pointsMaterial(dark: boolean, scaled = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uPx: { value: 500 }, uGain: { value: 1 }, uCam: { value: 1e3 } },
    vertexShader: /* glsl */ `
      uniform float uPx, uGain, uCam;
      attribute vec3 color;
      attribute float aSize;
      ${scaled ? "attribute float aScale;" : ""}
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1e-7, -mv.z);
        // Stars are points of light: their size on screen barely changes; their light does.
        float s = aSize * 0.0045 * uPx / dist;
        float keep = clamp(s, 0.0, 1.0);
        gl_PointSize = clamp(s, 1.0, ${dark ? "40.0" : scaled ? "1.8" : "3.2"} * aSize);
        vCol = color;
        vA = keep * keep * uGain;
        ${
          scaled
            ? `vA *= 1.0 - smoothstep(0.7 * aScale, 2.0 * aScale, uCam); // only from inside its own shell
        // ...and only while the camera's moves still carry its stars visibly past (the last shell stays).
        if (aScale > ${NEAR_LAST * 1.01}) vA *= smoothstep(0.003 * aScale, 0.015 * aScale, uCam);`
            : ""
        }
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      varying float vA;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float a = exp(-dot(d, d) * 14.0);
        ${dark ? "gl_FragColor = vec4(0.0, 0.0, 0.0, a * 0.2 * vA);" : "gl_FragColor = vec4(vCol * a * vA, 1.0);"}
      }
    `,
  });
}

export function buildGalaxy(scene: THREE.Scene, camera: THREE.PerspectiveCamera, tier: BangTier) {
  const { stars, dust, near } = buildStars(tier);
  const mk = (p: Pop, dark: boolean, scale?: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(p.col, 3));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(p.size, 1));
    if (scale) g.setAttribute("aScale", new THREE.Float32BufferAttribute(scale, 1));
    const m = pointsMaterial(dark, !!scale);
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = dark ? 2 : 1;
    return pts;
  };
  const starPts = mk(stars, false);
  const dustPts = mk(dust, true);
  const nearPts = mk(near, false, near.scale);
  const all = [starPts, dustPts, nearPts];
  scene.add(...all);
  const mats = all.map((o) => o.material as THREE.ShaderMaterial);
  const [starMat, dustMat, nearMat] = mats;
  let dist = START;
  let spot = 0;

  return {
    /**
     * c: the Big Bang's progress (0..1), g: this leg's progress (0..1). Called after the Big Bang's
     * update, so from g > 0 it takes over the camera, on the same straight line. dim: the Sun's
     * glare in the next part (solar.ts) dims these stars. follow: the solar camera, once that part
     * has begun; this camera then copies its moves (scaled by SOLAR_K), so the stars keep moving.
     */
    update(
      c: number,
      g: number,
      viewport: { w: number; h: number },
      dim = 1,
      follow: THREE.Camera | null = null,
    ) {
      const px = viewport.h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      if (follow) {
        camera.position.copy(follow.position).multiplyScalar(SOLAR_K);
        camera.quaternion.copy(follow.quaternion);
        dist = camera.position.length();
      } else dist = g > 0 ? flightDistance(g) : START;
      // It appears with the other galaxies, and brightens once the words say it is ours.
      const appear = smooth(0.78, 0.9, c);
      spot = smooth(0, 0.12, g);
      const find = smooth(0.92, 1, c) + 1.6 * spot * (1 - smooth(0.32, 0.5, g));
      // Exposure adapts as we enter: seen edge-on from inside, the disc is far brighter per patch
      // of sky than the whole galaxy seen from outside.
      const lnd = Math.log(dist);
      const expo = 0.14 + 0.86 * smooth(Math.log(0.08), Math.log(3), lnd);
      // Deep inside, the disc's stars are so far off against our moves that they would hang still:
      // they fade, and the near shells carry the sky.
      const still = smooth(0.005, 0.02, dist);
      // Inside the disc its band is close all around us: calmer, so it never outshines the words.
      const inside = smooth(0.7, 0.85, g);
      // While it is still small among the others, ours shines out so the eye finds it.
      const beacon = 1 + 7 * spot * smooth(25, 70, dist);
      starMat.uniforms.uGain.value =
        appear * (1 + 1.4 * find) * beacon * expo * still * (1 - 0.45 * inside) * dim;
      dustMat.uniforms.uGain.value = appear * smooth(Math.log(0.15), Math.log(1.5), lnd) * still;
      nearMat.uniforms.uGain.value = 2.2 * dim;
      for (const m of mats) {
        m.uniforms.uPx.value = px;
        m.uniforms.uCam.value = dist;
      }
      starPts.visible = dustPts.visible = appear > 0 && still > 0;
      nearPts.visible = dist < 0.7;

      if (g > 0 || follow) {
        if (!follow) {
          camera.position.set(0, 0, dist);
          camera.lookAt(0, 0, -1e3);
        }
        // No star lies within HOLE of the Sun, so the near plane never needs to be smaller.
        const nearPlane = Math.min(0.1, Math.max(HOLE * 0.05, dist * 0.02));
        if (Math.abs(camera.near - nearPlane) > nearPlane * 0.05) {
          camera.near = nearPlane;
          camera.updateProjectionMatrix();
        }
        camera.updateMatrixWorld();
      } else if (camera.near !== 0.1) {
        camera.near = 0.1;
        camera.updateProjectionMatrix();
      }
    },
    /** How much of the cosmic web to keep: it thins as we fly through it towards our galaxy. */
    webFade() {
      // …and steps back a little first, so ours stands out among them.
      return smooth(18, 85, dist) * (1 - 0.65 * spot);
    },
    dispose() {
      for (const o of all) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
        scene.remove(o);
      }
    },
  };
}
