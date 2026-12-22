/**
 * The erg: a sea of transverse dunes between chains of megadunes, all drawn in code (V60, V72).
 *
 * The central Sahara's dry-season wind, the Harmattan, blows from the north-east, so the crests run
 * north-west to south-east, with the long gentle side facing the wind and the steep slip face on the
 * south-west. A slip face stands near sand's angle of repose (about 34°).
 *
 * `duneHeight` is plain sums of sines and a saw-tooth profile, written twice (here and in GLSL) so the
 * mesh, the camera and the per-pixel normals all agree. Wind ripples are only shading.
 */
import * as THREE from "three";

/** Unit vector the wind blows towards (from the north-east to the south-west): +x east, +z south. */
export const WIND: [number, number] = [-Math.SQRT1_2, Math.SQRT1_2];
/** Spacing and height of the dunes on the valley floor, metres. */
const LAMBDA = 96;
const HEIGHT = 15;
/** Half-width of the valley the walk goes along, before the megadunes rise (metres). */
const DRAA_IN = 125;
/** Fraction of each dune that is the gentle windward side (the rest is the slip face). */
const C = 0.7;

/**
 * The oasis (chapter 07): a hollow in the basin floor where the ground water stands, with an uneven,
 * wind-shaped outline. Its water lies OASIS.level high, so the shore is wherever the sand meets it.
 */
export const OASIS = { x: -165, z: 34, r: 6.8, depth: 1.9, level: -0.98 };
function oasisDip(x: number, z: number) {
  const dx = x - OASIS.x;
  const dz = z - OASIS.z;
  const a = Math.atan2(dz, dx);
  const R =
    OASIS.r *
    (1 +
      0.16 * Math.sin(3 * a + 1.0) +
      0.09 * Math.sin(5 * a + 2.3) +
      0.05 * Math.sin(8 * a + 0.4));
  const t = Math.min(1, Math.max(0, (Math.hypot(dx, dz) - R * 0.45) / (R * 1.05)));
  return OASIS.depth * (1 - t * t * (3 - 2 * t));
}

/**
 * The ruined ksar's bed (V70). The scan's open bottom edge lies on a plane that falls about 21 degrees
 * towards its face (measured from the model: slopes below, within 0.28 m). Around the ruin the sand
 * rises to that plane, never falls, so the edge meets the sand all round: a rise of drifted sand
 * against the ruin, level with the dunes at its front and about 2 m up at its back.
 */
export const KSAR = { x: -190, z: 27, slopeX: -0.3851, slopeZ: -0.1548, r0: 5.2, r1: 12 };
/** Height of the edge plane over the ruin's centre: the natural sand there plus the drop to its front. */
export const KSAR_Y = naturalHeight(KSAR.x, KSAR.z) + 1.08;
function ksarBed(x: number, z: number, h: number) {
  const d = Math.hypot(x - KSAR.x, z - KSAR.z);
  if (d >= KSAR.r1) return h;
  const t = Math.min(1, Math.max(0, (d - KSAR.r0) / (KSAR.r1 - KSAR.r0)));
  const w = 1 - t * t * (3 - 2 * t);
  const bed = KSAR_Y + 0.2 + KSAR.slopeX * (x - KSAR.x) + KSAR.slopeZ * (z - KSAR.z);
  return h + (Math.max(h, bed) - h) * w;
}

/** Height of the sand (metres) at a point. Shared with the GLSL below: keep them identical. */
export function duneHeight(x: number, z: number) {
  return ksarBed(x, z, naturalHeight(x, z));
}

/**
 * The megadunes (draa, V72). A real erg is dunes on dunes: chains 80 to 130 m high here (the Grand Erg
 * Oriental's largest star dunes pass 200 m), hundreds of metres apart, with valleys between them where
 * the dunes stay small. The walk goes along one such valley, open to the sunrise and the sunset; a
 * chain winds along each side of it, its crest sharp, its peaks and saddles uneven, with side arms.
 */
export function draaHeight(x: number, z: number) {
  const dz = z - 20 - 22 * Math.sin(x * 0.0046 + 0.6);
  const side = dz < 0 ? -1 : 1;
  const d = Math.abs(dz);
  if (d < DRAA_IN) return 0;
  const crest = 455 + 30 * Math.sin(x * 0.0083 + side * 1.7) + 9 * Math.sin(x * 0.027 + side * 0.9);
  const peak = 0.8 + 0.2 * Math.sin(x * 0.0112 + side * 2.3) + 0.07 * Math.sin(x * 0.031 + side);
  const H = 122 * peak;
  if (d < crest) return H * Math.pow((d - DRAA_IN) / (crest - DRAA_IN), 1.32);
  return Math.max(0.3 * H, H - (d - crest) * 0.58);
}

/** The dunes as the wind made them, before the ruin's bed. */
function naturalHeight(x: number, z: number) {
  const u = x * WIND[0] + z * WIND[1]; // along the wind
  const v = -x * WIND[1] + z * WIND[0]; // along the crests
  // Crests wander: three slow waves along them.
  // (Slow enough that the slip faces stay near sand's angle of repose, not cliffs.)
  const warp =
    0.55 * Math.sin(v * 0.006 + 1.3) +
    0.3 * Math.sin(v * 0.013 + u * 0.004 + 0.4) +
    0.18 * Math.sin(v * 0.027 - u * 0.006 + 2.1);
  const s = fract(u / LAMBDA + warp);
  // Crest height varies along the crest, so dunes rise, dip and merge.
  const amp = HEIGHT * (0.62 + 0.38 * Math.sin(v * 0.027 + u * 0.004 + 0.7));
  const big = amp * profile(s);
  // Smaller dunes on the backs of the big ones, crossing them at an angle.
  const u2 = x * 0.42 + z * 0.91;
  const v2 = -x * 0.91 + z * 0.42;
  const s2 = fract(u2 / 23 + 0.4 * Math.sin(v2 * 0.07 + 0.3));
  const small = 1.3 * (0.6 + 0.4 * Math.sin(v2 * 0.05 + 1.9)) * profile(s2);
  // The whole field swells and sinks gently.
  const swell = 5 * Math.sin(x * 0.0061 + 0.8) * Math.sin(z * 0.0047 + 2.2);
  // On the megadunes' flanks the small dunes shrink (the slope is already near repose).
  const draa = draaHeight(x, z);
  const flank = 1 - 0.86 * Math.min(1, draa / 45);
  return draa + (big + small) * flank + swell - oasisDip(x, z);
}

function fract(a: number) {
  return a - Math.floor(a);
}
/** One dune across the wind: a rounded windward back, then the straight slip face. 0..1 → 0..1. */
function profile(s: number) {
  if (s < C) {
    const r = s / C;
    const k = Math.sin(r * Math.PI * 0.5);
    return k * k;
  }
  const q = (s - C) / (1 - C);
  // A slightly rounded brink, then straight down.
  return 1 - q * (0.82 + 0.18 * q);
}

export const GLSL_HEIGHT = /* glsl */ `
const vec2 WIND = vec2(${WIND[0].toFixed(8)}, ${WIND[1].toFixed(8)});
float duneProfile(float s){
  if (s < ${C.toFixed(4)}) { float k = sin(s / ${C.toFixed(4)} * 1.5707963); return k * k; }
  float q = (s - ${C.toFixed(4)}) / ${(1 - C).toFixed(4)};
  return 1.0 - q * (0.82 + 0.18 * q);
}
float draaHeight(vec2 p){
  float dz = p.y - 20.0 - 22.0 * sin(p.x * 0.0046 + 0.6);
  float side = dz < 0.0 ? -1.0 : 1.0;
  float d = abs(dz);
  if (d < ${DRAA_IN.toFixed(1)}) return 0.0;
  float crest = 455.0 + 30.0 * sin(p.x * 0.0083 + side * 1.7) + 9.0 * sin(p.x * 0.027 + side * 0.9);
  float peak = 0.8 + 0.2 * sin(p.x * 0.0112 + side * 2.3) + 0.07 * sin(p.x * 0.031 + side);
  float H = 122.0 * peak;
  if (d < crest) return H * pow((d - ${DRAA_IN.toFixed(1)}) / (crest - ${DRAA_IN.toFixed(1)}), 1.32);
  return max(0.3 * H, H - (d - crest) * 0.58);
}
float naturalHeight(vec2 p){
  float u = p.x * WIND.x + p.y * WIND.y;
  float v = -p.x * WIND.y + p.y * WIND.x;
  float warp = 0.55 * sin(v * 0.006 + 1.3) + 0.3 * sin(v * 0.013 + u * 0.004 + 0.4)
             + 0.18 * sin(v * 0.027 - u * 0.006 + 2.1);
  float s = fract(u / ${LAMBDA.toFixed(1)} + warp);
  float amp = ${HEIGHT.toFixed(1)} * (0.62 + 0.38 * sin(v * 0.027 + u * 0.004 + 0.7));
  float big = amp * duneProfile(s);
  float u2 = p.x * 0.42 + p.y * 0.91;
  float v2 = -p.x * 0.91 + p.y * 0.42;
  float s2 = fract(u2 / 23.0 + 0.4 * sin(v2 * 0.07 + 0.3));
  float small = 1.3 * (0.6 + 0.4 * sin(v2 * 0.05 + 1.9)) * duneProfile(s2);
  float swell = 5.0 * sin(p.x * 0.0061 + 0.8) * sin(p.y * 0.0047 + 2.2);
  vec2 od = p - vec2(${OASIS.x.toFixed(2)}, ${OASIS.z.toFixed(2)});
  float oa = atan(od.y, od.x);
  float oR = ${OASIS.r.toFixed(3)} * (1.0 + 0.16 * sin(3.0 * oa + 1.0) + 0.09 * sin(5.0 * oa + 2.3) + 0.05 * sin(8.0 * oa + 0.4));
  float ot = clamp((length(od) - oR * 0.45) / (oR * 1.05), 0.0, 1.0);
  float dip = ${OASIS.depth.toFixed(3)} * (1.0 - ot * ot * (3.0 - 2.0 * ot));
  float draa = draaHeight(p);
  float flank = 1.0 - 0.86 * min(1.0, draa / 45.0);
  return draa + (big + small) * flank + swell - dip;
}
float duneHeight(vec2 p){
  float h = naturalHeight(p);
  float w = 1.0 - smoothstep(${KSAR.r0.toFixed(2)}, ${KSAR.r1.toFixed(2)}, length(p - vec2(${KSAR.x.toFixed(2)}, ${KSAR.z.toFixed(2)})));
  float bed = ${(KSAR_Y + 0.2).toFixed(4)} + ${KSAR.slopeX.toFixed(4)} * (p.x - ${KSAR.x.toFixed(2)}) + ${KSAR.slopeZ.toFixed(4)} * (p.y - ${KSAR.z.toFixed(2)});
  return h + (max(h, bed) - h) * w;
}`;

export type Dunes = {
  meshes: THREE.Mesh[];
  /** Sand height at a point (same as duneHeight). */
  height: (x: number, z: number) => number;
};

type Rect = { x0: number; x1: number; z0: number; z1: number };

function gridMesh(
  nx: number,
  nz: number,
  at: (i: number, j: number) => [number, number],
  y: (x: number, z: number) => number,
) {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const [x, z] = at(i, j);
      const k = (j * (nx + 1) + i) * 3;
      pos[k] = x;
      pos[k + 1] = y(x, z);
      pos[k + 2] = z;
      if (i < nx && j < nz) {
        const p = j * (nx + 1) + i;
        idx.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Two meshes: a fine one over the walk (`walk`, under a metre between points, so a 30 cm fox stands
 * on the same sand the shader draws) and a coarse one out to the horizon, stretched by a cubic. The
 * coarse one sinks a little under the fine one so they never fight. Normals are per pixel.
 */
export function buildDunes(
  scene: THREE.Scene,
  {
    center,
    radius,
    walk,
    lite,
  }: { center: THREE.Vector2; radius: number; walk: Rect; lite: boolean },
): Dunes {
  const step = lite ? 1.1 : 0.7;
  const nx = Math.ceil((walk.x1 - walk.x0) / step);
  const nz = Math.ceil((walk.z1 - walk.z0) / step);
  const fine = gridMesh(
    nx,
    nz,
    (i, j) => [walk.x0 + ((walk.x1 - walk.x0) * i) / nx, walk.z0 + ((walk.z1 - walk.z0) * j) / nz],
    duneHeight,
  );
  const segs = lite ? 200 : 300;
  const a = 0.24;
  const stretch = (t: number) => radius * (a * t + (1 - a) * t * t * t);
  // Inside the walk (and a margin round it) the far mesh sits 0.4 m down.
  const sink = (x: number, z: number) => {
    const dx = Math.max(walk.x0 - x, 0, x - walk.x1);
    const dz = Math.max(walk.z0 - z, 0, z - walk.z1);
    return 0.4 * (1 - THREE.MathUtils.smoothstep(Math.hypot(dx, dz), 0, 12));
  };
  const far = gridMesh(
    segs,
    segs,
    (i, j) => [center.x + stretch((i / segs) * 2 - 1), center.y + stretch((j / segs) * 2 - 1)],
    (x, z) => duneHeight(x, z) - sink(x, z),
  );

  const mat = new THREE.MeshStandardMaterial({
    // Saharan erg sand: iron-stained quartz, orange in low light.
    color: new THREE.Color("#d59a61"),
    roughness: 0.92,
    metalness: 0,
  });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldP;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vWorldP;
${GLSL_HEIGHT}
vec3 duneNormal(vec2 p, float e){
  float hx = duneHeight(p + vec2(e, 0.0)) - duneHeight(p - vec2(e, 0.0));
  float hz = duneHeight(p + vec2(0.0, e)) - duneHeight(p - vec2(0.0, e));
  return normalize(vec3(-hx, 2.0 * e, -hz));
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  // Crests are paler (fresh sand), hollows a touch redder and darker.
  float hh = duneHeight(vWorldP.xz);
  diffuseColor.rgb *= mix(vec3(0.86, 0.78, 0.74), vec3(1.05, 1.03, 1.0), smoothstep(-2.0, 14.0, hh));
  // Wet, darker sand just above the oasis water.
  float nearOasis = 1.0 - smoothstep(12.0, 16.0, length(vWorldP.xz - vec2(${OASIS.x.toFixed(2)}, ${OASIS.z.toFixed(2)})));
  diffuseColor.rgb *= 1.0 - 0.45 * nearOasis * (1.0 - smoothstep(${OASIS.level.toFixed(3)}, ${(OASIS.level + 0.35).toFixed(3)}, hh));
}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  float dist = length(vWorldP - cameraPosition);
  vec3 nW = duneNormal(vWorldP.xz, 0.25 + dist * 0.004);
  // Wind ripples: about 10 cm apart, crests across the wind; gone on the steep slip faces and far away.
  vec2 w = WIND;
  float ph = dot(vWorldP.xz, w) / 0.11 + 2.0 * sin(dot(vWorldP.xz, vec2(-w.y, w.x)) * 0.9);
  float slope = 1.0 - nW.y;
  float fade = (1.0 - smoothstep(4.0, 26.0, dist)) * (1.0 - smoothstep(0.08, 0.2, slope));
  vec3 rip = vec3(w.x, 0.0, w.y) * cos(ph) * 0.22 * fade;
  nW = normalize(nW + rip);
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
}`,
      );
  };
  const meshes = [fine, far].map((geo) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
    return mesh;
  });
  return { meshes, height: duneHeight };
}
