/**
 * 01: a flatback turtle (model by DigitalLife3D, CC BY), the sea turtle that nests only in Australia.
 * It has come up for a breath and glides back down. The model has a full skeleton but no swimming clip,
 * so its strokes are worked out here: both front flippers beat together like wings, a slow stroke and a
 * long glide; the back ones only steer.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { smooth } from "@/forest/physics";
import { AT } from "./journey";

type Rest = { bone: THREE.Object3D; local: THREE.Quaternion; parent: THREE.Quaternion };

export function buildTurtle(scene: THREE.Scene, file: GLTF) {
  const rig = file.scene;
  const group = new THREE.Group();
  rig.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rig, true);
  const mid = box.getCenter(new THREE.Vector3());
  // The model faces +z; its shell's middle becomes the group's middle.
  rig.position.set(-mid.x, -0.14, 0);
  group.add(rig);
  scene.add(group);
  rig.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    mat.metalness = 0;
    if (mat.name !== "eye.003") mat.roughness = Math.max(mat.roughness, 0.55);
  });
  rig.updateMatrixWorld(true);
  const rest = new Map<string, Rest>();
  rig.traverse((o) => {
    if (!/_body_rig/.test(o.name)) return;
    rest.set(o.name.replace(/\.?_body_rig.*/, ""), {
      bone: o,
      local: o.quaternion.clone(),
      parent: o.parent!.getWorldQuaternion(new THREE.Quaternion()),
    });
  });
  const inv = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const e = new THREE.Euler();
  /** Turn a bone about the turtle's own axes: x pitch, y yaw, z roll (its head is at +z). */
  const pose = (name: string, x: number, y: number, z: number) => {
    const r = rest.get(name);
    if (!r) return;
    turn.setFromEuler(e.set(x, y, z, "ZYX"));
    inv.copy(r.parent).invert();
    r.bone.quaternion.copy(inv).multiply(turn).multiply(r.parent).multiply(r.local);
  };

  const way = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(6.4, -0.42, -23.5),
      new THREE.Vector3(5.7, -1.2, -21.2),
      new THREE.Vector3(4.2, -2.7, -17.8),
      AT.turtle.clone(),
      new THREE.Vector3(0.6, -4.0, -13.6),
      new THREE.Vector3(-1.4, -2.6, -14.6),
      new THREE.Vector3(-6, -2.0, -18.5),
    ],
    false,
    "catmullrom",
    0.5,
  );
  const length = way.getLength();
  // How far along the way (0..1) the middle of the chapter's shot is.
  let half = 0;
  for (let i = 0, best = 9; i <= 200; i++) {
    const d = way.getPointAt(i / 200).distanceTo(AT.turtle);
    if (d < best) {
      best = d;
      half = i / 200;
    }
  }
  const at = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const look = new THREE.Vector3();
  let stay = 0;
  let last = -1;
  let phase = 0;
  return {
    group,
    update(p: number, dt: number, t: number) {
      group.visible = p > 0.3 && p < 3;
      if (!group.visible) return;
      // Scrolling carries it along its way; when the scroll rests it still glides on, slower and slower.
      if (Math.abs(p - last) > 1e-3) stay *= Math.exp(-dt * 2);
      else stay += dt;
      last = p;
      const u =
        (half - 0.5 / length) * smooth((p - 0.55) / 0.98) +
        (0.5 / length) * THREE.MathUtils.clamp((p - 1.5) / 0.5, 0, 1) +
        (1 - half) * smooth((p - 1.93) / 0.8);
      const s = THREE.MathUtils.clamp(u + (0.9 * (1 - Math.exp(-stay / 9))) / length, 0, 0.995);
      way.getPointAt(s, at);
      way.getTangentAt(s, dir);
      at.y += Math.sin(t * 0.8) * 0.03;
      group.position.copy(at);
      look.copy(at).add(dir);
      group.up.set(0, 1, 0);
      group.lookAt(look);
      group.rotateZ(Math.sin(t * 0.42) * 0.07 + 0.06);
      // A stroke about every three seconds, then a glide.
      phase += dt * (1.5 + 0.5 * Math.sin(t * 0.35));
      const beat = Math.sin(phase);
      const force = 0.55 + 0.45 * Math.sin(t * 0.35);
      const lag = Math.sin(phase - 0.7);
      const lag2 = Math.sin(phase - 1.3);
      for (const [side, k] of [
        ["L", 1],
        ["R", -1],
      ] as const) {
        const up = beat * 0.5 * force + 0.06;
        // (Down with the front edge low, up with it high: that is what pushes the turtle on.)
        const twist = -Math.cos(phase) * 0.32 * force;
        pose(`shoulder_${side}`, twist * 0.5, k * (side === "L" ? 0.34 : -0.02), k * up);
        pose(`ulna_${side}`, twist * 0.6, 0, k * lag * 0.2 * force);
        pose(`wrist_${side}`, twist * 0.4, 0, k * lag2 * 0.2 * force);
        pose(side === "L" ? "hand_L" : "hand_R", 0, 0, k * lag2 * 0.14 * force);
        pose(
          `thigh_${side}`,
          0.1 + lag2 * 0.05,
          k * Math.sin(t * 0.5) * 0.08,
          k * (0.05 + lag * 0.05),
        );
        pose(`ankle_${side}`, lag2 * 0.08, 0, 0);
      }
      pose("neckBase", -0.05 + Math.sin(t * 0.45) * 0.05, Math.sin(t * 0.31) * 0.12, 0);
      pose("head", Math.sin(t * 0.45 + 0.5) * 0.05 + 0.04, Math.sin(t * 0.31 + 0.4) * 0.1, 0);
    },
  };
}
