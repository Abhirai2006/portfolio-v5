/** The meshes of a loaded model, each with its place baked in, ready to be instanced or reshaped. */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

export function parts(g: GLTF) {
  const out: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    // (Packed numbers cannot hold metres: unpack before moving.)
    for (const k of ["position", "normal"]) {
      const a = geo.attributes[k] as THREE.BufferAttribute | undefined;
      if (!a) continue;
      const f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
      geo.setAttribute(k, new THREE.BufferAttribute(f, 3));
    }
    geo.applyMatrix4(m.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    out.push({ geo, mat: m.material as THREE.MeshStandardMaterial });
  });
  return out;
}
