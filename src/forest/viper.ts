/**
 * The pit viper of chapter 02 (DECISIONS V21): a real photo-scanned snake (ffish.asia / floraZia.com,
 * CC0: a Japanese pit viper; the Amazon's own pit vipers look much alike), with its real scales and
 * eyes (vertical slit pupils, brow ridge, the pale stripe behind the eye).
 *  - Its 52-bone skeleton is posed bone by bone along a pit viper's resting coil: two flat turns lying
 *    on top of a thick branch, following the bark's curve, the head resting on the coils, pointing out.
 *  - A forked tongue flicks from the snout in quick oscillating bursts, as snakes smell the air.
 *  - The head sways a little with each breath.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

const basis = (d: THREE.Vector3, up: THREE.Vector3) => {
  const x = d.clone().normalize();
  const y = up.clone().addScaledVector(x, -up.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeBasis(x, y, z);
};

/**
 * The resting coil in the branch's frame (branch axis = +X through the origin, radius R): a flat
 * spiral lying on the bark (tail outside, turning inwards), then the neck rising onto the coils and
 * the head resting on them, pointing outwards. Runs tail (u = 0) → snout (u = 1).
 */
export function restingCoil(R: number, rbody: number, r0: number, r1: number, turns = 2) {
  const surf = (z: number) => Math.sqrt(Math.max(0, R * R - z * z));
  const pts: THREE.Vector3[] = [];
  const n = 120;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const th = t * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * t;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    pts.push(new THREE.Vector3(x, surf(z) + rbody, z));
  }
  // The neck climbs gently onto the coil (over ~4 cm), then the head lies level across the turns,
  // ~12 cm, chin down, the snout just past the outer coil. (A short, steep neck stood the head up.)
  const last = pts[pts.length - 1];
  const a = Math.atan2(last.z, last.x);
  const n2 = 14;
  for (let i = 1; i <= n2; i++) {
    const t = i / n2;
    const r = r1 + (r0 + rbody * 1.2 - r1) * t;
    const ang = a + 0.35 * t;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const climb = Math.min(1, t / 0.3);
    const lift = rbody * (1 + 1.8 * climb * climb * (3 - 2 * climb));
    pts.push(new THREE.Vector3(x, surf(z) + lift, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  // "Up" for the back: away from the branch's axis (the bark's normal), straight up on the head.
  const upAt = (u: number, out: THREE.Vector3) => {
    const p = curve.getPointAt(Math.min(1, Math.max(0, u)));
    out.set(0, p.y, p.z).normalize();
    if (u > 0.9) out.lerp(new THREE.Vector3(0, 1, 0), Math.min(1, (u - 0.9) / 0.06)).normalize();
    return out;
  };
  return { curve, upAt };
}

export function buildViper(
  gltf: GLTF,
  pose: { curve: THREE.Curve<THREE.Vector3>; upAt: (u: number, o: THREE.Vector3) => THREE.Vector3 },
) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const byName: Record<string, THREE.Bone> = {};
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) byName[o.name.replace(/_\d+$/, "")] = o as THREE.Bone;
  });
  // The chain runs from the head (the rig's root bone) to the tail tip.
  const chain: THREE.Bone[] = [byName.head];
  for (let i = 1; byName[`v${i}`]; i++) chain.push(byName[`v${i}`]);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bind = (b: THREE.Object3D) => new THREE.Matrix4().multiplyMatrices(rootInv, b.matrixWorld);
  const bindM = chain.map(bind);
  const pos = bindM.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  const s: number[] = [0];
  for (let i = 1; i < pos.length; i++) s.push(s[i - 1] + pos[i].distanceTo(pos[i - 1]));
  const UP = new THREE.Vector3(0, 1, 0);
  // Towards the snout: in this rig the head bone sits at the back of the skull, with v1 just behind
  // it, so the direction is taken over a longer stretch of neck.
  const fwd = pos[0].clone().sub(pos[4]).setY(0).normalize();

  // How far the snout reaches ahead of the head bone. Vertices are stored quantised, with the
  // scale-back folded into the bind matrices: rest bone world × inverse bind × bindMatrix maps them.
  let skin: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) skin = o as THREE.SkinnedMesh;
  });
  const sk = skin as unknown as THREE.SkinnedMesh;
  const toRoot = new THREE.Matrix4()
    .multiplyMatrices(rootInv, sk.skeleton.bones[0].matrixWorld)
    .multiply(sk.skeleton.boneInverses[0])
    .multiply(sk.bindMatrix);
  let snout = 0;
  {
    const v = new THREE.Vector3();
    const p = sk.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(toRoot);
      snout = Math.max(snout, v.sub(pos[0]).dot(fwd));
    }
  }
  const modelLen = snout + s[s.length - 1];
  const L = pose.curve.getLength();
  const k = L / modelLen;
  root.scale.setScalar(k);
  sk.frustumCulled = false;
  sk.castShadow = sk.receiveShadow = true;
  const mat = sk.material as THREE.MeshStandardMaterial;
  mat.roughness = 0.55;
  mat.envMapIntensity = 0.55;

  // Pose every bone onto the coil. Each bone's rest frame is built from its own neighbours (the
  // direction to the next bone, "up" = the rest pose's up, which is a snake lying flat on its belly).
  // The target frame is built the same way on the curve, so the belly always faces the bark.
  const T = new THREE.Vector3();
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const target: THREE.Matrix4[] = [];
  const restDir = (i: number) =>
    i < chain.length - 1
      ? pos[Math.min(chain.length - 1, i + (i === 0 ? 3 : 1))].clone().sub(pos[i])
      : pos[i].clone().sub(pos[i - 1]);
  for (let i = 0; i < chain.length; i++) {
    const u = Math.min(1, Math.max(0, 1 - ((snout + s[i]) * k) / L));
    pose.curve.getPointAt(u, P);
    pose.curve.getTangentAt(u, T);
    pose.upAt(u, N);
    const rot = new THREE.Matrix4().multiplyMatrices(
      basis(T.clone().negate(), N),
      basis(restDir(i), UP).invert(),
    );
    const m = new THREE.Matrix4().copy(bindM[i]).setPosition(0, 0, 0).premultiply(rot);
    m.setPosition(P.x / k, P.y / k, P.z / k);
    target.push(m);
  }
  chain.forEach((b, i) => {
    const pi = chain.indexOf(b.parent as THREE.Bone);
    const parentW = pi >= 0 ? target[pi] : bind(b.parent!);
    new THREE.Matrix4()
      .copy(parentW)
      .invert()
      .multiply(target[i])
      .decompose(b.position, b.quaternion, b.scale);
  });
  const headRest = chain[0].quaternion.clone();

  // The forked tongue, at the snout, in snake space (the root's scale is uniform).
  const toPosed = new THREE.Matrix4().multiplyMatrices(
    target[0],
    new THREE.Matrix4().copy(bindM[0]).invert(),
  );
  const tip = pos[0]
    .clone()
    .addScaledVector(fwd, snout * 0.92)
    .addScaledVector(UP, -snout * 0.08)
    .applyMatrix4(toPosed);
  const dir = fwd.clone().transformDirection(toPosed);
  const upP = UP.clone().transformDirection(toPosed);
  const frame = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(dir, upP, new THREE.Vector3().crossVectors(dir, upP)),
  );
  const tongueLen = snout * 1.4;
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0x241018, roughness: 0.35 });
  const tongue = new THREE.Group();
  {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(tongueLen * 0.008, tongueLen * 0.014, tongueLen * 0.7, 6),
      tongueMat,
    );
    shaft.rotation.z = -Math.PI / 2;
    shaft.position.x = tongueLen * 0.35;
    tongue.add(shaft);
    for (const sd of [1, -1]) {
      const prong = new THREE.Mesh(
        new THREE.CylinderGeometry(tongueLen * 0.003, tongueLen * 0.008, tongueLen * 0.34, 5),
        tongueMat,
      );
      prong.rotation.z = -Math.PI / 2;
      prong.position.x = tongueLen * 0.17;
      const fork = new THREE.Group();
      fork.position.x = tongueLen * 0.68;
      fork.rotation.y = sd * 0.32;
      fork.add(prong);
      tongue.add(fork);
    }
  }
  tongue.position.copy(tip);
  tongue.quaternion.copy(frame);
  root.add(tongue);

  const sway = new THREE.Quaternion();
  const wobQ = new THREE.Quaternion();
  const axisY = new THREE.Vector3(0, 1, 0);
  const axisZ = new THREE.Vector3(0, 0, 1);
  function update(_dt: number, time: number) {
    // Tongue: every few seconds a burst: out fast, a few vertical flicks, back in.
    const cycle = (time + 1.3) % 4.2;
    const out = cycle < 0.7 ? Math.sin(Math.min(1, cycle / 0.7) * Math.PI) : 0;
    tongue.visible = out > 0.02;
    tongue.scale.set(Math.max(0.01, out), 1, 1);
    wobQ.setFromAxisAngle(axisZ, out > 0 ? Math.sin(cycle * Math.PI * 2 * 5.5) * 0.35 * out : 0);
    tongue.quaternion.copy(frame).multiply(wobQ);
    // The head turns a hair with each slow breath.
    sway.setFromAxisAngle(axisY, Math.sin(time * 0.4) * 0.03);
    chain[0].quaternion.copy(headRest).multiply(sway);
  }
  return { object: root, update, head: chain[0] };
}
