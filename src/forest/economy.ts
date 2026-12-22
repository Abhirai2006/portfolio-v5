/**
 * Keeping the forest light enough to run (V73). Four savings nobody can see:
 *
 *   thinned   a scanned plant repeated a hundred times, metres from the lens, does not need every
 *             triangle of the scan: the copies share its points and textures with fewer triangles
 *   patches   a thousand copies in one mesh are all drawn if any is in view: split over the ground,
 *             only the patches in view are, and those far off with a simpler shape
 *   offMirror low plants well away from the lens are left out of the stream's mirror image: the banks
 *             and the ripples hide them there
 *   cullTiny  a thing smaller than about a pixel is not drawn (an ant seen from the treetops). It is
 *             in its place all the time; it is only drawn once there is something to see
 */
import * as THREE from "three";
// @ts-expect-error three ships this module without types
import { MeshoptSimplifier as Simplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

const MeshoptSimplifier = Simplifier as {
  ready: Promise<void>;
  supported: boolean;
  simplify(
    index: Uint32Array,
    xyz: Float32Array,
    stride: number,
    target: number,
    error: number,
  ): [Uint32Array, number];
};

export const simplifierReady: Promise<void> = MeshoptSimplifier.ready;

const done = new Map<string, THREE.BufferGeometry>();
/** The same geometry with about `ratio` of its triangles (points and textures shared). Await `simplifierReady` first. */
export function thinned(
  geo: THREE.BufferGeometry,
  ratio: number,
  error = 0.014,
): THREE.BufferGeometry {
  if (!geo.index || !MeshoptSimplifier.supported) return geo;
  const key = `${geo.uuid}:${ratio}:${error}`;
  const had = done.get(key);
  if (had) return had;
  const p = geo.getAttribute("position");
  const xyz = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) xyz.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
  const target = Math.max(3, Math.floor((geo.index.count * ratio) / 3) * 3);
  const [index] = MeshoptSimplifier.simplify(
    new Uint32Array(geo.index.array),
    xyz,
    3,
    target,
    error,
  );
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) out.setAttribute(name, a);
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.boundingBox = geo.boundingBox;
  out.boundingSphere = geo.boundingSphere;
  done.set(key, out);
  return out;
}

type Patch = { inst: THREE.InstancedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry };
/**
 * Split every instanced mesh marked `userData.patch` (its patch size in metres) into patches over the
 * ground. `userData.farGeo` is the simpler shape for patches more than 28 m off. Call it once the
 * copies stand in their final places (those scaled to nothing are dropped), then the result each frame.
 */
export function patches(scene: THREE.Scene) {
  const all: Patch[] = [];
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const marked = scene.children.filter(
    (o) => (o as THREE.InstancedMesh).isInstancedMesh && o.userData.patch,
  ) as THREE.InstancedMesh[];
  for (const src of marked) {
    const cell = src.userData.patch as number;
    const groups = new Map<string, number[]>();
    for (let i = 0; i < src.count; i++) {
      src.getMatrixAt(i, m);
      if (m.getMaxScaleOnAxis() < 1e-6) continue;
      const key = `${Math.floor(m.elements[12] / cell)},${Math.floor(m.elements[14] / cell)}`;
      const g = groups.get(key);
      if (g) g.push(i);
      else groups.set(key, [i]);
    }
    for (const of of groups.values()) {
      const inst = new THREE.InstancedMesh(src.geometry, src.material, of.length);
      of.forEach((from, i) => {
        src.getMatrixAt(from, m);
        inst.setMatrixAt(i, m);
        if (src.instanceColor) {
          src.getColorAt(from, c);
          inst.setColorAt(i, c);
        }
      });
      inst.castShadow = src.castShadow;
      inst.receiveShadow = src.receiveShadow;
      inst.renderOrder = src.renderOrder;
      Object.assign(inst.userData, src.userData);
      inst.computeBoundingSphere();
      scene.add(inst);
      const far = src.userData.farGeo as THREE.BufferGeometry | undefined;
      if (far) all.push({ inst, near: src.geometry, far });
    }
    scene.remove(src);
    src.dispose();
  }
  return (camera: THREE.PerspectiveCamera) => {
    for (const { inst, near, far } of all) {
      const s = inst.boundingSphere!;
      inst.geometry = camera.position.distanceTo(s.center) - s.radius > 28 ? far : near;
    }
  };
}

type Item = { o: THREE.Object3D; size: number; fixed: THREE.Sphere | null };
/** Call once everything stands in its place; then call the result every frame with the camera. */
export function cullTiny(scene: THREE.Scene) {
  const items: Item[] = [];
  const m = new THREE.Matrix4();
  const box = new THREE.Box3();
  scene.updateMatrixWorld(true);
  for (const o of scene.children) {
    if (!o.visible || o.userData.ownVisibility || o.userData.water || o.renderOrder !== 0) continue;
    const inst = o as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      if (!inst.geometry.boundingSphere) inst.geometry.computeBoundingSphere();
      let s = 0;
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, m);
        s = Math.max(s, m.getMaxScaleOnAxis());
      }
      // Copies that move (the ants) get a new sphere each frame from their own code, or a wide one here.
      inst.computeBoundingSphere();
      const sphere = inst.boundingSphere!.clone().applyMatrix4(inst.matrixWorld);
      sphere.radius += 1;
      items.push({ o, size: s * inst.geometry.boundingSphere!.radius, fixed: sphere });
    } else if ((o as THREE.Group).isGroup && o.position.lengthSq() > 0) {
      box.setFromObject(o);
      if (box.isEmpty()) continue;
      const far = Math.max(box.max.distanceTo(o.position), box.min.distanceTo(o.position));
      items.push({ o, size: far, fixed: null });
    }
  }
  const at = new THREE.Vector3();
  return (camera: THREE.PerspectiveCamera) => {
    // The angle of about two thirds of a pixel on a screen 1000 pixels high.
    const limit = (THREE.MathUtils.degToRad(camera.fov) / 1000) * 0.66;
    for (const { o, size, fixed } of items) {
      const d = fixed
        ? camera.position.distanceTo(fixed.center) - fixed.radius
        : camera.position.distanceTo(at.copy(o.position)) - size;
      o.visible = d <= 0 || size / d > limit;
    }
  };
}

/** Wraps a planar mirror so that low things more than `reach` metres from the lens are not in its image. */
export function offMirror(scene: THREE.Scene, mirror: THREE.Object3D, reach: number, low = 4.5) {
  const items: { o: THREE.Object3D; s: THREE.Sphere }[] = [];
  const box = new THREE.Box3();
  for (const o of scene.children) {
    // The waterfall and the plants on it are left out until the lens is on its way there.
    if (o.userData.farMirror) {
      const s = box.setFromObject(o).getBoundingSphere(new THREE.Sphere());
      s.radius -= 12;
      items.push({ o, s });
      continue;
    }
    if (o === mirror || o.userData.water || o.renderOrder !== 0) continue;
    const inst = o as THREE.InstancedMesh;
    if (inst.isInstancedMesh ? !o.userData.patch : !(o as THREE.Group).isGroup) continue;
    box.setFromObject(o);
    if (box.isEmpty() || box.max.y > low) continue;
    items.push({ o, s: box.getBoundingSphere(new THREE.Sphere()) });
  }
  const render = mirror.onBeforeRender;
  mirror.onBeforeRender = function (renderer, sc, camera, ...rest) {
    const hidden = items.filter(
      ({ o, s }) => o.visible && camera.position.distanceTo(s.center) - s.radius > reach,
    );
    for (const { o } of hidden) o.visible = false;
    render.call(this, renderer, sc, camera, ...rest);
    for (const { o } of hidden) o.visible = true;
  };
}
