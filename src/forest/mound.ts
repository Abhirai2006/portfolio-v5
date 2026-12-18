/**
 * Chapter 08 · the mound (DECISIONS V58). A photogrammetry scan of an earth mound ("Termite Mound" by
 * Chaitanya Krishnan, CC BY 4.0; the author is not sure whether termites or ants built it, so the
 * caption does not say). Built by insects from the soil around them, grain by grain: the chapter's
 * picture for Ittige, which makes paving blocks from what would be thrown away.
 *
 * The scan stands on a patch of its own lawn and its far side has holes (the photos were all taken
 * from one side), so here: the lawn is cut away, the foot is sunk into this forest's floor, and the
 * mound is turned so its whole side faces the camera.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

export type MoundOpts = {
  /** Where its foot stands (y is ignored: it stands on the ground). */
  at: THREE.Vector3;
  /** Where it is seen from: its scanned (whole) side is turned this way. */
  faceTo: THREE.Vector3;
  /** Height above the ground (m), after the foot is sunk. */
  height: number;
};

/** In the scan's own frame: the photographed side faces +z; the lawn is the lowest part. */
const LAWN = 0.26; // fraction of the scan's height that is lawn and the mound's buried foot

export function buildMound(scene: THREE.Scene, g: GLTF, opts: MoundOpts) {
  const src = g.scene;
  src.updateMatrixWorld(true);
  let mesh: THREE.Mesh | null = null;
  src.traverse((o) => {
    if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh;
  });
  if (!mesh) throw new Error("mound: no mesh");
  const m = mesh as THREE.Mesh;
  // The file stores positions and UVs as compressed integers: copy them out as plain floats before
  // moving them (transforming them in place would wrap the numbers).
  const srcGeo = m.geometry;
  const geo = new THREE.BufferGeometry();
  for (const name of ["position", "uv"]) {
    const at = srcGeo.getAttribute(name);
    if (!at) continue;
    const out = new Float32Array(at.count * at.itemSize);
    for (let i = 0; i < at.count; i++)
      for (let k = 0; k < at.itemSize; k++) out[i * at.itemSize + k] = at.getComponent(i, k);
    geo.setAttribute(name, new THREE.BufferAttribute(out, at.itemSize));
  }
  geo.setIndex(Array.from(srcGeo.index!.array));
  geo.applyMatrix4(m.matrixWorld);
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const H = box.max.y - box.min.y;
  const cut = box.min.y + LAWN * H;
  // Keep the triangles above the lawn.
  const pos = geo.getAttribute("position");
  const idx = geo.index!;
  const keep: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t);
    const b = idx.getX(t + 1);
    const c = idx.getX(t + 2);
    const y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    if (y > cut) keep.push(a, b, c);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  const kept = geo.boundingBox!;
  const center = kept.getCenter(new THREE.Vector3());
  // Foot at the origin, a little below the cut so the edge is underground.
  geo.translate(-center.x, -(cut + 0.04 * H), -center.z);
  const s = opts.height / (kept.max.y - (cut + 0.04 * H));
  geo.scale(s, s, s);
  geo.computeVertexNormals();

  const old = m.material as THREE.MeshStandardMaterial;
  // The scan's colour already holds its own light; keep it rough and unlit-looking only by roughness.
  const mat = new THREE.MeshStandardMaterial({
    map: old.map,
    // The scan was shot at sunrise, its colours bright and warm; tone it down into the forest's shade.
    color: 0xa08f78,
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  // The scan's orange is the colour of dry earth in full sun; in the forest's shade, wet soil is duller.
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      { float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.5) * vec3(0.92, 0.9, 0.86); }`,
    );
  };
  const mound = new THREE.Mesh(geo, mat);
  mound.castShadow = true;
  mound.receiveShadow = true;
  mound.position.set(opts.at.x, 0, opts.at.z);
  // Turn its +z (the photographed side) towards the viewer.
  mound.rotation.y = Math.atan2(opts.faceTo.x - opts.at.x, opts.faceTo.z - opts.at.z);
  mound.userData.keep = true;
  scene.add(mound);
  const radius = Math.max(kept.max.x - kept.min.x, kept.max.z - kept.min.z) * 0.5 * s;
  return { mound, radius, height: opts.height };
}
