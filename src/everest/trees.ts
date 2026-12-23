/**
 * Himalayan firs (V88): a trunk and whorls of drooping branches, each branch a real one cut from a scanned
 * sapling (Poly Haven, CC0). Near trees keep every whorl; far ones have fewer and broader branches.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import type { Plot } from "./plot";
import { air } from "./thinair";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function fir(seed: number, whorls: number, each: number, wide: number) {
  const r = rng(seed);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const deep: number[] = [];
  const idx: number[] = [];
  const quad = (p: THREE.Vector3[], n: THREE.Vector3, k: number, inner: number, outer: number) => {
    const b = pos.length / 3;
    p.forEach((q, i) => {
      pos.push(q.x, q.y, q.z);
      nor.push(n.x, n.y, n.z);
      uv.push(((i % 2) * 0.9 + 0.05 + (k % 3)) / 3, ((i < 2 ? 0.04 : 0.98) + (k >> 1 && 1)) / 2);
      deep.push(i < 2 ? inner : outer);
    });
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  };
  let turn = r() * 6;
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1);
    const y = 0.09 + 0.87 * Math.pow(t, 0.92);
    // A fir's crown: narrow, longest a little above the ground, broken here and there by wind and snow.
    const long = (0.21 * Math.pow(1 - t, 0.82) + 0.012) * Math.min(1, 0.55 + t * 5);
    const n = Math.max(3, Math.round(each * (1 - 0.35 * t)));
    for (let i = 0; i < n; i++) {
      if (r() < 0.07) continue;
      const a = turn + (i / n) * 6.283 + (r() - 0.5) * 0.5;
      const l = long * (0.72 + 0.5 * r());
      // Old low branches hang, young high ones reach up.
      const lift = -0.42 + 0.95 * t + (r() - 0.5) * 0.24;
      const out = V(Math.cos(a) * Math.cos(lift), Math.sin(lift), Math.sin(a) * Math.cos(lift));
      const side = V(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(out, (r() - 0.5) * 0.7);
      const h = l * 0.5 * wide;
      const root = V(0, y + (r() - 0.5) * 0.02, 0).addScaledVector(out, 0.004);
      const tip = root.clone().addScaledVector(out, l);
      tip.y -= l * 0.16;
      const up = side.clone().cross(out);
      if (up.y < 0) up.negate();
      const nn = up
        .multiplyScalar(0.7)
        .addScaledVector(V(Math.cos(a), 0.15, Math.sin(a)), 0.75)
        .normalize();
      quad(
        [
          root.clone().addScaledVector(side, -h),
          root.clone().addScaledVector(side, h),
          tip.clone().addScaledVector(side, -h),
          tip.clone().addScaledVector(side, h),
        ],
        nn,
        Math.floor(r() * 6),
        0.28 + 0.1 * t,
        1,
      );
    }
    turn += 2.4;
  }
  // The leader: the topmost shoot, two crossed pictures.
  for (const a of [0.3, 1.87]) {
    const s = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.022);
    quad(
      [V(0, 0.9, 0).sub(s), V(0, 0.9, 0).add(s), V(0, 1.01, 0).sub(s), V(0, 1.01, 0).add(s)],
      V(0, 0.6, 0.8),
      0,
      0.8,
      1,
    );
  }
  // The trunk takes its colour from a dark corner of the same picture.
  const T = 6;
  const b = pos.length / 3;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i <= T; i++) {
      const a = (i / T) * 6.283;
      const q = j ? 0.0015 : 0.0135;
      pos.push(Math.cos(a) * q, j ? 0.95 : -0.02, Math.sin(a) * q);
      nor.push(Math.cos(a), 0.1, Math.sin(a));
      uv.push(-1, -1);
      deep.push(0.5);
      if (!j && i < T)
        idx.push(b + i, b + i + T + 1, b + i + 1, b + i + 1, b + i + T + 1, b + i + T + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aDeep", new THREE.Float32BufferAttribute(deep, 1));
  g.setIndex(idx);
  return g;
}

export function plantFirs(
  plot: Plot,
  picture: THREE.Texture,
  spots: { x: number; z: number; tall: number }[],
  seed: number,
  lite: boolean,
) {
  const mat = new THREE.MeshStandardMaterial({
    map: picture,
    alphaTest: 0.01,
    side: THREE.DoubleSide,
    roughness: 0.92,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = air.uClock;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aDeep; uniform float uClock; varying float vDeep; varying float vBark;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; vDeep = aDeep; vBark = step(uv.x, -0.5); { vec3 at = instanceMatrix[3].xyz; float w = sin(uClock * 0.9 + at.x) + 0.5 * sin(uClock * 2.3 + at.z * 3.0); transformed.x += position.y * position.y * 0.012 * w;
  transformed.y += (aDeep - 0.5) * 0.004 * sin(uClock * 2.7 + position.x * 40.0 + position.y * 30.0 + at.x) * (1.0 - vBark); }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vDeep; varying float vBark;")
      .replace(
        "#include <map_fragment>",
        `if (vBark > 0.5) diffuseColor.rgb = vec3(0.075, 0.055, 0.042); else {
#include <map_fragment>
  float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.55) * vec3(0.66, 0.80, 0.66) * (0.34 + 0.76 * vDeep); }`,
      )
      // Which pixels a branch fills changes from frame to frame and is added up (lib/taa.ts), so needles
      // far away thin out softly instead of vanishing.
      .replace(
        "#include <alphatest_fragment>",
        "{ vec2 q = gl_FragCoord.xy + 5.588238 * floor(mod(uClock * 60.0, 8.0)); float t = fract(52.9829189 * fract(dot(q, vec2(0.06711056, 0.00583715)))); float a = vBark > 0.5 ? 1.0 : diffuseColor.a * 1.9; if (a < 0.12 + 0.86 * t) discard; diffuseColor.a = 1.0; }",
      )
      .replace(
        "#include <normal_fragment_begin>",
        "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;",
      );
  };
  mat.customProgramCacheKey = () => "fir";
  const r = rng(seed);
  const near = lite ? 30 : 60;
  for (const [far, whorls, each, wide] of [
    [false, lite ? 26 : 34, lite ? 8 : 9, 1.15],
    [true, lite ? 18 : 24, 7, 1.5],
  ] as const) {
    for (let kind = 0; kind < 2; kind++) {
      const of = spots.filter((s, i) => Math.hypot(s.x, s.z) > near === far && i % 2 === kind);
      if (!of.length) continue;
      const mesh = new THREE.InstancedMesh(
        fir(seed + kind * 7 + +far, whorls, each, wide),
        mat,
        of.length,
      );
      of.forEach((s, i) => {
        const k = s.tall * (0.88 + 0.24 * r());
        mesh.setMatrixAt(
          i,
          new THREE.Matrix4().compose(
            V(s.x, plot.at(s.x, s.z) - 0.05, s.z),
            new THREE.Quaternion().setFromEuler(
              new THREE.Euler((r() - 0.5) * 0.05, r() * 6.283, (r() - 0.5) * 0.05),
            ),
            V(k * (0.92 + 0.3 * r()), s.tall, k),
          ),
        );
        mesh.setColorAt(i, new THREE.Color().setHSL(0.27, 0.04 + 0.1 * r(), 0.72 + 0.2 * r()));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      plot.group.add(mesh);
    }
  }
}
