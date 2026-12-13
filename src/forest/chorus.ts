/**
 * Chapter 04 (DECISIONS V23): MUSE Students Voice as a chorus of tree frogs. One frog calls first;
 * as the chapter goes on, the others join one by one, until the whole hollow is calling: one voice,
 * then many backing it (a complaint becomes official once enough verified students back it).
 *
 * As in life: tree frogs sit on broad leaves above wet ground; a call is a burst of short notes (~4 per
 * second for about a second), each note inflating the throat's vocal sac to roughly the size of the
 * head and letting it fall back; the flanks pump as air is pushed back and forth. The frog is a CC0
 * photo scan (Schlegel's green tree frog, ffish.asia / floraZia.com), posed in its own sitting frame.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { rng } from "./physics";

type Frog = {
  root: THREE.Object3D;
  sac: THREE.Mesh;
  joinAt: number;
  offset: number;
  rate: number;
};

export function buildChorus(
  scene: THREE.Scene,
  frogG: GLTF,
  calG: GLTF,
  opts: { center: THREE.Vector3; count: number },
) {
  const rand = rng(404);
  const { center, count } = opts;

  // Broad Calathea leaves around the hollow (each variant re-centred on its own footprint).
  calG.scene.updateMatrixWorld(true);
  const plants = [...calG.scene.children].map((node) => {
    const box = new THREE.Box3().setFromObject(node);
    const c = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    const inner = node.clone(true);
    inner.position.x -= c.x;
    inner.position.z -= c.z;
    inner.position.y -= box.min.y;
    holder.add(inner);
    holder.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map) {
        mat.alphaTest = Math.max(mat.alphaTest, 0.45);
        mat.side = THREE.DoubleSide;
      }
    });
    return holder;
  });

  // A darker, wet patch of ground: the hollow they call over.
  {
    const g = new THREE.CircleGeometry(0.75, 48);
    g.rotateX(-Math.PI / 2);
    const wet = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({
        color: 0x1a140c,
        roughness: 0.15,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    wet.position.copy(center).setY(0.003);
    wet.renderOrder = 1;
    scene.add(wet);
  }

  const frogs: Frog[] = [];
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  // The frog's head faces −X; it is posed in a sitting frame of its own animation.
  const clip = frogG.animations[0];
  for (let i = 0; i < count; i++) {
    // A loose arc facing the camera side (+Z), the first caller nearest the front.
    const a =
      -Math.PI * 0.85 + (i / Math.max(1, count - 1)) * Math.PI * 0.7 + (rand() - 0.5) * 0.15;
    const r = i === 0 ? 0.05 : 0.3 + rand() * 0.3;
    // The three big Calathea variants only (the small ones are seedlings).
    const plant = plants[Math.floor(rand() * Math.min(3, plants.length))].clone(true);
    // The arc lies behind the hollow (−Z), the first caller in front of it, nearest the camera.
    plant.position.set(
      center.x + Math.cos(a) * r,
      0,
      center.z + Math.sin(a) * r * 0.8 + (i === 0 ? 0.12 : 0),
    );
    plant.scale.setScalar(0.85 + rand() * 0.3);
    plant.rotation.y = rand() * Math.PI * 2;
    scene.add(plant);
    plant.updateMatrixWorld(true);

    // A perch: the highest nearly level spot on the plant's leaves.
    let best: THREE.Intersection | null = null;
    for (let gx = -4; gx <= 4; gx++)
      for (let gz = -4; gz <= 4; gz++) {
        ray.set(
          new THREE.Vector3(plant.position.x + gx * 0.035, 2, plant.position.z + gz * 0.035),
          down,
        );
        const hit = ray.intersectObject(plant, true)[0];
        if (!hit || !hit.face || hit.point.y < 0.12) continue;
        const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (Math.abs(n.y) < 0.85) continue;
        if (!best || hit.point.y > best.point.y) best = hit;
      }
    const perch = best ? best.point.clone() : plant.position.clone().setY(0.25);

    const frog = cloneSkinned(frogG.scene);
    const mixer = new THREE.AnimationMixer(frog);
    const act = mixer.clipAction(clip);
    act.play();
    act.paused = true;
    act.time = 6 + rand() * 0.4; // a sitting frame
    mixer.update(0);
    frog.updateMatrixWorld(true);
    // A 4–5 cm tree frog, standing on the perch by its lowest point.
    const box = new THREE.Box3().setFromObject(frog);
    const len = box.max.x - box.min.x;
    const k = (0.04 + rand() * 0.012) / len;
    const holder = new THREE.Group();
    frog.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    holder.add(frog);
    holder.scale.setScalar(k);
    holder.position.copy(perch);
    // Face the front of the hollow (+Z) with some variety; the head is −X.
    holder.rotation.y =
      -Math.PI / 2 + (rand() - 0.5) * 0.9 + Math.atan2(perch.x - center.x, 1.2) * 0.6;
    frog.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.roughness = Math.min(mat.roughness ?? 0.5, 0.35); // moist skin
    });
    scene.add(holder);

    // The vocal sac: under the chin, pale and thin-skinned.
    const chin = new THREE.Vector3(
      box.min.x + len * 0.16 - (box.min.x + box.max.x) / 2,
      (box.max.y - box.min.y) * 0.28,
      0,
    );
    const sac = new THREE.Mesh(
      new THREE.SphereGeometry(len * 0.13, 20, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0xf2efc6,
        roughness: 0.2,
        transmission: 0.35,
        thickness: 0.002,
        clearcoat: 0.6,
      }),
    );
    sac.position.copy(chin);
    sac.scale.setScalar(0.001);
    holder.add(sac);
    frogs.push({
      root: holder,
      sac,
      joinAt: i === 0 ? 0.25 : 0.42 + ((i - 1) / Math.max(1, count - 2)) * 0.35,
      offset: rand() * 3,
      rate: 3.6 + rand() * 1.2,
    });
  }

  const firstPos = frogs[0].root.position.clone().add(new THREE.Vector3(0, 0.02, 0));

  // Each note's start (frog index, −1..1 across the arc), for the sound to call in time with the sacs.
  const was = frogs.map(() => 0);
  const notes: number[] = [];

  /** u: chapter progress decides who is calling; time drives the calls themselves. */
  function update(_dt: number, time: number, u: number) {
    for (const [i, f] of frogs.entries()) {
      let inflate = 0;
      if (u >= f.joinAt) {
        // Bursts of ~1 s every ~2.6 s; inside a burst, notes at ~4 per second.
        const cyc = (time + f.offset) % 2.6;
        if (cyc < 1.1) inflate = Math.sin(Math.min(1, ((cyc * f.rate) % 1) / 0.55) * Math.PI);
      }
      if (inflate > 0.05 && was[i] <= 0.05)
        notes.push(frogs.length > 1 ? (i / (frogs.length - 1)) * 2 - 1 : 0);
      was[i] = inflate;
      const sc = 0.15 + 0.85 * inflate;
      f.sac.visible = inflate > 0.02;
      // The sac swells more sideways and downwards than forwards.
      f.sac.scale.set(sc * 0.9, sc * 0.85, sc * 1.15);
      // The flanks pump in time with the sac.
      f.root.children[0].scale.set(1, 1 - inflate * 0.03, 1 + inflate * 0.04);
    }
  }
  update(0, 0, 0);
  notes.length = 0;
  /** The notes begun since the last call (each one's place across the arc, −1..1). */
  const takeNotes = () => notes.splice(0, notes.length);
  return { update, firstPos, takeNotes };
}
