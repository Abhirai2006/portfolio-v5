/**
 * The rock under chapter 06's arch (V72). Natural arches in the Sahara (the Ennedi, the Tassili n'Ajjer)
 * stand on sandstone plateaus, not in open sand. So the arch stands where a plateau runs out under the
 * dunes: bedrock breaks through the sand in low ledges, weathered outcrops stand beyond it, and stones
 * that have fallen from them lie about.
 *
 * Outcrops: a drone scan of real desert sandstone ("Sandstone mesa megascan" by GoochFauxRock, CC BY).
 * Boulders and stones: Poly Haven's Namaqualand scans (CC0), stones of another desert, toned to the
 * sandstone here. The ledges follow the sand's own height (dunes.ts), so the rock surfaces where the
 * sand thins out and dips under it elsewhere.
 */
import { thinned } from "@/forest/economy";
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { duneHeight, GLSL_HEIGHT } from "./dunes";
import { ARCH_AT, stoneMaterial, type RockMaps } from "./arch";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** A small repeatable value noise (0..1). */
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * u;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * u;
  return a + (b - a) * v;
}

const REACH = 21;
/** The bedrock's surface: ledges about half a metre thick, stepping up with the slope. */
export function ledgeHeight(x: number, z: number) {
  const dx = x - (ARCH_AT.x - 2);
  const dz = z - (ARCH_AT.y + 1);
  const r = Math.hypot(dx * 0.92, dz) + (noise(x * 0.22, z * 0.22) - 0.5) * 9;
  const sand = duneHeight(x, z);
  const lift = 0.42 * (1 - smooth(8, 17, r)) + (noise(x * 0.35 + 9, z * 0.35) - 0.5) * 0.9;
  const y = sand + lift;
  const step = 0.52;
  const k = y / step;
  const f = k - Math.floor(k);
  const ledge = (Math.floor(k) + smooth(0.62, 0.98, f)) * step;
  const rough = (noise(x * 2.3, z * 2.3) - 0.5) * 0.09 + (noise(x * 6.1, z * 6.1) - 0.5) * 0.035;
  return ledge + rough - 2.2 * smooth(13, 19, r);
}

/** Scanned rock standing in sand: toned to this sandstone, its foot fading into the dunes' sand. */
function inSand(src: THREE.MeshStandardMaterial, tint: THREE.Color, fade: number, desat: number) {
  const mat = new THREE.MeshStandardMaterial({
    map: src.map,
    normalMap: src.normalMap,
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTint = { value: tint };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRP;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
  { vec4 rp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      rp = instanceMatrix * rp;
    #endif
    vRP = (modelMatrix * rp).xyz; }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRP;\nuniform vec3 uTint;\n${GLSL_HEIGHT}`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
{
  // No green scrub in this rock; then one stone colour, keeping the scan's own light and dark.
  diffuseColor.g = min(diffuseColor.g, diffuseColor.r * 0.82);
  float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l), ${desat.toFixed(2)}) * uTint;
  float above = vRP.y - duneHeight(vRP.xz);
  float drift = 0.5 + 0.5 * sin(vRP.x * 1.7 + vRP.z * 2.3);
  diffuseColor.rgb = mix(vec3(0.665, 0.323, 0.120), diffuseColor.rgb, smoothstep(0.0, ${fade.toFixed(2)} * (0.5 + drift), above));
}`,
      );
  };
  return mat;
}

export function buildPlateau(
  scene: THREE.Scene,
  g: { outcrop: GLTF; stones: GLTF[]; rock: RockMaps },
  opts: { lite: boolean; keepClear: [THREE.Vector2, THREE.Vector2][] },
) {
  // ── The ledges round the arch ────────────────────────────────────────────────────────────────
  {
    const step = opts.lite ? 0.34 : 0.2;
    const n = Math.ceil((REACH * 2) / step);
    const pos = new Float32Array((n + 1) * (n + 1) * 3);
    const up = new Uint8Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = ARCH_AT.x - 2 - REACH + i * step;
        const z = ARCH_AT.y + 1 - REACH + j * step;
        const y = ledgeHeight(x, z);
        const k = j * (n + 1) + i;
        pos.set([x, y, z], k * 3);
        up[k] = y > duneHeight(x, z) - 0.25 ? 1 : 0;
      }
    const idx: number[] = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const p = j * (n + 1) + i;
        const q = p + n + 1;
        if (up[p] || up[p + 1] || up[q] || up[q + 1]) idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, stoneMaterial(g.rock, true));
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }

  // ── Outcrops beyond it ───────────────────────────────────────────────────────────────────────
  const place = (x: number, z: number, height: number, yaw: number, sink: number) => {
    const o = g.outcrop.scene.clone(true);
    o.rotation.y = yaw;
    o.updateMatrixWorld(true);
    const b0 = new THREE.Box3().setFromObject(o, true);
    o.scale.multiplyScalar(height / (b0.max.y - b0.min.y));
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o, true);
    const c = b.getCenter(new THREE.Vector3());
    // Its skirt of scanned ground goes under the sand: only the rock itself stands out.
    let low = Infinity;
    for (let a = 0; a < 8; a++) {
      const t = (a / 8) * Math.PI * 2;
      low = Math.min(
        low,
        duneHeight(x + Math.cos(t) * height * 0.7, z + Math.sin(t) * height * 0.7),
      );
    }
    o.position.set(x - c.x, Math.min(low, duneHeight(x, z)) - sink * height - b.min.y, z - c.z);
    const tint = new THREE.Color(0.86, 0.74, 0.62);
    o.traverse((q) => {
      const mesh = q as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = inSand(mesh.material as THREE.MeshStandardMaterial, tint, 1.3, 0.12);
      mesh.castShadow = mesh.receiveShadow = true;
    });
    scene.add(o);
  };
  place(-150, -22, 21, 0.5, 0.36);
  place(-186, -60, 34, 2.4, 0.34);
  place(-122, -66, 26, 4.0, 0.36);
  if (!opts.lite) place(-235, -20, 30, 1.4, 0.36);

  // ── Fallen stones ────────────────────────────────────────────────────────────────────────────
  let seed = 4242;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clear = (x: number, z: number, r: number) =>
    opts.keepClear.some(([a, b]) => {
      const abx = b.x - a.x;
      const abz = b.y - a.y;
      const t = Math.min(
        1,
        Math.max(0, ((x - a.x) * abx + (z - a.y) * abz) / (abx * abx + abz * abz)),
      );
      return Math.hypot(x - (a.x + abx * t), z - (a.y + abz * t)) < r;
    });
  type Part = {
    geo: THREE.BufferGeometry;
    mat: THREE.Material;
    local: THREE.Matrix4;
    size: number;
  };
  const parts: Part[] = [];
  const tint = new THREE.Color(1.12, 0.8, 0.6);
  for (const s of g.stones) {
    s.scene.updateMatrixWorld(true);
    s.scene.traverse((q) => {
      const mesh = q as THREE.Mesh;
      if (!mesh.isMesh) return;
      const b = new THREE.Box3().setFromObject(mesh, true);
      const c = b.getCenter(new THREE.Vector3());
      const size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      const local = new THREE.Matrix4()
        .makeScale(1 / size, 1 / size, 1 / size)
        .multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z))
        .multiply(mesh.matrixWorld);
      parts.push({
        geo: mesh.geometry,
        mat: inSand(mesh.material as THREE.MeshStandardMaterial, tint, 0.16, 0.55),
        local,
        size,
      });
    });
  }
  // Each scan has about ten thousand triangles: a boulder keeps enough of them to look at from near,
  // a pebble a few hundred.
  const [BIG, SMALL] = opts.lite ? [0.22, 0.03] : [0.45, 0.06];
  const mats: { big: THREE.Matrix4[]; small: THREE.Matrix4[] }[] = parts.map(() => ({
    big: [],
    small: [],
  }));
  const N = opts.lite ? 110 : 230;
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    // Thickest under the arch and the ledges' edges, thinning out into the sand.
    const near = i < N * 0.62;
    const a = rand() * Math.PI * 2;
    const r = near ? 2.5 + Math.pow(rand(), 0.8) * 17 : 12 + rand() * 42;
    const x = ARCH_AT.x - (near ? 2 : 18) + Math.cos(a) * r;
    const z = ARCH_AT.y - (near ? 0 : 12) + Math.sin(a) * r;
    // Many small stones, few big ones.
    const size = 0.07 + Math.pow(rand(), 5) * 1.7;
    if (clear(x, z, 1.3 + size)) continue;
    const y = Math.max(duneHeight(x, z), near ? ledgeHeight(x, z) : -Infinity);
    q.setFromEuler(e.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5));
    const k = Math.floor(rand() * parts.length);
    mats[k][size > 0.45 ? "big" : "small"].push(
      new THREE.Matrix4()
        .compose(
          new THREE.Vector3(x, y - size * 0.16, z),
          q,
          new THREE.Vector3(size, size * 0.85, size),
        )
        .multiply(parts[k].local),
    );
  }
  parts.forEach((p, k) => {
    for (const [of, ratio] of [
      [mats[k].big, BIG],
      [mats[k].small, SMALL],
    ] as const) {
      if (!of.length) continue;
      const inst = new THREE.InstancedMesh(thinned(p.geo, ratio), p.mat, of.length);
      of.forEach((m, i) => inst.setMatrixAt(i, m));
      // (With its bounds known, it costs nothing in the sun's shadow map unless the lens is near.)
      inst.computeBoundingSphere();
      inst.castShadow = inst.receiveShadow = true;
      scene.add(inst);
    }
  });
}
