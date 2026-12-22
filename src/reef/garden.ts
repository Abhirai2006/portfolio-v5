/**
 * The corals (V83). Real ones, scanned: museum specimens (Smithsonian, CC0) wearing living colour again,
 * colonies recorded on the Great Barrier Reef itself (One Tree Island, John Turnbull; table corals,
 * Renata Ferrari) and living colonies with their own colours (TheRLab), all CC BY.
 *
 * Most living corals are brown, olive and tan, from the algae in their tissue; the blues, purples and
 * pinks are the exceptions, and mostly at the growing tips. The colours here keep to that.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng } from "@/forest/physics";
import { thinned } from "@/forest/economy";
import { fbm, MOUNDS, rockAt, seabed, steepAt } from "./ground";
import { AT, WAY } from "./journey";

export const CORALS = [
  "seriatopora",
  "pocillopora",
  "valenciennesi",
  "formosa",
  "porites",
  "table8",
  "table12",
  "fingers",
  "boulders",
  "gardineroseris",
  "porites-live",
] as const;
export type CoralName = (typeof CORALS)[number];

/**
 * A skeleton's own light and dark, in living colour; paler towards the tips, where a coral grows. The
 * colour comes with each copy (`aTint`) or, for a single one, is written into the shader by its maker.
 * Light models carry the scan's colours on their points (`aCol`).
 */
export function alive(
  src: THREE.MeshStandardMaterial,
  o: {
    tip: number;
    top: number;
    keep?: number;
    soft?: number;
    /** How strongly the polyps' cups show close to. */
    skin?: number;
    tinted?: boolean;
    onPoints?: "linear" | "srgb";
  },
) {
  const mat = src.clone();
  mat.roughness = 0.8;
  mat.metalness = 0;
  mat.vertexColors = false;
  if (o.onPoints) mat.map = mat.normalMap = null;
  mat.defines = { ...mat.defines };
  if (o.tinted) mat.defines.TINTED = 1;
  if (o.onPoints) mat.defines.ON_POINTS = 1;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vUp; varying vec3 vSkin;
#ifdef TINTED
attribute vec3 aTint; varying vec3 vTint;
#endif
#ifdef ON_POINTS
attribute vec3 aCol; varying vec3 vCol;
#endif`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vUp = position.y;
#ifdef USE_INSTANCING
vSkin = position * length(instanceMatrix[1].xyz);
#else
vSkin = position;
#endif
#ifdef TINTED
vTint = aTint;
#endif
#ifdef ON_POINTS
vCol = ${o.onPoints === "srgb" ? "pow(aCol, vec3(2.2))" : "aCol"};
#endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vUp; varying vec3 vSkin; vec3 aliveTint; float vCup;
float sHash(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
/** The cups of a coral's polyps: a scatter of small rings, about 6 mm apart. */
float cups(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 1.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z); float h = sHash(i + g + 90.0); vec3 o = g + 0.5 + 0.7 * (vec3(h, fract(h * 17.3), fract(h * 41.7)) - 0.5) - f; d = min(d, dot(o, o)); }
  d = sqrt(d); return smoothstep(0.62, 0.34, d) - 0.75 * smoothstep(0.24, 0.1, d); }
#ifdef TINTED
varying vec3 vTint;
#endif
#ifdef ON_POINTS
varying vec3 vCol;
#endif`,
      )
      .replace(
        "#include <color_fragment>",
        `{
#ifdef ON_POINTS
  diffuseColor.rgb = vCol;
#endif
  float l = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
#ifdef TINTED
  aliveTint = vTint;
#else
  aliveTint = vec3(0.5);
#endif
  float skinNear = smoothstep(3.0, 0.8, length(vViewPosition)); vCup = 0.0;
  if (skinNear > 0.0) vCup = cups(vSkin * 165.0) * skinNear;
  l *= 1.0 + ${(o.skin ?? 0.32).toFixed(2)} * vCup;
  float tip = smoothstep(${(o.top * 0.45).toFixed(3)}, ${o.top.toFixed(3)}, vUp);
  vec3 c = aliveTint * (0.4 + 1.5 * l); c = mix(c, c * 0.55 + (vec3(0.62, 0.56, 0.47) + aliveTint * 0.4) * (0.2 + 0.7 * l), tip * ${o.tip.toFixed(2)});
  diffuseColor.rgb = mix(c, diffuseColor.rgb * mix(vec3(1.0), aliveTint, 0.6), ${(o.keep ?? 0).toFixed(2)}); }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
if (length(vViewPosition) < 3.0) { vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); float h = vCup * ${(0.0011 * ((o.skin ?? 0.32) / 0.32)).toFixed(5)};
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  normal = normalize(abs(det) * normal + sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`,
      )
      // Thin living tissue over white skeleton: light creeps round the edge.
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
{ float e = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0); reflectedLight.indirectDiffuse *= 1.0 + e * ${(o.soft ?? 0.9).toFixed(2)}; }`,
      );
  };
  mat.customProgramCacheKey = () => `alive|${JSON.stringify(o)}`;
  return mat;
}

type Kind = {
  name: CoralName;
  /** Size range against the scan's own (metres in the file). */
  size: [number, number];
  /** How common, on the reef top, the slope and the mounds. */
  top: number;
  slope: number;
  mound: number;
  colours: number[];
  tip: number;
  keep?: number;
  sink: number;
  flat?: boolean;
};
const TAN = [0x8a6f45, 0x9a7f55, 0x7d6a3c, 0x6f5a3a, 0x8f7a4e];
const KINDS: Kind[] = [
  {
    name: "formosa",
    size: [0.9, 2.1],
    top: 5,
    slope: 4,
    mound: 3,
    colours: [...TAN, 0x7d7080, 0x6c7484, 0x9c8a52],
    tip: 0.75,
    sink: 0.03,
  },
  {
    name: "valenciennesi",
    size: [1.0, 2.0],
    top: 3,
    slope: 3,
    mound: 2,
    colours: [0x9a7a4a, 0x86744a, 0x5f6d80, 0x7d8a4a],
    tip: 0.8,
    sink: 0.05,
  },
  {
    name: "seriatopora",
    size: [0.9, 1.7],
    top: 3,
    slope: 3,
    mound: 4,
    colours: [0xc08a90, 0xa9824f, 0xb98f5a, 0xb47a86],
    tip: 0.55,
    sink: 0.05,
  },
  {
    name: "pocillopora",
    size: [1.0, 2.1],
    top: 4,
    slope: 3,
    mound: 4,
    colours: [0x9a6a62, 0x8a7046, 0xa0707a, 0x7f7a48],
    tip: 0.4,
    sink: 0.03,
  },
  {
    name: "table8",
    size: [0.6, 1.5],
    top: 3,
    slope: 4,
    mound: 2,
    colours: [0x86744a, 0x6f7a52, 0x8a6f52, 0x5f7480],
    tip: 0.5,
    sink: 0.05,
    flat: true,
  },
  {
    name: "table12",
    size: [0.6, 1.25],
    top: 1.4,
    slope: 2,
    mound: 1.4,
    colours: [0x8a7a4a, 0x7a7a50, 0x7a6a7c],
    tip: 0.55,
    sink: 0.12,
  },
  {
    name: "porites",
    size: [0.35, 1.1],
    top: 2,
    slope: 2,
    mound: 2,
    colours: [0x9a8a4a, 0x7d7f4c, 0x86704c],
    tip: 0.1,
    sink: 0.12,
  },
  {
    name: "fingers",
    size: [0.9, 1.9],
    top: 0.9,
    slope: 0.8,
    mound: 0.9,
    colours: [0xffffff],
    tip: 0,
    keep: 1,
    sink: 0.03,
  },
  {
    name: "boulders",
    size: [0.8, 2.2],
    top: 2.4,
    slope: 2.4,
    mound: 2.4,
    colours: [0xffffff],
    tip: 0,
    keep: 1,
    sink: 0.05,
  },
  {
    name: "gardineroseris",
    size: [0.7, 1.7],
    top: 1.6,
    slope: 2.4,
    mound: 2.0,
    colours: [0xffffff],
    tip: 0,
    keep: 1,
    sink: 0.22,
  },
  {
    name: "porites-live",
    size: [0.7, 1.8],
    top: 1.6,
    slope: 2.4,
    mound: 1.8,
    colours: [0xffffff],
    tip: 0,
    keep: 1,
    sink: 0.17,
  },
];

/** Every mesh of a file with its own place baked in (compressed files keep a scale on the node). */
export function parts(g: GLTF) {
  const out: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    // (Packed numbers cannot hold metres: unpack before moving.)
    for (const k of ["position", "normal"]) {
      const a = geo.attributes[k] as THREE.BufferAttribute;
      const f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
      geo.setAttribute(k, new THREE.BufferAttribute(f, 3));
    }
    geo.applyMatrix4(m.matrixWorld);
    out.push({ geo, mat: m.material as THREE.MeshStandardMaterial });
  });
  return out;
}

export type Garden = ReturnType<typeof buildGarden>;

export function buildGarden(
  scene: THREE.Scene,
  files: Record<CoralName, GLTF>,
  farFile: GLTF,
  lite: boolean,
) {
  /**
   * Three models of each coral: the scan, one of about 1,500 triangles and one of about 340, kept to
   * within a few per cent of its shape. Which one a coral wears depends on how large it is in the frame.
   */
  const light = new Map<string, THREE.BufferGeometry>();
  farFile.scene.children.forEach((c) => {
    const holder = new THREE.Group();
    holder.add(c.clone());
    const [p] = parts({ scene: holder } as unknown as GLTF);
    p.geo.setAttribute("aCol", p.geo.attributes.color);
    p.geo.deleteAttribute("color");
    light.set(c.name, p.geo);
  });
  const plain = new THREE.MeshStandardMaterial();
  type Level = { geo: THREE.BufferGeometry; mat: THREE.Material };
  const lib = new Map(
    KINDS.map((k) => {
      const ps = parts(files[k.name]);
      const box = new THREE.Box3();
      for (const p of ps) {
        p.geo.computeBoundingBox();
        box.union(p.geo.boundingBox!);
      }
      const o = { tip: k.tip, top: box.max.y, keep: k.keep, tinted: true };
      const near: Level[] = ps.map((p) => {
        const raw = p.geo.attributes.color;
        if (raw) {
          p.geo.setAttribute("aCol", raw);
          p.geo.deleteAttribute("color");
        }
        return {
          geo: lite ? thinned(p.geo, 0.45, 0.04) : p.geo,
          mat: alive(p.mat, { ...o, onPoints: raw ? "srgb" : undefined }),
        };
      });
      const mat = alive(plain, { ...o, onPoints: "linear" });
      const levels: Level[][] = [
        near,
        [{ geo: light.get(`${k.name}_1`)!, mat }],
        [{ geo: light.get(`${k.name}_2`)!, mat }],
      ];
      return [
        k.name,
        { kind: k, levels, radius: box.getSize(new THREE.Vector3()).length() / 2 },
      ] as const;
    }),
  );
  type Coral = { m: THREE.Matrix4; c: THREE.Color; at: THREE.Vector3; r: number };
  const all = new Map<CoralName, Coral[]>(KINDS.map((k) => [k.name, []]));
  const add = (name: CoralName, m: THREE.Matrix4, c: THREE.Color) => {
    const size = new THREE.Vector3().setFromMatrixScale(m).y;
    const r = lib.get(name)!.radius * size;
    all.get(name)!.push({
      m,
      c,
      at: new THREE.Vector3().setFromMatrixPosition(m).add(new THREE.Vector3(0, r * 0.5, 0)),
      r,
    });
  };

  // ── Where they grow ─────────────────────────────────────────────────────────────────────────────
  const rand = rng(4711);
  const stops = [AT.ledge, AT.brain, AT.burrow, AT.anemone, AT.crab];
  const taken: { x: number; z: number; r: number }[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const n = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const N = lite ? 2600 : 5200;
  for (let i = 0, tries = 0; i < N && tries < N * 12; tries++) {
    // Thick round the way of the dive, thinner off to the sides.
    const seg = WAY[Math.floor(rand() * WAY.length)];
    const t = rand();
    const spread = Math.pow(rand(), 1.9) * 21 * (rand() < 0.5 ? -1 : 1);
    const x = seg[0].x + (seg[1].x - seg[0].x) * t + spread;
    const z = seg[0].z + (seg[1].z - seg[0].z) * t + (rand() - 0.62) * 26;
    if (z > 10 || z < -98 || x < -23 || x > 25) continue;
    const rock = Math.max(rockAt(x, z), Math.min(0.75, steepAt(x, z) * 1.1));
    if (rand() > (rock - 0.4) * 2.8) continue;
    const mound = MOUNDS.some((m) => Math.hypot(x - m.x, z - m.z) < m.r * 1.2);
    // Corals of a kind grow in stands: noise picks which kinds a place has.
    let best = KINDS[0];
    let high = -1;
    for (const [j, k] of KINDS.entries()) {
      const w =
        (mound ? k.mound : z > -9 ? k.top : k.slope) *
        Math.pow(fbm(x * 0.16 + j * 17.3, z * 0.16 - j * 9.1, 2) * 1.7, 4) *
        rand();
      if (w > high) {
        high = w;
        best = k;
      }
    }
    const k = best;
    const size = k.size[0] + (k.size[1] - k.size[0]) * Math.pow(rand(), 1.6);
    const wide =
      (k.name.startsWith("table") ? 0.62 : k.name === "porites" || k.keep ? 0.42 : 0.17) * size;
    // The lens needs room where it stops, and nothing tall in its way.
    if (stops.some((p) => Math.hypot(p.x - x, p.z - z) < 1.05 + wide)) continue;
    if (WAY.some(([, b]) => Math.hypot(b.x - x, b.z - z) < 0.55 + wide)) continue;
    if (taken.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r + wide) * 0.6)) continue;
    const y = seabed(x, z);
    const e = 0.25;
    n.set(
      seabed(x - e, z) - seabed(x + e, z),
      2 * e,
      seabed(x, z - e) - seabed(x, z + e),
    ).normalize();
    q.setFromUnitVectors(up, n.lerp(up, k.flat ? 0.75 : 0.4).normalize());
    q.multiply(q2.setFromAxisAngle(up, rand() * 6.283));
    const c = new THREE.Color(k.colours[Math.floor(rand() * k.colours.length)]);
    if (!k.keep) c.offsetHSL((rand() - 0.5) * 0.03, 0.04 + rand() * 0.1, (rand() - 0.5) * 0.08);
    add(
      k.name,
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y - k.sink * size, z),
        q,
        new THREE.Vector3(size, size * (0.85 + rand() * 0.3), size),
      ),
      c,
    );
    taken.push({ x, z, r: wide });
    i++;
  }

  // ── Drawing them ────────────────────────────────────────────────────────────────────────────────
  type Drawn = { meshes: THREE.InstancedMesh[]; tint: THREE.InstancedBufferAttribute; n: number };
  let drawn: Map<CoralName, Drawn[]> | null = null;
  const finish = () => {
    drawn = new Map();
    for (const [name, list] of all) {
      if (!list.length) continue;
      const levels = lib.get(name)!.levels.map((level, l) => {
        const cap = l === 0 ? Math.min(list.length, 90) : list.length;
        const tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        tint.setUsage(THREE.DynamicDrawUsage);
        let shared: THREE.InstancedBufferAttribute | null = null;
        const meshes = level.map((p) => {
          const g = new THREE.BufferGeometry();
          for (const [k, a] of Object.entries(p.geo.attributes)) g.setAttribute(k, a);
          g.setIndex(p.geo.index);
          g.setAttribute("aTint", tint);
          const mesh = new THREE.InstancedMesh(g, p.mat, cap);
          if (shared) mesh.instanceMatrix = shared;
          else shared = mesh.instanceMatrix;
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.frustumCulled = false;
          mesh.receiveShadow = true;
          mesh.castShadow = l < 2;
          scene.add(mesh);
          return mesh;
        });
        return { meshes, tint, n: 0 };
      });
      drawn.set(name, levels);
    }
  };
  const seen = new THREE.Frustum();
  const view = new THREE.Matrix4();
  const last = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  const near = lite ? 3.2 : 6;
  const mid = lite ? 13 : 26;
  return {
    lib,
    light,
    add,
    finish,
    count: () => [...all.values()].reduce((a, l) => a + l.length, 0),
    /** Pick a model for every coral in view (only when the lens has moved). */
    update(camera: THREE.PerspectiveCamera) {
      if (!drawn) return;
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (last.equals(view)) return;
      last.copy(view);
      seen.setFromProjectionMatrix(view);
      const eye = camera.position;
      // A longer lens brings things closer.
      const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 0.42;
      for (const [name, levels] of drawn) {
        for (const l of levels) l.n = 0;
        for (const o of all.get(name)!) {
          ball.center.copy(o.at);
          ball.radius = o.r + 1.2;
          if (!seen.intersectsSphere(ball)) continue;
          const far = ((eye.distanceTo(o.at) - o.r) * zoom) / Math.max(0.12, o.r);
          let l = far < near ? 0 : far < mid ? 1 : 2;
          if (l === 0 && levels[0].n >= levels[0].meshes[0].instanceMatrix.count) l = 1;
          const d = levels[l];
          d.meshes[0].setMatrixAt(d.n, o.m);
          d.tint.setXYZ(d.n, o.c.r, o.c.g, o.c.b);
          d.n++;
        }
        for (const l of levels) {
          for (const m of l.meshes) {
            m.count = l.n;
            m.visible = l.n > 0;
          }
          l.meshes[0].instanceMatrix.needsUpdate = true;
          l.tint.needsUpdate = true;
        }
      }
    },
  };
}
