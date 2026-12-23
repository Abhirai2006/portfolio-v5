/**
 * The reef's own shape (V83): a reef flat just under the waves, a slope cut by spurs and grooves (ridges
 * of coral rock with sand running down between them, as on real outer reefs), and a floor of pale coral
 * sand with rocky mounds ("bommies", as Australians call them) standing on it. +x is right, and the dive
 * goes towards -z.
 *
 * `seabed` gives the height anywhere, so the lens, the corals and the animals all stand on the same ground.
 */
import * as THREE from "three";

export type Mound = { x: number; z: number; r: number; h: number };
/** The mounds the chapters use (04 the brain coral, 06 the anemone, 08 the crab), and others about. */
export const MOUNDS: Mound[] = [
  { x: -2.6, z: -31.5, r: 2.4, h: 2.0 },
  { x: -3.4, z: -52.5, r: 2.8, h: 2.6 },
  { x: 5.2, z: -66.5, r: 1.8, h: 0.8 },
  { x: 10.5, z: -50, r: 4.2, h: 4.0 },
  { x: -13, z: -61, r: 5, h: 4.4 },
  { x: 9, z: -80, r: 3.4, h: 3.0 },
  { x: -8.5, z: -84, r: 4.4, h: 3.4 },
  { x: 1.5, z: -91, r: 3.0, h: 2.2 },
  { x: 18, z: -70, r: 6, h: 5 },
  { x: -20, z: -78, r: 5.5, h: 5.5 },
];
/**
 * Places made level for the close shots, on their own height: rock ledges (02, 04, 06, 08) and sand (05,
 * 09). The close ones are drawn again in fine detail (`fine`, metres between points).
 */
export type Pad = { x: number; z: number; r: number; y?: number; rock: number; fine?: number };
export const PADS = {
  ledge: { x: 0.95, z: -21.2, r: 0.8, y: -6.55, rock: 0.55, fine: 0.018 },
  brain: { x: -1.62, z: -30.4, r: 0.5, rock: 1, fine: 0.014 },
  burrow: { x: 3.6, z: -43.6, r: 1.6, rock: 0, fine: 0.01 },
  anemone: { x: -2.5, z: -51.3, r: 0.55, rock: 1, fine: 0.014 },
  crab: { x: 3.4, z: -122.5, r: 0.9, rock: 0.12, fine: 0.012 },
  sand: { x: 1.6, z: -73, r: 4.2, rock: 0 },
  deep: { x: 3, z: -226, r: 1.6, rock: 0, fine: 0.014 },
} satisfies Record<string, Pad>;
const padList: Pad[] = Object.values(PADS);

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let u = x - i;
  let v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return a + (b - a) * v;
}
export const fbm = (x: number, y: number, n = 4) => {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < n; i++) {
    s += a * noise(x, y);
    x = x * 2.03 + 5.3;
    y = y * 2.03 + 1.7;
    a *= 0.5;
  }
  return s;
};
const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Depth of the plain slope, `s` metres out from the start. */
function slope(s: number) {
  return -(
    2.3 +
    1.1 * ss(-4, 10, s) +
    13.4 * ss(9, 47, s) * (0.86 + 0.14 * ss(30, 47, s)) +
    1.3 * ss(47, 110, s) +
    // The reef's outer edge: down to a terrace, and from the terrace into the dark.
    22 * ss(100, 118, s) +
    140 * ss(174, 214, s)
  );
}
/** How much a place belongs to a ridge (1) rather than a groove of sand (0), on the slope. */
function spur(x: number, s: number) {
  const bend = (fbm(s * 0.06 + 3, x * 0.02) - 0.5) * 7;
  const w = 0.5 + 0.5 * Math.cos(((x + bend) / 11.5) * Math.PI * 2 + 0.7);
  return ss(0.16, 0.5, w);
}
/** 0 sand … 1 living rock. */
export function rockAt(x: number, z: number) {
  const s = -z;
  let r = spur(x, s) * (1 - ss(40, 50, s)) + (1 - ss(3, 11, s)) * (0.55 + 0.45 * spur(x, s));
  r = Math.min(1, r) * (0.72 + 0.5 * fbm(x * 0.35, z * 0.35, 3));
  r = Math.max(
    r,
    0.95 * ss(101, 104, s) * (1 - ss(114, 119, s) * (0.7 + 0.5 * fbm(x * 0.2, z * 0.2, 2))),
  );
  r = Math.max(r, 0.9 * ss(173, 178, s) * (1 - ss(208, 214, s)));
  for (const m of MOUNDS) {
    const d = Math.hypot(x - m.x, z - m.z) / m.r;
    if (d < 1.5) r = Math.max(r, 1 - ss(0.75, 1.15, d + (fbm(x * 1.1, z * 1.1, 2) - 0.5) * 0.5));
  }
  for (const c of padList) {
    const w = 1 - ss(0.75, 1.5, Math.hypot(x - c.x, z - c.z) / c.r);
    if (w > 0) r += (c.rock * (0.75 + 0.5 * fbm(x * 2.2, z * 2.2, 3)) - r) * w;
  }
  return Math.min(1, Math.max(0, r));
}
function raw(x: number, z: number) {
  const s = -z;
  let h = slope(s);
  const k = ss(6, 16, s) * (1 - ss(40, 52, s));
  h += (spur(x, s) - 0.55) * 2.3 * k;
  // Sand lies in low waves; rock is lumpy at every size.
  const rock = rockAt(x, z);
  const sand =
    0.16 * (fbm(x * 0.12, z * 0.12, 3) - 0.5) * 2 +
    0.02 * Math.sin(x * 1.1 + z * 4.2 + 3 * fbm(x * 0.3, z * 0.3, 2));
  const lumps = (fbm(x * 0.55, z * 0.55) - 0.45) * 1.1 + (fbm(x * 2.1 + 9, z * 2.1) - 0.45) * 0.34;
  h += sand * (1 - rock) + lumps * rock;
  for (const m of MOUNDS) {
    const d = Math.hypot(x - m.x, z - m.z) / m.r;
    if (d < 1.3) {
      const w = d + (fbm(x * 0.8 + m.x, z * 0.8, 3) - 0.5) * 0.35;
      h += m.h * (1 - ss(0.25, 1.05, w));
    }
  }
  return h;
}

const padY = new Map<Pad, number>();
function levelOf(c: Pad) {
  let y = padY.get(c);
  if (y === undefined) {
    y = c.y ?? 0;
    if (c.y === undefined) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        y += raw(c.x + Math.cos(a) * c.r * 0.6, c.z + Math.sin(a) * c.r * 0.6) / 12;
      }
    }
    padY.set(c, y);
  }
  return y;
}
/** How steep the ground is (rise over run). */
export function steepAt(x: number, z: number, e = 0.3) {
  return (
    Math.hypot(seabed(x + e, z) - seabed(x - e, z), seabed(x, z + e) - seabed(x, z - e)) / (2 * e)
  );
}
/** Height of the sea floor anywhere. */
export function seabed(x: number, z: number) {
  let h = raw(x, z);
  for (const c of padList) {
    const d = Math.hypot(x - c.x, z - c.z) / c.r;
    if (d > 2) continue;
    const w = 1 - ss(0.7, 2, d);
    const small =
      c.rock > 0.5
        ? (fbm(x * 3.1, z * 3.1, 3) - 0.45) * 0.09
        : (fbm(x * 0.7, z * 0.7, 2) - 0.4) * 0.05;
    h += (levelOf(c) + small - h) * w;
  }
  return h;
}
/** The burrow's mouth (05): a hole a few centimetres wide with a rim of dug-out sand. */
export const HOLE = { x: PADS.burrow.x - 0.02, z: PADS.burrow.z - 0.03, r: 0.034, deep: 0.13 };
/** The sea floor as the fine patches draw it: the same, with grit, pits and small ripples. */
export function fineBed(x: number, z: number) {
  const rock = rockAt(x, z);
  let h = seabed(x, z);
  h += rock * ((fbm(x * 9, z * 9, 4) - 0.45) * 0.055 + (noise(x * 47, z * 47) - 0.5) * 0.006);
  h +=
    (1 - rock) *
    (Math.sin(x * 17 + z * 46 + 5 * fbm(x * 2.4, z * 2.4, 2)) * 0.0035 +
      (fbm(x * 21, z * 21, 2) - 0.4) * 0.007);
  const d = Math.hypot(x - HOLE.x, z - HOLE.z) * (1 + 0.2 * (noise(x * 40, z * 40) - 0.5));
  if (d < 0.2) {
    h += 0.016 * Math.exp(-Math.pow((d - HOLE.r * 1.9) / 0.028, 2));
    h -= HOLE.deep * (1 - ss(HOLE.r * 0.55, HOLE.r * 1.25, d));
  }
  return h;
}

/** The part of the sea floor the dive goes over, drawn finely; the rest only has to fade into the blue. */
/** Half-width of a fine patch. */
const FINE = 1.25;
const NEAR = { x0: -24, x1: 26, z0: -100, z1: 14 };

export function buildGround(
  scene: THREE.Scene,
  tex: { rock: THREE.Texture; rockN: THREE.Texture; sand: THREE.Texture; sandN: THREE.Texture },
  lite: boolean,
) {
  for (const t of Object.values(tex)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = lite ? 2 : 6;
  }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      tRock: { value: tex.rock },
      tRockN: { value: tex.rockN },
      tSand: { value: tex.sand },
      tSandN: { value: tex.sandN },
    });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vG; varying vec3 vGn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = position; vGn = normal;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D tRock, tRockN, tSand, tSandN; varying vec3 vG; varying vec3 vGn; float gRock; vec3 gW; float gNear;
vec3 gTri(sampler2D t, float s){ return texture2D(t, vG.zy * s).rgb * gW.x + texture2D(t, vG.xz * s).rgb * gW.y + texture2D(t, vG.xy * s).rgb * gW.z; }
vec3 gNor(sampler2D t, float s, float k){ vec3 a = texture2D(t, vG.zy * s).xyz * 2.0 - 1.0, b = texture2D(t, vG.xz * s).xyz * 2.0 - 1.0, c = texture2D(t, vG.xy * s).xyz * 2.0 - 1.0;
  return (vec3(0.0, a.y, a.x) * gW.x + vec3(b.x, 0.0, b.y) * gW.y + vec3(c.x, c.y, 0.0) * gW.z) * k; }`,
      )
      .replace(
        "#include <color_fragment>",
        `{
  gW = pow(abs(normalize(vGn)), vec3(4.0)); gW /= gW.x + gW.y + gW.z;
  vec3 r = gTri(tRock, 0.62), r2 = gTri(tRock, 0.17), s = gTri(tSand, 0.55), s2 = gTri(tSand, 0.11);
  // Close to the lens the same pictures are laid again, finer, so grit stays grit.
  gNear = smoothstep(3.2, 0.7, length(cameraPosition - vG));
  if (gNear > 0.0) { r *= mix(vec3(1.0), gTri(tRock, 3.7) * 2.1, gNear * 0.75); s *= mix(vec3(1.0), gTri(tSand, 4.3) * 1.9, gNear * 0.8); }
  // (Sand does not lie on a steep face: whatever is steep is rock.)
  float steep = smoothstep(0.86, 0.68, normalize(vGn).y);
  gRock = smoothstep(0.35, 0.65, max(vColor.r, steep) + (r.g - 0.45) * 0.55);
  // Coral sand is broken white skeleton, a little warm; the rock wears turf of olive and brown, and the
  // pink crust (coralline algae) that cements a reef together.
  vec3 sand = vec3(0.52, 0.475, 0.39) * (0.55 + 0.9 * dot(s, vec3(0.33))) * (0.72 + 0.55 * dot(s2, vec3(0.33)));
  float l = dot(r, vec3(0.3, 0.55, 0.15)) * (0.5 + dot(r2, vec3(0.34)));
  float a = vColor.g, b = vColor.b;
  vec3 turf = mix(vec3(0.30, 0.235, 0.125), vec3(0.185, 0.215, 0.105), smoothstep(0.3, 0.7, a));
  vec3 crust = mix(turf, vec3(0.46, 0.23, 0.29), smoothstep(0.5, 0.72, b + (r2.r - 0.5) * 0.5));
  crust = mix(crust, vec3(0.50, 0.44, 0.33), smoothstep(0.62, 0.85, r2.g + a * 0.35) * 0.55);
  diffuseColor.rgb = mix(sand, crust * (0.35 + 1.5 * l), gRock);
}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `{ vec3 n = normalize(vGn); vec3 d = mix(gNor(tSandN, 0.55, 0.45), gNor(tRockN, 0.62, 1.1), gRock);
  if (gNear > 0.0) d += mix(gNor(tSandN, 4.3, 0.7), gNor(tRockN, 3.7, 0.9), gRock) * gNear;
  normal = normalize((viewMatrix * vec4(normalize(n + d), 0.0)).xyz); }`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = 0.95;");
  };
  const fine = padList.filter((c) => c.fine);
  /** The coarse ground ducks under the fine patches. */
  const duck = (x: number, z: number) => {
    let d = 0;
    for (const c of fine)
      d = Math.max(d, 0.22 * (1 - ss(FINE - 0.45, FINE - 0.2, Math.hypot(x - c.x, z - c.z))));
    return d;
  };
  const patch = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    step: number,
    hole?: typeof NEAR,
    round?: Pad,
  ) => {
    const nx = Math.round((x1 - x0) / step);
    const nz = Math.round((z1 - z0) / step);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
    const col = new Float32Array((nx + 1) * (nz + 1) * 3);
    const idx: number[] = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * step;
        const z = z0 + j * step;
        const k = j * (nx + 1) + i;
        const out = round ? Math.hypot(x - round.x, z - round.z) : 0;
        pos.set(
          [
            x,
            round
              ? fineBed(x, z) - 0.3 * ss(FINE - 0.12, FINE, out)
              : seabed(x, z) -
                (hole ? 0.25 + (x > -14 && x < 22 && z < -101 && z > -237 ? 2.2 : 0) : duck(x, z)),
            z,
          ],
          k * 3,
        );
        col.set([rockAt(x, z), fbm(x * 0.5, z * 0.5, 2), fbm(x * 1.3 + 20, z * 1.3, 3)], k * 3);
        if (i < nx && j < nz) {
          const cx = x + step / 2;
          const cz = z + step / 2;
          if (
            hole &&
            cx > hole.x0 + step &&
            cx < hole.x1 - step &&
            cz > hole.z0 + step &&
            cz < hole.z1 - step
          )
            continue;
          if (round && Math.hypot(cx - round.x, cz - round.z) > FINE) continue;
          idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.castShadow = !hole && !lite;
    m.userData.keep = true;
    scene.add(m);
    return m;
  };
  patch(NEAR.x0, NEAR.x1, NEAR.z0, NEAR.z1, lite ? 0.36 : 0.2);
  patch(-150, 150, -300, 90, 2.5, NEAR);
  // The outer wall with its terrace, and the floor of the deep.
  patch(-16, 24, -152, -99.6, lite ? 0.55 : 0.32);
  patch(-12, 18, -238, -214, lite ? 0.5 : 0.3);
  for (const c of fine)
    patch(c.x - FINE, c.x + FINE, c.z - FINE, c.z + FINE, c.fine! * (lite ? 1.6 : 1), undefined, c);
}
