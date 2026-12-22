/**
 * The ground right under a scene (V85): a round plot drawn finely in the middle, that follows the real
 * ground at its rim, where the satellite's mountains take over (range.ts). Each scene gives its shape.
 */
import * as THREE from "three";
import { SKIN_GLSL, skinUniforms } from "./range";
import { fbm, noise } from "@/reef/ground";

export { fbm, noise };
export type Soil = { y: number; snow: number; plants: number; tone: number };
export type Shape = (x: number, z: number, r: number) => Soil;
export const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Plot = {
  group: THREE.Group;
  at: (x: number, z: number) => number;
  soil: Shape;
  R: number;
};

/** The ground's material for geometry made by hand: `aSoil` says (snow, plants, how light the rock is). */
export function soilMaterial(colour: THREE.Color) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const tint = { value: colour };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, skinUniforms, { uTint: tint });
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aSoil; varying vec3 vSoil; varying vec3 vUpp; varying vec3 vHereP;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvSoil = aSoil; vUpp = normal; vHereP = position;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vSoil; varying vec3 vUpp; varying vec3 vHereP; uniform vec3 uTint; vec3 upHere; float snowHere;\n${SKIN_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        "upHere = normalize(vUpp); diffuseColor.rgb = skin(vHereP, length(vRel - cameraPosition), vSoil, uTint, upHere, snowHere);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "normal = normalize((viewMatrix * vec4(upHere, 0.0)).xyz);",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(0.95, 0.62, snowHere);",
      );
  };
  mat.customProgramCacheKey = () => "plot";
  return mat;
}

export function buildPlot(o: {
  /** The real ground round the place, metres above the place itself. */
  land: (x: number, z: number) => number;
  R: number;
  shape: Shape;
  /** Smallest step in the middle, metres. */
  fine: number;
  lite: boolean;
  tint?: THREE.Color;
  /** Where the finest part is (default the place itself). */
  focus?: [number, number];
}): Plot {
  const group = new THREE.Group();
  const [fx, fz] = o.focus ?? [0, 0];
  const soil: Shape = (x, z) => {
    const r = Math.hypot(x, z);
    const s = o.shape(x, z, r);
    const w = ss(0.5 * o.R, 0.96 * o.R, r);
    // (A little below the real ground at the very rim, so that the two never fight.)
    return { ...s, y: s.y + (o.land(x, z) - s.y) * w - 1.2 * ss(0.985 * o.R, o.R, r) };
  };
  const rings = o.lite ? 104 : 170;
  const around = o.lite ? 150 : 230;
  const n = rings * around + 1;
  const pos = new Float32Array(n * 3);
  const dirt = new Float32Array(n * 3);
  const idx: number[] = [];
  const put = (i: number, x: number, z: number) => {
    const s = soil(x, z, 0);
    pos.set([x, s.y, z], i * 3);
    dirt.set([s.snow, s.plants, s.tone], i * 3);
  };
  put(0, fx, fz);
  // Rings widen outwards from the focus and become circles about the place at the rim.
  const k = Math.log(o.R / (o.fine * 6)) / (rings - 1);
  for (let j = 0; j < rings; j++) {
    const r = o.fine * 6 * Math.exp(k * j);
    const pull = 1 - r / o.R;
    for (let i = 0; i < around; i++) {
      const a = ((i + (j % 2) * 0.5) / around) * Math.PI * 2;
      put(1 + j * around + i, fx * pull + Math.cos(a) * r, fz * pull + Math.sin(a) * r);
      const p = 1 + j * around + i;
      const q = 1 + j * around + ((i + 1) % around);
      if (j === 0) idx.push(0, q, p);
      if (j < rings - 1) idx.push(p, q, p + around, q, q + around, p + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSoil", new THREE.BufferAttribute(dirt, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = soilMaterial(o.tint ?? new THREE.Color(0.2, 0.172, 0.142));
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return { group, at: (x, z) => soil(x, z, 0).y, soil, R: o.R };
}
