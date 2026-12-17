/**
 * Chapter 03 of the Sahara (V60), "Who leaves the trail": a line of dromedaries walking up a long corridor
 * between two dunes in the morning, each leaving its footprints in the one track, and one drifting off
 * the line (the Churn project finds the customers who are about to leave).
 *
 * "Dromedary" by planeta-elefante (CC BY), its walk clip (the second; checked by eye, as the clips
 * are unnamed). Camels walk at about 1.1 m/s, a stride every 1.2 s. They are in the scene from the
 * first frame; their walk starts when the chapter comes near and resets only when it is out of view.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { duneHeight } from "./dunes";

const WALK_CLIP = 1;
const SPEED = 1.1; // m/s
const COUNT = 5;
const GAP = 3.6; // metres between camels
/** The track up a long corridor between two dunes, south to north. */
const LINE_X = 66;
const START_Z = 70;
/** Which camel strays, and where it starts to (it bends west, up the far slope). */
const STRAY = 3;
const STRAY_FROM_Z = 62;

const ground = (x: number, z: number, y = 0) => new THREE.Vector3(x, duneHeight(x, z) + y, z);

/** Where a camel is after walking `s` metres (north along the line; the stray bends west). */
function pathAt(i: number, s: number) {
  const z = START_Z + i * GAP - s;
  let x = LINE_X + Math.sin(z * 0.07) * 0.6;
  if (i === STRAY && z < STRAY_FROM_Z) {
    const k = Math.min(1.6, (STRAY_FROM_Z - z) / 22);
    x -= 12 * Math.pow(k, 1.5);
  }
  return new THREE.Vector2(x, z);
}

export type Caravan = {
  update: (g: number, dt: number, snap: boolean) => void;
  /** The straying camel (for the label). */
  stray: THREE.Object3D;
};

export function buildCaravan(scene: THREE.Scene, camel: GLTF): Caravan {
  // Fit: a dromedary stands about 2.1 m to the top of the hump.
  const proto = camel.scene;
  const box = new THREE.Box3().setFromObject(proto);
  const k = 2.1 / box.getSize(new THREE.Vector3()).y;
  const clip = camel.animations[WALK_CLIP];

  const camels: { obj: THREE.Group; mixer: THREE.AnimationMixer }[] = [];
  for (let i = 0; i < COUNT; i++) {
    const inner = cloneSkinned(proto);
    inner.scale.multiplyScalar(k);
    inner.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(inner);
    inner.position.y -= b.min.y;
    inner.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.roughness = 0.9;
        mat.metalness = 0;
      }
    });
    const obj = new THREE.Group();
    obj.add(inner);
    scene.add(obj);
    const mixer = new THREE.AnimationMixer(inner);
    const act = mixer.clipAction(clip);
    act.play();
    // Out of step with each other, as real camels are.
    act.time = (i * 0.37) % clip.duration;
    camels.push({ obj, mixer });
  }

  // Footprints: round, about 18 cm, two rows a stride apart; the stray's bend away from the rest.
  const STEP = 0.9;
  const LEN = 70;
  const perCamel = Math.floor(LEN / STEP) * 2;
  const disc = new THREE.CircleGeometry(0.11, 10);
  disc.rotateX(-Math.PI / 2);
  const prints = new THREE.InstancedMesh(
    disc,
    new THREE.MeshStandardMaterial({
      color: "#5e3519",
      roughness: 1,
      transparent: true,
      opacity: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    COUNT * perCamel,
  );
  prints.receiveShadow = true;
  const printS: number[] = [];
  const m4 = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let i = 0; i < COUNT; i++) {
    for (let j = 0; j < perCamel / 2; j++) {
      // Prints laid behind where each camel starts too: the caravan has been walking for a while.
      const s = -20 + j * STEP;
      const p = pathAt(i, s);
      const q = pathAt(i, s + 0.1);
      const fwd = new THREE.Vector2(q.x - p.x, q.y - p.y).normalize();
      for (const side of [-1, 1]) {
        const x = p.x - fwd.y * side * 0.32 + fwd.x * (side > 0 ? 0.45 : 0);
        const z = p.y + fwd.x * side * 0.32 + fwd.y * (side > 0 ? 0.45 : 0);
        const e = 0.2;
        const nrm = new THREE.Vector3(
          duneHeight(x - e, z) - duneHeight(x + e, z),
          2 * e,
          duneHeight(x, z - e) - duneHeight(x, z + e),
        ).normalize();
        m4.compose(
          ground(x, z, 0.004),
          new THREE.Quaternion().setFromUnitVectors(up, nrm),
          new THREE.Vector3(1, 1, 1),
        );
        prints.setMatrixAt(n, m4);
        printS[n] = s;
        n++;
      }
    }
  }
  prints.count = n;
  scene.add(prints);
  const stored = Array.from({ length: n }, (_, i) => {
    const m = new THREE.Matrix4();
    prints.getMatrixAt(i, m);
    return m;
  });
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  // The walk's own clock: runs while the chapter is near, resets while it is far out of view.
  let walked = 0;
  const place = () => {
    for (let i = 0; i < COUNT; i++) {
      const c = camels[i];
      const p = pathAt(i, walked);
      const q = pathAt(i, walked + 0.5);
      c.obj.position.copy(ground(p.x, p.y, -0.02));
      // The model faces +z; turn it along the way it walks.
      c.obj.rotation.y = Math.atan2(q.x - p.x, q.y - p.y);
    }
    for (let idx = 0; idx < n; idx++)
      prints.setMatrixAt(idx, printS[idx] <= walked - 0.6 ? stored[idx] : hidden);
    prints.instanceMatrix.needsUpdate = true;
  };
  place();

  return {
    stray: camels[STRAY].obj,
    update(g, dt, snap) {
      const near = g > 2.55 && g < 4.3;
      if (!near) {
        if (walked !== 0 && (g < 2.3 || g > 4.6)) {
          walked = 0;
          place();
        }
        return;
      }
      // They have been walking a while when the camera finds them.
      if (snap) walked = 12 + Math.max(0, g - 2.55) * 14;
      else if (walked === 0) walked = 12;
      walked += dt * SPEED;
      for (const c of camels) c.mixer.update(dt);
      place();
    },
  };
}
