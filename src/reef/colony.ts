/**
 * 04: a coral is not one animal but hundreds to hundreds of thousands of small ones, the polyps (NOAA).
 * The colony is a real *Goniastrea favulus* (Smithsonian, CC0) wearing living colour again; its polyps
 * are drawn in code and sit where they do in life, along the floors of its valleys, found from the
 * shape of the scan itself. They open one after another, starting from a single one.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/forest/physics";
import { alive, parts } from "./garden";
import { AT } from "./journey";
import { sea } from "./sea";

/** One polyp, open: a low cup with a ring of tapering tentacles, along +y, about 1 across. */
function polyp(tentacles: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  /** x: how far along a tentacle (0 for the cup), y: which one. */
  const part: number[] = [];
  const idx: number[] = [];
  const S = 4;
  const R = 4;
  for (let k = 0; k < tentacles; k++) {
    const inner = k % 2;
    const a = (k / tentacles) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const base = pos.length / 3;
    for (let i = 0; i <= S; i++) {
      const t = i / S;
      const out = 0.13 + (inner ? 0.24 : 0.36) * Math.pow(t, 0.85);
      const up = 0.05 + 0.34 * t - 0.12 * t * t * (inner ? 0.2 : 1.3);
      const w = 0.036 * (1 - 0.62 * t) + (i === S ? 0.004 : 0);
      for (let j = 0; j < R; j++) {
        const b = (j / R) * Math.PI * 2;
        const nx = Math.cos(b);
        const ny = Math.sin(b);
        pos.push(c * out - s * nx * w, up + ny * w, s * out + c * nx * w);
        nor.push(-s * nx, ny, c * nx);
        part.push(t, k);
        if (i < S) {
          const p = base + i * R + j;
          const q = base + i * R + ((j + 1) % R);
          idx.push(p, p + R, q, q, p + R, q + R);
        }
      }
    }
    const tip = base + S * R;
    idx.push(tip, tip + 2, tip + 1, tip, tip + 3, tip + 2);
  }
  // The disc with its mouth.
  const base = pos.length / 3;
  pos.push(0, 0.02, 0);
  nor.push(0, 1, 0);
  part.push(-1, 0);
  for (let j = 0; j < 14; j++) {
    const b = (j / 14) * Math.PI * 2;
    pos.push(Math.cos(b) * 0.16, 0.075, Math.sin(b) * 0.16);
    nor.push(Math.cos(b) * 0.4, 0.9, Math.sin(b) * 0.4);
    part.push(-0.5, 0);
    idx.push(base, base + 1 + ((j + 1) % 14), base + 1 + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 2));
  g.setIndex(idx);
  return g;
}

export function buildColony(scene: THREE.Scene, file: GLTF, lite: boolean) {
  const p = parts(file)[0];
  const group = new THREE.Group();
  group.position.copy(AT.brain);
  group.position.y -= 0.035;
  group.rotation.y = -0.5;
  scene.add(group);
  p.geo.computeBoundingBox();
  const mat = alive(p.mat, { tip: 0, top: p.geo.boundingBox!.max.y, keep: 0.12, skin: 0 });
  // (Not one of many here, so its colour is a plain uniform: olive-green walls, as this coral has.)
  const was = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    was(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(
      "aliveTint = vec3(0.5);",
      "{ float v = smoothstep(0.16, 0.5, dot(diffuseColor.rgb, vec3(0.33))); aliveTint = mix(vec3(0.05, 0.13, 0.075), vec3(0.30, 0.27, 0.11), v) * 1.5; }",
    );
  };
  const coral = new THREE.Mesh(p.geo, mat);
  coral.castShadow = coral.receiveShadow = true;
  group.add(coral);

  // Where the valleys are: points whose neighbours stand higher along the normal.
  const g = mergeVertices(
    (() => {
      const q = new THREE.BufferGeometry();
      q.setAttribute("position", p.geo.attributes.position);
      q.setIndex(p.geo.index);
      return q;
    })(),
    2e-4,
  );
  g.computeVertexNormals();
  const P = g.attributes.position as THREE.BufferAttribute;
  const N = g.attributes.normal as THREE.BufferAttribute;
  const I = g.index!;
  const deep = new Float32Array(P.count);
  const cnt = new Float32Array(P.count);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const n = new THREE.Vector3();
  const spread = () => {
    const from = deep.slice();
    const c = new Float32Array(P.count).fill(1);
    for (let t = 0; t < I.count; t += 3)
      for (let e = 0; e < 3; e++) {
        const i = I.getX(t + e);
        const j = I.getX(t + ((e + 1) % 3));
        deep[i] += from[j];
        c[i]++;
      }
    for (let i = 0; i < P.count; i++) deep[i] /= c[i];
  };
  for (let t = 0; t < I.count; t += 3)
    for (let e = 0; e < 3; e++) {
      const i = I.getX(t + e);
      const j = I.getX(t + ((e + 1) % 3));
      a.fromBufferAttribute(P, i);
      b.fromBufferAttribute(P, j).sub(a);
      n.fromBufferAttribute(N, i);
      deep[i] += b.normalize().dot(n);
      cnt[i]++;
    }
  for (let i = 0; i < P.count; i++) deep[i] /= Math.max(1, cnt[i]);
  for (let k = 0; k < 3; k++) spread();
  const order = Array.from({ length: P.count }, (_, i) => i)
    .filter((i) => deep[i] > 0.05 && N.getY(i) > -0.1 && P.getY(i) > 0.05)
    .sort((x, y) => deep[y] - deep[x]);
  const gap = lite ? 0.0125 : 0.0098;
  const grid = new Map<string, number[]>();
  const key = (x: number, y: number, z: number) =>
    `${Math.floor(x / gap)},${Math.floor(y / gap)},${Math.floor(z / gap)}`;
  const kept: number[] = [];
  for (const i of order) {
    a.fromBufferAttribute(P, i);
    let clash = false;
    for (let dx = -1; dx <= 1 && !clash; dx++)
      for (let dy = -1; dy <= 1 && !clash; dy++)
        for (let dz = -1; dz <= 1 && !clash; dz++)
          for (const j of grid.get(key(a.x + dx * gap, a.y + dy * gap, a.z + dz * gap)) ?? [])
            if (b.fromBufferAttribute(P, j).distanceTo(a) < gap) clash = true;
    if (clash) continue;
    const k = key(a.x, a.y, a.z);
    grid.set(k, [...(grid.get(k) ?? []), i]);
    kept.push(i);
  }

  const r = rng(5);
  const geo = polyp(lite ? 12 : 16);
  // The first voice is one near the middle of the picture; the others follow outwards from it.
  const first = new THREE.Vector3(0.0, 0.26, 0.09).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.5);
  const far = kept.map((i) => a.fromBufferAttribute(P, i).distanceTo(first));
  const near = Math.min(...far);
  const uniforms = { uOpen: { value: 0 }, uSeaTime: sea.uSeaTime };
  const flesh = new THREE.MeshStandardMaterial({ roughness: 0.35, color: 0xffffff });
  flesh.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec2 aPart; attribute vec2 aWhen; uniform float uOpen, uSeaTime; varying vec2 vPart; varying float vWide;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; vPart = aPart;
  float o = smoothstep(aWhen.x, aWhen.x + 0.13, uOpen); o = o * (1.0 + 0.12 * sin(o * 3.14159)); vWide = o;
  // Shut, the tentacles are drawn in and folded over the mouth; open, they reach out and sway.
  float t = max(aPart.x, 0.0); float wide = mix(0.42, 1.0, o);
  transformed.xz *= mix(1.0 - 0.55 * t, 1.0, o) * wide; transformed.y = transformed.y * mix(0.1, 1.0, o) - 0.12 * (1.0 - o);
  float s = uSeaTime * 1.7 + aWhen.y * 6.283 + aPart.y * 1.9;
  transformed.xz += o * t * t * 0.07 * vec2(sin(s), cos(s * 0.8 + 1.0)); transformed.y += o * t * t * 0.03 * sin(s * 1.3);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPart; varying float vWide;")
      .replace(
        "#include <color_fragment>",
        `{ float t = max(vPart.x, 0.0);
  vec3 c = mix(vec3(0.10, 0.20, 0.10), vec3(0.42, 0.50, 0.30), t); c = mix(c, vec3(0.92, 0.93, 0.82), smoothstep(0.72, 0.95, t));
  if (vPart.x < 0.0) c = mix(vec3(0.02, 0.05, 0.03), vec3(0.16, 0.30, 0.13), smoothstep(-1.0, -0.55, vPart.x));
  diffuseColor.rgb = c; }`,
      )
      // Flesh this thin is full of the light behind it.
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.5; reflectedLight.directDiffuse += diffuseColor.rgb * 0.10 * reflectedLight.indirectDiffuse;",
      );
  };
  const when = new Float32Array(kept.length * 2);
  const inst = new THREE.InstancedMesh(geo, flesh, kept.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  kept.forEach((i, k) => {
    n.fromBufferAttribute(N, i);
    a.fromBufferAttribute(P, i).addScaledVector(n, 0.0006);
    q.setFromUnitVectors(up, n).multiply(spin.setFromAxisAngle(up, r() * 6.283));
    const s = (lite ? 0.0165 : 0.0135) * (0.85 + r() * 0.35);
    m.compose(a, q, new THREE.Vector3(s, s, s));
    inst.setMatrixAt(k, m);
    const d = far[k] - near;
    // One, then a pause, then a few, then all of them.
    when[k * 2] = d < 1e-6 ? 0.02 : 0.2 + 0.58 * Math.pow(Math.min(1, d / 0.24), 0.75) + r() * 0.08;
    when[k * 2 + 1] = r();
  });
  geo.setAttribute("aWhen", new THREE.InstancedBufferAttribute(when, 2));
  inst.computeBoundingSphere();
  inst.receiveShadow = true;
  group.add(inst);
  return {
    count: kept.length,
    update(p: number) {
      group.visible = p > 2.6 && p < 6.6;
      uniforms.uOpen.value = THREE.MathUtils.clamp((p - 4.3) / 0.56, 0, 1);
    },
  };
}
