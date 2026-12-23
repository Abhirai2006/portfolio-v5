/**
 * 04: a yak caravan (V88). The trade of the Khumbu has gone on their backs for centuries. The animals are
 * one model (CC BY) with its own coat, given long hair, a walk and loads here: the hooves stand still on
 * the ground while they carry, so nothing slides.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { parts } from "@/reef/garden";
import type { Plot } from "./plot";
import { growCoat } from "./fur";
import { air } from "./thinair";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Metres a yak moves on for one full round of its four feet. */
const STRIDE = 1.15;

const WALK = /* glsl */ `
float footAt(float ph){ ph = fract(ph); return ph < 0.62 ? mix(1.0, -1.0, ph / 0.62) : mix(-1.0, 1.0, smoothstep(0.0, 1.0, (ph - 0.62) / 0.38)); }
float footUp(float ph){ ph = fract(ph); return ph < 0.62 ? 0.0 : sin(3.14159 * (ph - 0.62) / 0.38); }
void walk(inout vec3 q, vec3 p, float gait, float clock){
  float leg = smoothstep(0.30, 0.10, p.y);
  float ph = gait + (p.z > 0.0 ? 0.25 : 0.0) + (p.x > 0.0 ? 0.5 : 0.0);
  float reach = ${(STRIDE * 0.31).toFixed(4)} * smoothstep(0.42, 0.02, p.y);
  q.z += reach * footAt(ph) * leg; q.y += 0.10 * footUp(ph) * leg;
  float body = 1.0 - leg; float two = 12.566 * gait;
  q.y += body * 0.012 * sin(two); q.x += body * 0.016 * sin(6.283 * gait + p.z * 0.6);
  // The long hair swings a moment after the body.
  float skirt = smoothstep(0.85, 0.28, p.y) * body * step(-0.95, p.z) * step(p.z, 0.95);
  q.x += skirt * (0.022 * sin(6.283 * gait - 0.9 + p.z * 2.5) + 0.010 * sin(clock * 2.1 + p.z * 7.0)); q.z += skirt * 0.018 * sin(two - 0.8);
  // The head nods as it walks.
  float head = smoothstep(0.86, 1.2, p.z); float a = head * (0.05 * sin(two - 0.6) + 0.04 * sin(clock * 0.5)); vec2 h = q.zy - vec2(0.9, 1.0); q.zy = vec2(cos(a) * h.x - sin(a) * h.y, sin(a) * h.x + cos(a) * h.y) + vec2(0.9, 1.0);
  float tail = smoothstep(-0.84, -1.05, p.z) * smoothstep(1.35, 0.7, p.y); q.x += tail * 0.09 * sin(clock * 1.3 + gait * 6.283);
}`;

/** Woven bands, felt and sacking, coloured on the points. */
function loads(yak: THREE.Mesh, seed: number) {
  const r = rng(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const ray = new THREE.Raycaster();
  const out = (a: number, z: number) => {
    // From well outside the body straight in, to find where its back is.
    const d = V(Math.sin(a), Math.cos(a), 0);
    ray.set(V(0, 0.78, z).addScaledVector(d, 2), d.clone().negate());
    const hit = ray.intersectObject(yak, false)[0];
    return hit ? 2 - hit.distance : 0.5;
  };
  // The saddle cloth: striped wool over the back.
  const stripes = [
    [0.36, 0.035, 0.03],
    [0.045, 0.06, 0.13],
    [0.42, 0.25, 0.05],
    [0.5, 0.46, 0.38],
    [0.06, 0.12, 0.06],
  ];
  const U = 26;
  const W = 14;
  for (let i = 0; i <= U; i++)
    for (let j = 0; j <= W; j++) {
      const a = (i / U - 0.5) * 3.1;
      const z = -0.5 + (j / W) * 0.86;
      const d = out(a, z) + 0.03;
      pos.push(Math.sin(a) * d, 0.78 + Math.cos(a) * d, z);
      const s = stripes[Math.floor((i / U) * 19 + seed) % 5];
      col.push(...(j < 1 || j > W - 1 ? [0.3, 0.05, 0.03] : s));
      if (i < U && j < W) {
        const p = i * (W + 1) + j;
        idx.push(p, p + 1, p + W + 1, p + 1, p + W + 2, p + W + 1);
      }
    }
  /** A stuffed bag lying along the back: a rounded box that sags and bulges. */
  const bag = (c: THREE.Vector3, size: THREE.Vector3, rgb: number[], tilt: number) => {
    const g = new THREE.BoxGeometry(1, 1, 1, 7, 7, 10);
    const p = g.getAttribute("position");
    const b = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i) * 2, p.getY(i) * 2, p.getZ(i) * 2);
      const n = Math.pow(
        Math.pow(Math.abs(v.x), 3.2) + Math.pow(Math.abs(v.y), 3.2) + Math.pow(Math.abs(v.z), 4.5),
        1 / 3.4,
      );
      v.divideScalar(Math.max(n, 1e-3));
      const lump = 1 + 0.05 * Math.sin(v.x * 5 + seed) * Math.sin(v.z * 7 + seed * 2);
      v.multiply(size).multiplyScalar(0.5 * lump);
      // A rope round it draws it in at two places.
      const tie = Math.exp(-Math.pow((Math.abs(v.z) - size.z * 0.23) / 0.022, 2));
      v.x *= 1 - 0.13 * tie;
      v.y *= 1 - 0.13 * tie;
      v.applyAxisAngle(V(0, 0, 1), tilt).add(c);
      pos.push(v.x, v.y, v.z);
      const k = tie > 0.6 ? 0.35 : 0.86 + 0.28 * r();
      col.push(rgb[0] * k, rgb[1] * k, rgb[2] * k);
    }
    for (let i = 0; i < g.index!.count; i++) idx.push(b + g.index!.getX(i));
  };
  const cloth = [
    [0.5, 0.42, 0.28],
    [0.42, 0.045, 0.03],
    [0.03, 0.09, 0.2],
    [0.55, 0.24, 0.02],
    [0.45, 0.4, 0.32],
  ];
  const pick = () => cloth[Math.floor(r() * 5)];
  for (const s of [1, -1]) {
    const d = out(s * 1.15, -0.05);
    bag(V(s * (d * 0.91 + 0.13), 1.08, -0.06), V(0.36, 0.42, 0.86), pick(), s * -0.22);
  }
  const top = out(0, -0.05);
  bag(V(0, 0.78 + top + 0.07, -0.08), V(0.52, 0.28, 0.7), pick(), 0.05);
  // Bell and collar of red wool.
  const ring = new THREE.TorusGeometry(0.27, 0.028, 7, 26).rotateX(0.5).translate(0, 0.98, 0.86);
  const b = pos.length / 3;
  const rp = ring.getAttribute("position");
  for (let i = 0; i < rp.count; i++) {
    pos.push(rp.getX(i) * 0.86, rp.getY(i), rp.getZ(i));
    col.push(0.42, 0.03, 0.025);
  }
  for (let i = 0; i < ring.index!.count; i++) idx.push(b + ring.index!.getX(i));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildYaks(
  plot: Plot,
  file: GLTF,
  o: { way: THREE.Vector3; from: THREE.Vector3; n: number; gap: number; lite: boolean },
) {
  const src = parts(file)[0];
  const herd = Array.from({ length: o.n }, (_, i) => {
    const u = { uGait: { value: 0 }, uClock: air.uClock };
    const root = new THREE.Group();
    const dress = (mat: THREE.MeshStandardMaterial, load: boolean) => {
      mat.metalness = 0;
      mat.roughness = 0.94;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", `#include <common>\nuniform float uGait, uClock;\n${WALK}`)
          .replace(
            "#include <begin_vertex>",
            load
              ? "vec3 transformed = position; walk(transformed, vec3(position.x, max(position.y, 0.9), clamp(position.z, -0.7, 0.8)), uGait, uClock);"
              : "vec3 transformed = position; walk(transformed, position, uGait, uClock);",
          );
      };
      mat.customProgramCacheKey = () => (load ? "yakload" : "yak");
      return mat;
    };
    const mat = dress(src.mat.clone() as THREE.MeshStandardMaterial, false);
    // Black, dark brown, and one with grey in it.
    mat.color.setRGB(
      ...([
        [1.7, 1.6, 1.55],
        [1.15, 1.12, 1.15],
        [2.3, 1.75, 1.35],
      ][i % 3] as [number, number, number]),
    );
    const skin = new THREE.Mesh(src.geo, mat);
    skin.castShadow = skin.receiveShadow = true;
    root.add(skin);
    growCoat(skin, {
      length: 0.15,
      layers: o.lite ? 7 : i < 3 ? 14 : 9,
      where:
        "(0.25 + 0.75 * smoothstep(0.95, 0.4, p.y)) * smoothstep(0.17, 0.3, p.y) * (1.0 - 0.86 * smoothstep(0.92, 1.12, p.z)) * smoothstep(1.62, 1.5, p.z + step(1.0, p.y) * step(0.12, abs(p.x)) * step(1.2, p.z))",
      comb: "vec2((p.z + p.x * 0.8) * 190.0, p.y * 9.0)",
      hang: 0.8,
      key: "yak",
    });
    skin.updateMatrixWorld(true);
    const load = new THREE.Mesh(
      loads(skin, 11 + i * 7),
      dress(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), true),
    );
    load.castShadow = load.receiveShadow = true;
    root.add(load);
    plot.group.add(root);
    return { root, u, off: i * o.gap + (i % 2) * 0.35, side: (i % 3) * 0.22 - 0.2 };
  });
  const side = V(-o.way.z, 0, o.way.x);
  const a = V(0, 0, 0);
  let stay = 0;
  let last = -1;
  return {
    /** How far along the first one is, and how the bells ring with their steps (0..1). */
    update(p: number, dt: number) {
      if (Math.abs(p - last) > 1e-3) stay *= Math.exp(-dt * 1.5);
      else stay += dt;
      last = p;
      // They walk on while the page rests, more and more slowly, and stop to graze at last.
      const go = (p - 4.2) * 7.5 + 4.2 * (1 - Math.exp(-stay / 9)) * smooth((5.1 - p) / 0.2);
      for (const y of herd) {
        const d = go - y.off;
        a.copy(o.from).addScaledVector(o.way, d).addScaledVector(side, y.side);
        const f = plot.at(a.x + o.way.x * 0.55, a.z + o.way.z * 0.55);
        const b = plot.at(a.x - o.way.x * 0.55, a.z - o.way.z * 0.55);
        y.root.position.set(a.x, (f + b) / 2 - 0.02, a.z);
        y.root.rotation.set(-Math.atan2(f - b, 1.1), Math.atan2(o.way.x, o.way.z), 0, "YXZ");
        y.u.uGait.value = d / STRIDE + y.off * 0.37;
      }
    },
  };
}
