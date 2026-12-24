/** Small tools for putting a loaded animal in the sea (V98). */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SEA_GLSL, seaUniforms } from "./sea";

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Put a model in a holder: its middle at the origin, `size` metres along its longest side. */
export function hold(body: THREE.Object3D, size: number, turn = 0, foot = false) {
  const root = new THREE.Group();
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body, true);
  const c = box.getCenter(V(0, 0, 0));
  const d = box.getSize(V(0, 0, 0));
  const k = size / Math.max(d.x, d.y, d.z);
  const inner = new THREE.Group();
  body.position.sub(foot ? V(c.x, box.min.y, c.z) : c);
  inner.add(body);
  inner.scale.setScalar(k);
  inner.rotation.y = turn;
  root.add(inner);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    for (const mat of [m.material].flat() as THREE.MeshStandardMaterial[]) {
      if ("metalness" in mat) mat.metalness = 0;
      if (m.geometry.getAttribute("color")) mat.vertexColors = true;
    }
  });
  return root;
}

export const eachMat = (
  root: THREE.Object3D,
  f: (m: THREE.MeshStandardMaterial, o: THREE.Mesh) => void,
) =>
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) for (const x of [m.material].flat()) f(x as THREE.MeshStandardMaterial, m);
  });

/** Change a built-in material's points (and colour), keeping whatever was patched before. */
export function shape(
  mat: THREE.Material,
  key: string,
  uniforms: Record<string, THREE.IUniform>,
  head: string,
  body: string,
  paint = "",
) {
  if (mat.userData.shaped) return;
  mat.userData.shaped = true;
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vOwn;\n${head}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvOwn = position;\n${body}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vOwn;\n${head}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${paint}`);
  };
  mat.customProgramCacheKey = () => key;
}

/** What the lamp gives to see-through animals (the built-in lights do not reach them). */
export const lampLit = { value: new THREE.Color(0, 0, 0) };

/**
 * An animal as clear as glass: light is caught where the eye looks along its skin, not through it, so each
 * layer is nearly nothing in the middle and bright at the edge.
 */
export function glass(o: {
  thick: number;
  rim: number;
  tint: [number, number, number];
  /** Light of its own at the edges. */
  own?: [number, number, number];
  depth?: boolean;
  /** Turned or bent in the vertex shader: may change `p`. */
  bend?: string;
  uniforms?: Record<string, THREE.IUniform>;
  head?: string;
}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...seaUniforms(), uLamp: lampLit, ...(o.uniforms ?? {}) },
    transparent: true,
    depthWrite: !!o.depth,
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN, vW, vP; uniform float uClock; ${o.head ?? ""}
      void main(){ vec3 p = position; vP = position; ${o.bend ?? ""}
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN, vW, vP; uniform vec3 uLamp; ${SEA_GLSL}
      void main(){ vec3 v = normalize(vW - cameraPosition); float c = abs(dot(normalize(vN), v)); float rim = pow(1.0 - c, 2.4);
        float a = ${o.thick.toFixed(3)} + ${o.rim.toFixed(3)} * rim;
        vec3 col = vec3(${o.tint.join(",")}) * uLamp * (0.25 + 1.1 * rim) + vec3(${(o.own ?? [0, 0, 0]).join(",")}) * rim;
        col += pow(max(0.0, dot(reflect(v, normalize(vN)), normalize(vec3(-0.45, 0.8, 0.4)))), 40.0) * uLamp * 0.5;
        gl_FragColor = vec4(throughSea(col, cameraPosition, vW), clamp(a, 0.0, 0.95)); }`,
  });
}

/**
 * Puts a see-through mesh into the depth picture after its glass is drawn, so the lens can focus on it.
 * (Written with the glass itself, it would hide the animal's own far side.)
 */
export function inDepth(m: THREE.Mesh) {
  const glassy = m.material as THREE.ShaderMaterial;
  const mat = glassy.clone();
  mat.uniforms = glassy.uniforms;
  mat.colorWrite = false;
  mat.depthWrite = true;
  const d = new THREE.Mesh(m.geometry, mat);
  d.renderOrder = 7;
  d.frustumCulled = false;
  m.add(d);
  return m;
}

/** Spreads a pair of flippers that the model holds flat against the body. Call the result after each beat. */
export function spread(
  body: THREE.Object3D,
  ends: { head: RegExp; tail: RegExp; roots: [RegExp, RegExp][] },
) {
  body.updateMatrixWorld(true);
  const find = (r: RegExp) => {
    let f: THREE.Object3D | null = null;
    body.traverse((o) => {
      if (!f && r.test(o.name)) f = o;
    });
    return f as THREE.Object3D | null;
  };
  const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const head = find(ends.head);
  const tail = find(ends.tail);
  if (!head || !tail) return () => {};
  const back = at(tail).sub(at(head)).normalize();
  const fins = ends.roots.flatMap(([r, t]) => {
    const root = find(r);
    const tip = find(t);
    if (!root || !tip || !root.parent) return [];
    const out = at(root).sub(at(head));
    out.addScaledVector(back, -out.dot(back)).setY(0).normalize();
    const want = back.clone().multiplyScalar(0.62).addScaledVector(out, 0.62);
    want.y -= 0.5;
    const turn = new THREE.Quaternion().setFromUnitVectors(
      at(tip).sub(at(root)).normalize(),
      want.normalize(),
    );
    const up = root.parent.getWorldQuaternion(new THREE.Quaternion());
    const fix = up.clone().invert().multiply(turn).multiply(up);
    return [{ root, fix, last: new THREE.Quaternion(0, 0, 0, 0) }];
  });
  return () => {
    for (const f of fins) {
      // (A beat that did not move the bone leaves it as we last set it.)
      if (f.root.quaternion.equals(f.last)) continue;
      f.root.quaternion.premultiply(f.fix);
      f.last.copy(f.root.quaternion);
    }
  };
}

/** A loaded animation playing by itself. */
export function play(file: GLTF, name?: RegExp) {
  const m = new THREE.AnimationMixer(file.scene);
  const c = file.animations.find((a) => !name || name.test(a.name)) ?? file.animations[0];
  if (c) m.clipAction(c).play();
  return m;
}
