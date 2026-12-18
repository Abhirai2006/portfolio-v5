/**
 * Chapter 08 of the Sahara (V68), "Built from what's around": the ruins of the old ksar of Kenadsa, a
 * fortified village of stone and earth in the Algerian Sahara. A photogrammetry scan by mtamali
 * (CC BY 4.0), slimmed for the web with its stray sky-coloured texels painted out (F53). It stands
 * beyond the oasis, west of the pool, with its face to the walk (east): the sun sets behind it, and the
 * walk never passes behind it, where the scan has no photographed side. The sand rises to meet its
 * bottom edge (the bed in dunes.ts), so it sits in the sand rather than on it (V70).
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GLSL_HEIGHT, KSAR, KSAR_Y } from "./dunes";

/** The scanned brick wall's outward normal, measured from the scan's faces (scan axes): used to level it. */
const SCAN_FACE = new THREE.Vector3(-0.824, 0.076, 0.561).normalize();
/** The side the scan was photographed from, where the ruin shows its full length (scan axes). */
const SCAN_FRONT = new THREE.Vector3(-1, 0, 0);
/** Towards chapter 08's camera, so the walk sees the face the scan was taken from. */
const TO_WALK = new THREE.Vector3(50, 0, 0.5).normalize();
/** The scan's bottom-edge plane over its centre, above the bottom of its exact bounds (measured). */
const EDGE_ABOVE_BOTTOM = 0.929;

function ruinMaterial(map: THREE.Texture | null) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.96, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vWP;\n${GLSL_HEIGHT}`)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
{
  // The scan's colours run hot (a bright noon survey): calm them to the evening's earth.
  float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.78) * 0.9;
  // Where the scanned ground meets the dunes, it becomes the dunes' own sand.
  vec3 sand = vec3(0.665, 0.323, 0.120);
  float above = vWP.y - duneHeight(vWP.xz);
  diffuseColor.rgb = mix(sand, diffuseColor.rgb, smoothstep(0.0, 1.0, above));
}`,
      );
  };
  return mat;
}

export function buildKsar(scene: THREE.Scene, gltf: GLTF) {
  const root = gltf.scene;
  // Level the wall (the scan stood about 4 degrees off plumb), then turn its face to the walk.
  const faceH = new THREE.Vector3(SCAN_FACE.x, 0, SCAN_FACE.z).normalize();
  const level = new THREE.Quaternion().setFromUnitVectors(SCAN_FACE, faceH);
  const turn = new THREE.Quaternion().setFromUnitVectors(SCAN_FRONT, TO_WALK);
  root.quaternion.copy(turn).multiply(level);
  root.updateMatrixWorld(true);
  // Exact bounds (precise): the quick box of a turned model is larger than the model, and placing by
  // it left the ruin hanging above the sand.
  const box = new THREE.Box3().setFromObject(root, true);
  const c = box.getCenter(new THREE.Vector3());
  root.position.set(KSAR.x - c.x, KSAR_Y - EDGE_ABOVE_BOTTOM - box.min.y, KSAR.z - c.z);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const old = m.material as THREE.MeshStandardMaterial;
    m.material = ruinMaterial(old.map);
    old.dispose();
    m.castShadow = true;
    m.receiveShadow = true;
  });
  root.userData.keep = true;
  scene.add(root);
  return root;
}
