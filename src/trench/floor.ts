/**
 * A round piece of sea floor for one place (V98): very fine under the lens, coarser outwards, fading into the
 * dark before its rim. Mud and rock are painted here from two scanned pictures of sand and from noise.
 */
import * as THREE from "three";
import { smooth } from "@/forest/physics";
import { fbm } from "@/lib/noise";

/** The line where a ledge ends: z by x, in the place's own frame (we stand near 0, looking along -z). */
export type Edge = (x: number) => number;
export type Skin = { sand: THREE.Texture; sandN: THREE.Texture };

export function buildFloor(
  parent: THREE.Object3D,
  skin: Skin,
  o: {
    R: number;
    /** Where the finest part is, and the smallest step there. */
    focus: [number, number];
    fine: number;
    lite: boolean;
    height: (x: number, z: number) => number;
    /** How far a point is bare rock (0..1). */
    rock?: (x: number, z: number) => number;
    mud: THREE.Color;
    stone?: THREE.Color;
    /** Where the ledge ends towards us (z), and the cliff below it begins. */
    edge?: Edge;
    /** Which cliff: no two are alike. */
    seed?: number;
    /** Size of the cliff's features: 1 for a wall a few metres off. */
    scale?: number;
  },
) {
  const rings = o.lite ? 90 : 150;
  const around = o.lite ? 130 : 210;
  const n = rings * around + 1;
  const pos = new Float32Array(n * 3);
  const kind = new Float32Array(n);
  const idx: number[] = [];
  const [fx, fz] = o.focus;
  const put = (i: number, x: number, z: number) => {
    // (Past the edge the ground is gathered under the cliff's own lip.)
    const lip = o.edge ? o.edge(x) - 0.12 : Infinity;
    if (z > lip) pos.set([x, o.height(x, lip) - 0.02 * Math.min(1, z - lip), lip], i * 3);
    else pos.set([x, o.height(x, z), z], i * 3);
    kind[i] = o.rock?.(x, z) ?? 0;
  };
  put(0, fx, fz);
  const k = Math.log(o.R / (o.fine * 5)) / (rings - 1);
  for (let j = 0; j < rings; j++) {
    const r = o.fine * 5 * Math.exp(k * j);
    for (let i = 0; i < around; i++) {
      const a = ((i + (j % 2) * 0.5) / around) * Math.PI * 2;
      const p = 1 + j * around + i;
      const q = 1 + j * around + ((i + 1) % around);
      put(p, fx + Math.cos(a) * r, fz + Math.sin(a) * r);
      if (j === 0) idx.push(0, q, p);
      if (j < rings - 1) idx.push(p, q, p + around, q, q + around, p + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aRock", new THREE.BufferAttribute(kind, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = groundMaterial(skin, o, () => mesh);
  const mesh: THREE.Mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  if (o.edge) buildCliff(mesh, skin, { ...o, edge: o.edge });
  return mesh;
}

type Look = { mud: THREE.Color; stone?: THREE.Color };
function groundMaterial(skin: Skin, o: Look, of: () => THREE.Mesh) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      tSand: { value: skin.sand },
      tSandN: { value: skin.sandN },
      uMud: { value: o.mud },
      uStone: { value: o.stone ?? new THREE.Color(0.05, 0.05, 0.055) },
    });
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aRock; varying float vRock; varying vec3 vG, vGn;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRock = aRock; vG = position; vGn = normal;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying float vRock; varying vec3 vG, vGn; uniform sampler2D tSand, tSandN; uniform vec3 uMud, uStone; vec3 gW; float gK;
float fH(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float fN(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(fH(i), fH(i + vec2(1, 0)), f.x), mix(fH(i + vec2(0, 1)), fH(i + vec2(1, 1)), f.x), f.y); }
vec3 fT(sampler2D t, float s){ return texture2D(t, vG.zy * s).rgb * gW.x + texture2D(t, vG.xz * s).rgb * gW.y + texture2D(t, vG.xy * s).rgb * gW.z; }
vec3 fNor(float s, float k){ vec3 a = texture2D(tSandN, vG.zy * s).xyz * 2.0 - 1.0, b = texture2D(tSandN, vG.xz * s).xyz * 2.0 - 1.0, c = texture2D(tSandN, vG.xy * s).xyz * 2.0 - 1.0; return (vec3(0.0, a.y, a.x) * gW.x + vec3(b.x, 0.0, b.y) * gW.y + vec3(c.x, c.y, 0.0) * gW.z) * k; }`,
      )
      .replace(
        "#include <color_fragment>",
        `{ gW = pow(abs(normalize(vGn)), vec3(4.0)); gW /= gW.x + gW.y + gW.z; vec3 a = fT(tSand, 0.8), b = fT(tSand, 5.3);
  float la = dot(a, vec3(0.333)), lb = dot(b, vec3(0.333)); float cloudy = fN(vG.xz * 1.7) * 0.6 + fN(vG.xz * 6.1) * 0.4;
  gK = smoothstep(0.35, 0.6, vRock + (la - 0.45) * 0.5);
  vec3 mud = uMud * (0.62 + 0.42 * la + 0.4 * lb) * (0.8 + 0.4 * cloudy); vec3 stone = uStone * (0.4 + 1.5 * la * lb * 2.0) * (0.7 + 0.6 * cloudy);
  // Laid down bed on bed: each a little lighter or darker, some rusty.
  { float b = vG.y * 2.1 + 1.3 * fN(vG.xz * 0.35) + 0.35 * fN(vec2(vG.x * 1.3, vG.y * 2.0)); float bed = fN(vec2(b, 3.0)) * 0.6 + fN(vec2(b * 4.3, 9.0)) * 0.4; stone *= mix(vec3(0.5, 0.52, 0.56), vec3(1.35, 1.2, 1.0), bed); }
  // Fallen snow lies in the hollows of the rock.
  stone = mix(stone, uMud * 0.8, smoothstep(0.75, 0.95, normalize(vGn).y) * smoothstep(0.35, 0.7, cloudy) * 0.75);
  diffuseColor.rgb = mix(mud, stone, gK); }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        "{ vec3 d = fNor(0.8, mix(0.25, 1.0, gK)) + fNor(5.3, mix(0.45, 0.9, gK)); normal = normalize((viewMatrix * vec4(normalize(mat3(modelMatrixF) * (normalize(vGn) + d)), 0.0)).xyz); }",
      )
      .replace("varying float vRock;", "varying float vRock; uniform mat4 modelMatrixF;");
    sh.uniforms.modelMatrixF = { value: of().matrixWorld };
  };
  mat.customProgramCacheKey = () => "trenchfloor";
  return mat;
}

/**
 * The wall of the trench under a ledge: it rounds over at the lip and goes down in worn steps, with mud
 * lying on every shelf. Broad blocks stand out of it and clefts run down it.
 */
function buildCliff(
  parent: THREE.Object3D,
  skin: Skin,
  o: Look & {
    R: number;
    lite: boolean;
    height: (x: number, z: number) => number;
    edge: Edge;
    scale?: number;
    seed?: number;
  },
) {
  const k = o.scale ?? 1;
  const W = Math.min(o.R * 0.95, 15 * k);
  const D = 24 * k;
  const nx = o.lite ? 150 : 300;
  const ny = o.lite ? 130 : 260;
  const pos = new Float32Array((nx + 1) * (ny + 1) * 3);
  const rock = new Float32Array((nx + 1) * (ny + 1));
  const idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    // Finer in the middle, where the lens goes down.
    const a = (i / nx) * 2 - 1;
    const x = W * (0.45 * a + 0.55 * a * a * a);
    const e = o.edge(x);
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      // The first rows lie on the ledge, then the lip rounds over.
      const s = -0.5 * k + (D + 0.5 * k) * Math.pow(v, 1.7);
      const on = Math.min(0, s);
      const down = Math.max(0, s);
      const round = 1 - Math.exp(-down / (0.35 * k));
      const q = down / k;
      const u = x / k + (o.seed ?? 0) * 17.3;
      const block = (fbm(u * 0.42 + 9, q * 0.3 + 2, 4) - 0.45) * 2.6;
      const cleft =
        -0.9 * Math.pow(1 - Math.abs(2 * fbm(u * 0.5 + 0.12 * q, q * 0.07 + 7, 3) - 0.9), 9);
      // Steps: harder and softer beds of rock, each standing a little further out than the one above.
      const bed = q * 0.62 + 0.5 * fbm(u * 0.25, q * 0.2, 2);
      const step =
        (Math.floor(bed) + smooth((bed - Math.floor(bed) - 0.62) / 0.3)) * 0.55 - bed * 0.45;
      const fine =
        (fbm(u * 1.7, q * 2.4, 4) - 0.45) * 0.75 +
        (fbm(u * 5, q * 8, 4) - 0.45) * 0.22 +
        (fbm(u * 19, q * 23, 3) - 0.45) * 0.05;
      const out = round * k * (0.2 + block * smooth(q / 2.5) + cleft + step + fine);
      const z = e + on + out;
      const y =
        o.height(x, Math.min(e - 0.12, e + on)) +
        (s < 0 ? 0.004 : 0) -
        down +
        0.35 * k * (1 - Math.exp(-down / (0.35 * k))) * Math.exp(-down / (0.5 * k));
      const n = i * (ny + 1) + j;
      pos.set([x, y, z], n * 3);
      rock[n] =
        smooth((down / k - 0.1 - 1.1 * fbm(u * 0.8, 3, 4) * fbm(u * 3.1, 8, 3)) / 0.45) *
        (0.75 + 0.4 * fbm(u * 0.9, q * 0.9 + 4, 3));
      if (i < nx && j < ny) idx.push(n, n + 1, n + ny + 1, n + 1, n + ny + 2, n + ny + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aRock", new THREE.BufferAttribute(rock, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = groundMaterial(
    skin,
    { mud: o.mud, stone: o.stone ?? new THREE.Color(0.2, 0.175, 0.155) },
    () => mesh,
  );
  mat.side = THREE.DoubleSide;
  const mesh: THREE.Mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}
