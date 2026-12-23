/**
 * 02: a snow leopard, out at night (V88). An idling big cat (MotionStreamStudios, CC BY) wearing a snow
 * leopard's coat made for it: smoke-grey, open rosettes, a thick tail as long as the body.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { growCoat } from "./fur";

/** Metres to one unit of the file: about 60 cm at the shoulder. */
const SIZE = 0.0069;

export function buildLeopard(file: GLTF, lite: boolean) {
  const root = new THREE.Group();
  root.add(file.scene);
  root.scale.setScalar(SIZE);
  let skin: THREE.SkinnedMesh | null = null;
  const bones: Record<string, THREE.Object3D> = {};
  file.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skin = o as THREE.SkinnedMesh;
    bones[o.name] = o;
  });
  const bone = (part: string) => Object.entries(bones).find(([n]) => n.includes(part))?.[1];
  const cat = skin as unknown as THREE.SkinnedMesh;
  const mat = cat.material as THREE.MeshStandardMaterial;
  mat.color.setRGB(0.8, 0.94, 1.02);
  mat.metalness = 0;
  mat.roughness = 0.93;
  cat.castShadow = cat.receiveShadow = true;
  cat.frustumCulled = false;
  growCoat(cat, {
    length: 4.6,
    layers: lite ? 6 : 11,
    // Long under the belly and on the tail, short on the face and the feet.
    where:
      "(0.42 + 0.3 * smoothstep(70.0, 45.0, p.y) + 0.75 * smoothstep(-58.0, -72.0, p.z)) * smoothstep(3.0, 26.0, p.y + 40.0 * smoothstep(-66.0, -78.0, p.z)) * (1.0 - 0.8 * smoothstep(82.0, 98.0, p.z))",
    comb: "vec2((p.y + p.x) * 1.9, (p.z + p.x * 0.4) * 0.55)",
    hang: 0.4,
    key: "leopard",
  });
  const mixer = new THREE.AnimationMixer(file.scene);
  const clip = file.animations[0];
  if (clip) mixer.clipAction(clip).play();
  const tail = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => bone(`c_tail_0${i}`));
  const head = bone("c_head_00");
  const neck = bone("c_neck_01");
  const jaw = bone("c_jaw_00");
  const shut = jaw?.quaternion.clone();
  return {
    root,
    /** `look`: how far it has turned its head to us, 0..1. */
    update(dt: number, look: number) {
      mixer.update(dt);
      // (Set after the clip each frame: a tiger's head is bigger and its tail thinner than this cat's.)
      tail.forEach((b, i) => b?.scale.setScalar(i === 0 ? 1.55 : i < 6 ? 1.04 : 0.94));
      head?.scale.setScalar(0.84);
      neck?.rotateY(look * 0.32);
      head?.rotateY(look * 0.38);
      if (jaw && shut) jaw.quaternion.slerp(shut, 0);
    },
  };
}
