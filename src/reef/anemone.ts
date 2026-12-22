/**
 * 06: an anemone and the fish that live in it. The anemone is drawn in code after the magnificent sea
 * anemone: a wide folded disc of finger-long tentacles, all moved by the same slow surge. The fish
 * (model by zixisun02, CC BY) never go far from it, and slip in between the tentacles.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { fishBody, fishMaterial, shoalOf } from "./fish";
import { AT } from "./journey";
import { sea } from "./sea";

export function buildAnemone(scene: THREE.Scene, clown: GLTF, lite: boolean) {
  const group = new THREE.Group();
  group.position.copy(AT.anemone);
  scene.add(group);
  const r = rng(61);
  const R = 0.27;
  /** The disc: a low column that opens and folds at its edge. */
  const disc = (a: number, k: number) => {
    const fold = 1 + 0.13 * Math.sin(a * 3 + 0.6) + 0.07 * Math.sin(a * 5 + 2);
    const d = R * k * fold;
    const y = 0.1 + 0.05 * Math.sin(k * 2.6) - 0.05 * k * k * (1 + 0.9 * Math.sin(a * 3 + 1.4));
    return new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d);
  };
  const pos: number[] = [];
  const idx: number[] = [];
  const A = 72;
  const K = 14;
  for (let j = 0; j <= K; j++)
    for (let i = 0; i < A; i++) {
      const a = (i / A) * Math.PI * 2;
      // The last rows turn under and run down the column into the rock.
      const k = j / (K - 4);
      let v: THREE.Vector3;
      if (k <= 1) v = disc(a, k);
      else {
        const e = disc(a, 1);
        const d = (j - (K - 4)) / 4;
        v = new THREE.Vector3(
          e.x * (1 - 0.5 * smooth(d)),
          e.y - 0.2 * d,
          e.z * (1 - 0.5 * smooth(d)),
        );
      }
      pos.push(v.x, v.y, v.z);
      if (j < K) {
        const p = j * A + i;
        const q = j * A + ((i + 1) % A);
        idx.push(p, q, p + A, q, q + A, p + A);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const body = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.085, 0.036, 0.042),
      roughness: 0.6,
      side: THREE.DoubleSide,
    }),
  );
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  // ── Tentacles ─────────────────────────────────────────────────────────────────────────────────
  const S = lite ? 6 : 10;
  const Q = lite ? 5 : 8;
  const tp: number[] = [];
  const ti: number[] = [];
  for (let i = 0; i <= S; i++)
    for (let j = 0; j < Q; j++) {
      const b = (j / Q) * Math.PI * 2;
      tp.push(Math.cos(b), i / S, Math.sin(b));
      if (i < S) {
        const p = i * Q + j;
        const q = i * Q + ((j + 1) % Q);
        ti.push(p, p + Q, q, q, p + Q, q + Q);
      }
    }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3));
  tg.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      tp.map((v, i) => (i % 3 === 1 ? 0 : v)),
      3,
    ),
  );
  tg.setIndex(ti);
  const n = lite ? 760 : 1050;
  const shape = new Float32Array(n * 4);
  const lean = new Float32Array(n * 3);
  const uniforms = {
    uSeaTime: sea.uSeaTime,
    uFish: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 9, 0)) },
  };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.42 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec4 aShape; attribute vec3 aLean; uniform float uSeaTime; uniform vec3 uFish[4]; varying vec2 vT;
vec3 spine(float t){
  // Out along its lean, then up towards the light, then over with the surge.
  vec3 at = instanceMatrix[3].xyz; float s = uSeaTime;
  float surge = sin(s * 0.8 + at.x * 3.0 + at.z * 2.0) + 0.35 * sin(s * 1.9 + aShape.w * 6.283);
  vec3 bend = vec3(0.34 * surge + 0.12, 0.0, 0.16 * sin(s * 0.63 + at.z * 4.0 + aShape.w * 4.0));
  vec3 p = aLean * t + vec3(0.0, 0.55, 0.0) * t * t * (1.0 - 0.2 * t) + bend * t * t * 0.62;
  p += vec3(sin(t * 3.4 + aShape.w * 20.0), 0.0, cos(t * 2.9 + aShape.w * 31.0)) * 0.05 * t; p *= aShape.x;
  for (int i = 0; i < 4; i++) { vec3 d = at + p - uFish[i]; float l = length(d); p += normalize(d + 1e-4) * max(0.0, 0.034 - l) * t; }
  return p;
}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `float tt = position.y; vec3 c0 = spine(tt), c1 = spine(min(tt + 0.05, 1.05)); vec3 ax = normalize(c1 - c0);
vec3 sx = normalize(cross(ax, vec3(0.21, 0.13, 0.97))), sz = cross(sx, ax);
float w = aShape.y * mix(1.0, 0.74, smoothstep(0.0, 0.8, tt)); w *= 1.0 + 0.16 * smoothstep(0.78, 0.93, tt); w *= sqrt(max(0.0, 1.0 - pow(max(0.0, (tt - 0.9) / 0.1), 2.0)));
vec3 objectNormal = normalize(sx * normal.x + sz * normal.z + ax * smoothstep(0.88, 1.0, tt) * 1.6);`,
      )
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = c0 + (sx * position.x + sz * position.z) * w; vT = vec2(tt, aShape.z);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vT;")
      .replace(
        "#include <color_fragment>",
        `{ vec3 c = mix(vec3(0.15, 0.10, 0.045), vec3(0.36, 0.25, 0.115), smoothstep(0.0, 0.75, vT.x)); c *= 0.8 + 0.4 * vT.y;
  c = mix(c, vec3(0.58, 0.50, 0.33), smoothstep(0.84, 0.97, vT.x)); diffuseColor.rgb = c; }`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
{ float e = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.0);
  // Light goes through a tentacle and gathers at its rim; down between them it is dark.
  reflectedLight.indirectDiffuse *= (0.35 + 0.9 * vT.x) * (1.0 + 1.1 * e); reflectedLight.directDiffuse *= (0.4 + 0.6 * smoothstep(0.0, 0.6, vT.x)) * (1.0 + 0.7 * e); }`,
      );
  };
  const inst = new THREE.InstancedMesh(tg, mat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    // (Crowded at the edge, where they hang over and hide the column.)
    const k = i % 4 === 0 ? 0.94 + r() * 0.1 : Math.sqrt((i + 0.5) / n);
    const a = i * 2.39996 + r() * 0.3;
    const v = disc(a, Math.max(0.12, k));
    m.makeTranslation(v.x, v.y - 0.006, v.z);
    inst.setMatrixAt(i, m);
    const out = 0.12 + 1.0 * Math.pow(k, 2.2);
    const droop = k > 0.94 ? -0.35 - r() * 0.45 : 0;
    lean.set(
      [
        Math.cos(a) * out + (r() - 0.5) * 0.35,
        0.5 * (1 - k * 0.75) + droop,
        Math.sin(a) * out + (r() - 0.5) * 0.35,
      ],
      i * 3,
    );
    shape.set([0.078 + r() * 0.034, 0.0052 + r() * 0.0012, r(), r()], i * 4);
  }
  tg.setAttribute("aShape", new THREE.InstancedBufferAttribute(shape, 4));
  tg.setAttribute("aLean", new THREE.InstancedBufferAttribute(lean, 3));
  inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.6);
  inst.receiveShadow = true;
  group.add(inst);

  // ── The fish ──────────────────────────────────────────────────────────────────────────────────
  const L = 0.1;
  const b = fishBody(clown, L, Math.PI / 2);
  const school = shoalOf(
    group as unknown as THREE.Scene,
    b.geo,
    fishMaterial(b.mat, { length: L, amp: 0.085 }),
    4,
    true,
  );
  const fish = [
    { c: [0.03, 0.262, 0.13], a: [0.1, 0.012, 0.045], w: 0.62, ph: 0.4, size: 1.15 },
    { c: [-0.2, 0.235, 0.06], a: [0.07, 0.014, 0.06], w: 0.8, ph: 2.2, size: 0.92 },
    { c: [-0.02, 0.35, -0.1], a: [0.13, 0.016, 0.05], w: 0.5, ph: 4.0, size: 0.8 },
    { c: [0.2, 0.25, 0.02], a: [0.06, 0.012, 0.05], w: 0.95, ph: 5.2, size: 0.62 },
  ];
  const at = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const heads = fish.map(() => new THREE.Vector3(1, 0, 0));
  return {
    update(p: number, dt: number, t: number) {
      group.visible = p > 4.8 && p < 8.6;
      if (!group.visible) return;
      fish.forEach((k, i) => {
        const a = t * k.w + k.ph;
        at.set(
          k.c[0] + Math.sin(a) * k.a[0],
          k.c[1] + Math.sin(a * 1.7 + 1) * k.a[1],
          k.c[2] + Math.sin(a * 0.73 + 2) * k.a[2],
        );
        // It turns to face where it goes, never quicker than a fish can, and mostly side-on.
        dir
          .set(
            Math.cos(a) * k.a[0] * 1.4,
            Math.cos(a * 1.7 + 1) * k.a[1] * 0.8,
            Math.cos(a * 0.73 + 2) * k.a[2] * 0.6,
          )
          .normalize();
        heads[i].lerp(dir, 1 - Math.exp(-dt * 3));
        // (Turning about, a fish swings round level: it never stands on its tail.)
        const flat = Math.hypot(heads[i].x, heads[i].z);
        if (flat < 0.25) heads[i].z += 0.25;
        heads[i].y = THREE.MathUtils.clamp(heads[i].y, -0.3, 0.3);
        heads[i].normalize();
        school.put(
          i,
          heads[i],
          at,
          k.size,
          dt * (9 + 5 * Math.abs(Math.cos(a))),
          Math.sin(a * 1.1) * 0.1,
        );
        uniforms.uFish.value[i].copy(at);
      });
      school.done();
    },
  };
}
