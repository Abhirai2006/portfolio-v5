/**
 * Chapter 05 of the Sahara (V60), "Sense, decide, act": at noon a dung beetle rolls its ball in a
 * dead straight line. Ball-rolling dung beetles take their bearing from the sun (and at night from
 * the Milky Way); near noon, when the sun is overhead and no guide, they steer by the wind. Then they
 * push backwards, head down, without turning.
 *
 * "Dung beetle, scarabaeus sacer" by Erina eka syaharani (CC BY): its one clip pushes the ball in
 * place, so the beetle moves along the ground at the speed the ball turns (about 12 cm/s). Like the
 * jerboa it rolls in real time towards a point the scroll sets, and stops when the page stops.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { duneHeight } from "./dunes";

/** The roll: west to east across the flat, 60 cm. */
export const ROLL_FROM = new THREE.Vector2(-70.45, -24.0);
export const ROLL_TO = new THREE.Vector2(-69.85, -24.0);
const SPEED = 0.12;
/** The ball is about 4.5 cm across. */
const BALL = 0.045;

export type Beetle = { update: (g: number, dt: number, snap: boolean) => void };

export function buildBeetle(scene: THREE.Scene, gltf: GLTF): Beetle {
  const inner = gltf.scene;
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  // The model's ball is as wide as the whole model across x.
  inner.scale.multiplyScalar(BALL / size.x);
  inner.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(inner);
  const c = b2.getCenter(new THREE.Vector3());
  inner.position.sub(new THREE.Vector3(c.x, b2.min.y, c.z));
  inner.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
    }
  });
  const obj = new THREE.Group();
  obj.add(inner);
  scene.add(obj);
  const mixer = new THREE.AnimationMixer(inner);
  const act = mixer.clipAction(gltf.animations[0]);
  act.play();

  // The groove the ball presses into the sand behind it.
  const L = ROLL_FROM.distanceTo(ROLL_TO);
  const dir = ROLL_TO.clone().sub(ROLL_FROM).normalize();
  const groovePts = 40;
  const gpos = new Float32Array(groovePts * 2 * 3);
  const gidx: number[] = [];
  for (let i = 0; i < groovePts; i++) {
    const p = ROLL_FROM.clone().addScaledVector(dir, (i / (groovePts - 1)) * L);
    for (let k = 0; k < 2; k++) {
      const x = p.x - dir.y * (k - 0.5) * 0.02;
      const z = p.y + dir.x * (k - 0.5) * 0.02;
      gpos.set([x, duneHeight(x, z) + 0.0015, z], (i * 2 + k) * 3);
    }
    if (i < groovePts - 1) gidx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute("position", new THREE.BufferAttribute(gpos, 3));
  ggeo.setIndex(gidx);
  ggeo.computeVertexNormals();
  ggeo.setDrawRange(0, 0);
  const groove = new THREE.Mesh(
    ggeo,
    new THREE.MeshStandardMaterial({
      color: "#9c6a3e",
      roughness: 1,
      transparent: true,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  groove.frustumCulled = false;
  scene.add(groove);

  let at = 0; // 0..1 along the roll
  const place = () => {
    const p = ROLL_FROM.clone().addScaledVector(dir, at * L);
    obj.position.set(p.x, duneHeight(p.x, p.y) - 0.002, p.y);
    // The ball travels the model's +z way: turn +z along the roll.
    obj.rotation.y = Math.atan2(dir.x, dir.y);
    ggeo.setDrawRange(0, Math.floor(at * (groovePts - 1)) * 6);
  };
  place();

  return {
    update(g, dt, snap) {
      const u = g - 5;
      const target = THREE.MathUtils.clamp((u - 0.2) / 0.5, 0, 1);
      if (snap) {
        at = target;
      } else {
        const step = (SPEED * dt) / L;
        const d = target - at;
        at += Math.sign(d) * Math.min(Math.abs(d), step);
        // Pushes only while it moves; rests otherwise.
        act.timeScale = Math.abs(d) > 1e-4 ? Math.sign(d) : 0;
        if (g > 4.3 && g < 6.6) mixer.update(dt);
      }
      place();
    },
  };
}
