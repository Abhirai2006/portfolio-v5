/**
 * Fish (V83). Two real ones, scanned from specimens and laid out as light models (ffish.asia, CC0): the
 * bigeye trevally of chapter 03 and Marr's fusilier, which passes in shoals all through the dive. The
 * little blue-green ones over the corals share the anemonefish's body.
 *
 * All are instanced and swim in the vertex shader: a wave runs down the body and grows to the tail, as in
 * real fish. A dead fish on a table is yellow; a living silvery one is a set of mirrors, so theirs show
 * the water around them.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { thinned } from "@/forest/economy";
import { parts } from "./garden";
import { AT } from "./journey";
import { seabed } from "./ground";

/** GLSL for a swimming body lying along x with its head at +x, L long: bends `p` and turns `n`. */
export const SWIM_GLSL = /* glsl */ `
void swim(inout vec3 p, inout vec3 n, float L, float amp, float phase){
  float s = 0.5 - p.x / L; float env = 0.12 + s * s * 0.95; float a = s * 5.2 - phase;
  p.z += amp * L * env * sin(a);
  float slope = -(amp * (1.9 * s * sin(a) + env * 5.2 * cos(a))); // d(z)/d(-x/L)
  n = normalize(vec3(n.x + slope * n.z, n.y, n.z - slope * n.x));
}`;

export type FishLook = {
  length: number;
  amp: number;
  /** How silvery: mixes its own picture with the mirror of the water. */
  silver?: number;
  tint?: THREE.Color;
  /** Colour of its own, in place of the picture (back, belly). */
  plain?: [THREE.Color, THREE.Color];
};

export function fishMaterial(src: THREE.MeshStandardMaterial, o: FishLook) {
  const mat = src.clone();
  mat.roughness = 0.42;
  mat.metalness = 0;
  mat.side = THREE.DoubleSide;
  const own = o.plain
    ? `float up = smoothstep(-0.12, 0.16, vBody.y / ${o.length.toFixed(3)}); diffuseColor.rgb = mix(vec3(${o.plain[1].toArray().join(",")}), vec3(${o.plain[0].toArray().join(",")}), up) * (0.75 + 0.35 * dot(diffuseColor.rgb, vec3(0.33)));`
    : o.silver
      ? `{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); l *= mix(1.15, 0.38, smoothstep(0.02, 0.17, vBody.y / ${o.length.toFixed(3)})); diffuseColor.rgb = mix(diffuseColor.rgb, l * vec3(${(o.tint ?? new THREE.Color(0.95, 1.02, 1.05)).toArray().join(",")}) * 1.1, 0.72); }`
      : "";
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute float aSwim; varying vec3 vBody; ${SWIM_GLSL}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
vec3 bent = position; swim(bent, objectNormal, ${o.length.toFixed(3)}, ${o.amp.toFixed(4)}, aSwim);`,
      )
      .replace("#include <begin_vertex>", "vec3 transformed = bent; vBody = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBody;")
      .replace("#include <color_fragment>", `#include <color_fragment>\n${own}`)
      .replace(
        "#include <opaque_fragment>",
        `${
          o.silver
            ? `{ vec3 look = normalize(vSea - cameraPosition); vec3 wn = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  float f = pow(1.0 - max(dot(-look, wn), 0.0), 3.0); vec3 m = waterLook(reflect(look, wn), vSea.y);
  outgoingLight += m * ${o.silver.toFixed(2)} * (0.35 + f) * smoothstep(0.04, 0.3, dot(diffuseColor.rgb, vec3(0.33))); }`
            : ""
        }\n#include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `fish|${JSON.stringify(o)}`;
  return mat;
}

/** A fish's geometry, lying along x with its head at +x, `length` long. */
export function fishBody(file: GLTF, length: number, turn = 0) {
  const p = parts(file)[0];
  if (turn) p.geo.rotateY(turn);
  p.geo.computeBoundingBox();
  const b = p.geo.boundingBox!;
  const c = b.getCenter(new THREE.Vector3());
  p.geo.translate(-c.x, -c.y, -c.z);
  const k = length / (b.max.x - b.min.x);
  p.geo.scale(k, k, k);
  return p;
}

const X = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const mtx = new THREE.Matrix4();
const q = new THREE.Quaternion();
const right = new THREE.Vector3();
const over = new THREE.Vector3();
/** A matrix with the head along `dir`, back up, leaning by `roll`. */
export function headAlong(dir: THREE.Vector3, at: THREE.Vector3, size: number, roll = 0) {
  right.crossVectors(dir, UP).normalize();
  over.crossVectors(right, dir);
  mtx.makeBasis(dir, over, right);
  q.setFromRotationMatrix(mtx);
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(X, roll));
  return new THREE.Matrix4().compose(at, q, new THREE.Vector3(size, size, size));
}

/** Many of one fish; `put` places one (its swimming phase is kept here, faster when it hurries). */
export function shoalOf(
  scene: THREE.Scene,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  n: number,
  shadow = false,
) {
  const g = geo.clone();
  const phase = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  const r = rng(n * 7 + 3);
  for (let i = 0; i < n; i++) phase.setX(i, r() * 6.283);
  phase.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aSwim", phase);
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  scene.add(mesh);
  return {
    mesh,
    put(i: number, dir: THREE.Vector3, at: THREE.Vector3, size: number, beat: number, roll = 0) {
      mesh.setMatrixAt(i, headAlong(dir, at, size, roll));
      phase.setX(i, (phase.getX(i) + beat) % 6283);
    },
    done() {
      mesh.instanceMatrix.needsUpdate = true;
      phase.needsUpdate = true;
    },
  };
}

/**
 * 03: bigeye trevally by day keep to slow, turning schools. One of them peels off, straight across the
 * lens and away (scroll moves it; the school turns on by itself).
 */
export function buildSchool(scene: THREE.Scene, file: GLTF, lite: boolean) {
  const L = 0.55;
  const body = fishBody(file, L);
  const mat = fishMaterial(body.mat, { length: L, amp: 0.055, silver: 0.7 });
  const n = lite ? 130 : 260;
  const s = shoalOf(scene, body.geo, mat, n, !lite);
  const r = rng(31);
  const f = Array.from({ length: n }, () => {
    const lane = Math.sqrt(r());
    return {
      a: r() * Math.PI * 2,
      R: 1.7 + lane * 2.3,
      y: (r() + r() + r() - 1.5) * 2.5,
      size: 0.86 + r() * 0.3,
      v: 0.92 + r() * 0.16,
      ph: r() * 6.283,
    };
  });
  // The one that leaves: near the front of the ring when its moment comes.
  f[0] = { a: 0, R: 3.7, y: 0.25, size: 1.08, v: 1, ph: 0 };
  let turn = 0;
  const at = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const from = new THREE.Vector3();
  const way = new THREE.CatmullRomCurve3([
    ...(
      [
        [0.9, 0.35, 3.5],
        [0.2, 0.3, 3.75],
        [-0.6, 0.2, 4.3],
        [-1.35, 0.02, 4.75],
        [-2.3, -0.1, 4.8],
        [-4.6, 0.2, 4.0],
        [-9.0, 0.8, 1.5],
      ] as const
    ).map(([x, y, z]) => AT.school.clone().add(new THREE.Vector3(x, y, z))),
  ]);
  return {
    leaver: new THREE.Vector3(),
    update(p: number, dt: number) {
      s.mesh.visible = p > 1.9 && p < 5.2;
      if (!s.mesh.visible) return;
      turn += dt * 0.27;
      // It breaks away as the words come up, and is alone in front of the others while they are read.
      const go =
        0.44 * smooth((p - 3.3) / 0.42) +
        0.08 * smooth((p - 3.6) / 0.4) +
        0.48 * smooth((p - 3.93) / 0.5);
      f.forEach((k, i) => {
        // (Seen from above they go round anticlockwise: across the front, from right to left.)
        const a = k.a + turn * k.v * (3.2 / (1.4 + k.R * 0.6));
        const wob = Math.sin(turn * 3 + k.ph) * 0.12;
        at.set(
          -Math.sin(a) * (k.R + wob),
          k.y + Math.sin(a * 2 + k.ph) * 0.14,
          Math.cos(a) * (k.R + wob),
        );
        dir.set(-Math.cos(a), Math.cos(a * 2 + k.ph) * 0.05, -Math.sin(a)).normalize();
        at.add(AT.school);
        if (i === 0) {
          way.getPoint(go, from);
          at.copy(from);
          way.getTangent(go, dir);
          // It never hangs still: a slow surge back and forth along its way.
          at.addScaledVector(dir, Math.sin(turn * 4) * 0.12);
          this.leaver.copy(at);
        }
        s.put(i, dir, at, k.size, dt * (i === 0 ? 7.5 : 5.2) * k.v, 0.12);
      });
      s.done();
    },
  };
}

/** Shoals in passing: fusiliers in open water, and small blue-green fish hovering over the corals. */
export function buildPassers(scene: THREE.Scene, fusilier: GLTF, small: GLTF, lite: boolean) {
  const r = rng(88);
  const up: ((p: number, dt: number, t: number) => void)[] = [];
  const at = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const ahead = new THREE.Vector3();

  const L = 0.24;
  const body = fishBody(fusilier, L);
  const mat = fishMaterial(body.mat, {
    length: L,
    amp: 0.05,
    silver: 0.6,
    tint: new THREE.Color(0.62, 0.95, 1.25),
  });
  const shoal = (o: {
    path: THREE.Vector3[];
    n: number;
    secs: number;
    from: number;
    to: number;
    wide: number;
  }) => {
    const n = lite ? Math.ceil(o.n * 0.5) : o.n;
    const s = shoalOf(scene, lite ? thinned(body.geo, 0.4, 0.05) : body.geo, mat, n);
    const curve = new THREE.CatmullRomCurve3(o.path, true);
    const fish = Array.from({ length: n }, () => ({
      u: (r() + r()) * 0.035,
      x: (r() + r() - 1) * o.wide,
      y: (r() + r() - 1) * o.wide * 0.45,
      size: 0.85 + r() * 0.35,
      ph: r() * 6.283,
    }));
    up.push((p, dt, t) => {
      s.mesh.visible = p > o.from && p < o.to;
      if (!s.mesh.visible) return;
      const base = t / o.secs;
      fish.forEach((k, i) => {
        const u = (((base + k.u) % 1) + 1) % 1;
        curve.getPoint(u, at);
        curve.getPoint((u + 0.004) % 1, ahead);
        dir.subVectors(ahead, at).normalize();
        right.crossVectors(dir, UP).normalize();
        at.addScaledVector(right, k.x + Math.sin(t * 0.7 + k.ph) * 0.08);
        at.y += k.y + Math.sin(t * 0.9 + k.ph) * 0.05;
        s.put(i, dir, at, k.size, dt * 11);
      });
      s.done();
    });
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  shoal({
    path: [
      V(-7, -1.7, -9),
      V(0, -1.9, -11),
      V(9, -2.2, -13),
      V(13, -3, -22),
      V(4, -3.4, -24),
      V(-8, -2.4, -18),
    ],
    n: 90,
    secs: 70,
    from: -1,
    to: 3.2,
    wide: 0.9,
  });
  shoal({
    path: [
      V(16, -7, -42),
      V(8, -7.5, -48),
      V(-6, -9, -52),
      V(-14, -10, -60),
      V(-4, -10, -70),
      V(12, -9, -62),
    ],
    n: 110,
    secs: 95,
    from: 2.4,
    to: 9.4,
    wide: 1.2,
  });

  // Small fish over the corals: each keeps to its own spot, darting a little, always facing about.
  const S = 0.07;
  const little = fishBody(small, S, Math.PI / 2);
  const green = fishMaterial(little.mat, {
    length: S,
    amp: 0.09,
    silver: 0.35,
    plain: [new THREE.Color(0.16, 0.5, 0.5), new THREE.Color(0.5, 0.72, 0.66)],
  });
  const homes = [
    V(-1.6, 0, -4.5),
    V(1.4, 0, -3.2),
    V(-0.6, 0, -15),
    V(-2.2, 0, -20.5),
    V(0.2, 0, -26),
    V(-3.6, 0, -33),
    V(-4.4, 0, -53),
  ];
  const n = lite ? 90 : 230;
  const s = shoalOf(scene, thinned(little.geo, lite ? 0.18 : 0.35, 0.06), green, n);
  const fish = Array.from({ length: n }, (_, i) => {
    const h = homes[i % homes.length];
    const a = r() * 6.283;
    const d = Math.sqrt(r()) * 1.3;
    const x = h.x + Math.cos(a) * d;
    const z = h.z + Math.sin(a) * d;
    return {
      x,
      z,
      y: seabed(x, z) + 0.45 + r() * 0.9,
      ph: r() * 6.283,
      size: 0.7 + r() * 0.6,
      w: 0.35 + r() * 0.5,
    };
  });
  up.push((p, dt, t) => {
    s.mesh.visible = p < 7.4;
    if (!s.mesh.visible) return;
    fish.forEach((k, i) => {
      const a = t * k.w + k.ph;
      at.set(
        k.x + Math.cos(a) * 0.16 + Math.sin(a * 0.37) * 0.2,
        k.y + Math.sin(a * 1.3) * 0.06,
        k.z + Math.sin(a * 0.8) * 0.16,
      );
      dir
        .set(
          -Math.sin(a) * 0.16 + Math.cos(a * 0.37) * 0.074,
          Math.cos(a * 1.3) * 0.04,
          Math.cos(a * 0.8) * 0.13,
        )
        .normalize();
      s.put(i, dir, at, k.size, dt * 9);
    });
    s.done();
  });
  return { update: (p: number, dt: number, t: number) => up.forEach((f) => f(p, dt, t)) };
}
