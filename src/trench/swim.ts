/** Swimming (V83, V98): a wave runs down the body and grows to the tail, as in real fish; many at once. */
import * as THREE from "three";
import { rng } from "@/forest/physics";

/** GLSL for a swimming body lying along x with its head at +x, L long: bends `p` and turns `n`. */
export const SWIM_GLSL = /* glsl */ `
void swim(inout vec3 p, inout vec3 n, float L, float amp, float phase){
  float s = 0.5 - p.x / L; float env = 0.12 + s * s * 0.95; float a = s * 5.2 - phase;
  p.z += amp * L * env * sin(a);
  float slope = -(amp * (1.9 * s * sin(a) + env * 5.2 * cos(a))); // d(z)/d(-x/L)
  n = normalize(vec3(n.x + slope * n.z, n.y, n.z - slope * n.x));
}`;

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
  scene: THREE.Object3D,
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
