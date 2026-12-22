/**
 * Chapter 06 · the hollow (DECISIONS V54). A strangler fig: it began as a seed high on a host tree, sent
 * roots down round its trunk, and when the host rotted away a hollow lattice of fused roots stood on its
 * own. You can walk into one and look up. Like the studio site in this chapter (a house drawn in code,
 * no model files), the fig is built here from its roots, course by course.
 *
 *   lattice   roots descend from ~17 m in two crossing spirals and fuse where they meet; near the
 *             ground they flare and stand straight, leaving two gaps (the way in and the way out)
 *   inside    darker than outside: the inner faces get less sky (baked into the vertex colours)
 *   bats      small bats roost head-down on the inner wall, wings folded (posed from the model's own
 *             wing bones); as the camera comes in, a couple drop, open their wings and fly up and out
 *             of the top. Everything is in place from the first frame; nothing appears.
 */
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clamp01, lerp, rng } from "./physics";

export type HollowOpts = {
  center: THREE.Vector3;
  /** Horizontal directions from the centre to the way in and the way out. */
  doorIn: THREE.Vector3;
  doorOut: THREE.Vector3;
  lite: boolean;
  bark: { map: THREE.Texture; normal: THREE.Texture; rough: THREE.Texture };
};

/** Height of the lattice (m), and of the arch over each gap. */
export const HOLLOW_H = 17;
/** How far its limbs rise above the lattice into the crown. */
const LIMBS = 5.4;
const ARCH = 2.6;
const DOOR = 0.46; // half-width of a gap, radians
/** A bat's wingspan in the model, in model units (measured), and in life (m): a large leaf-nosed bat
 *  of the kind that roosts in colonies in hollow trees (about 0.45 m across the wings). */
const MODEL_SPAN = 3.5;
const SPAN = 0.45;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** A tube along a curve whose radius changes along it; vertex colour darkens the faces turned inward. */
function tube(
  pts: THREE.Vector3[],
  radius: (t: number, y: number) => number,
  center: THREE.Vector3,
  seg: number,
  radial: number,
) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const P = curve.getSpacedPoints(seg);
  const { normals: Nn, binormals: Bn } = curve.computeFrenetFrames(seg, false);
  const len = curve.getLength();
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const n = new THREE.Vector3();
  const toC = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const r = radius(t, P[i].y);
    toC.set(center.x - P[i].x, 0, center.z - P[i].z).normalize();
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      n.copy(Nn[i]).multiplyScalar(Math.cos(a)).addScaledVector(Bn[i], Math.sin(a)).normalize();
      pos.push(P[i].x + n.x * r, P[i].y + n.y * r, P[i].z + n.z * r);
      nor.push(n.x, n.y, n.z);
      uv.push(j / radial, (t * len) / 0.8);
      // Inner faces see less sky; low inside is darkest.
      const inward = Math.max(0, n.dot(toC));
      const ao = 1 - inward * (0.4 - 0.2 * smooth(2, 14, P[i].y));
      col.push(ao, ao, ao);
    }
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Fold a bat's wings as it roosts: aim each wing bone along the body (+x head, +y back, ±z wings). */
function foldWings(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const posed: THREE.Bone[] = [];
  const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const aim = (
    bone: THREE.Bone | undefined,
    child: THREE.Object3D | undefined,
    dir: THREE.Vector3,
  ) => {
    if (!bone || !bone.parent) return;
    bone.updateMatrixWorld(true);
    const cur = child
      ? wp(child).sub(wp(bone)).normalize()
      : new THREE.Vector3(0, 1, 0)
          .applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()))
          .normalize();
    const want = dir.clone().transformDirection(root.matrixWorld).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(cur, want);
    const bw = bone.getWorldQuaternion(new THREE.Quaternion());
    const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
    bone.updateMatrixWorld(true);
    posed.push(bone);
  };
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  for (const s of ["R", "L"]) {
    const B = (n: string) => root.getObjectByName(`${n}${s}_Armature`) as THREE.Bone | undefined;
    const arm1 = B("arm1");
    if (!arm1) continue;
    const sz = Math.sign(wp(arm1).applyMatrix4(inv).z) || 1;
    aim(arm1, B("arm2"), new THREE.Vector3(-0.6, -0.5, 0.12 * sz));
    aim(B("arm2"), B("wing1"), new THREE.Vector3(0.92, -0.08, 0.03 * sz));
    for (const w of ["wing1", "wing2", "wing3"]) {
      const bone = B(w);
      const child = bone?.children.find((c) => (c as THREE.Bone).isBone);
      aim(bone, child, new THREE.Vector3(-0.97, -0.08, 0.02 * sz));
    }
  }
  return posed;
}

export function buildHollow(scene: THREE.Scene, batG: GLTF, opts: HollowOpts) {
  const rand = rng(606);
  const C = opts.center.clone().setY(0);
  const aIn = Math.atan2(opts.doorIn.z, opts.doorIn.x);
  const aOut = Math.atan2(opts.doorOut.z, opts.doorOut.x);
  const inGap = (a: number) =>
    Math.abs(angDiff(a, aIn)) < DOOR || Math.abs(angDiff(a, aOut)) < DOOR;
  /** Radius of the lattice at height y: flared at the foot, narrowing a little upward. */
  const R = (y: number) =>
    // Above the lattice the roots become the fig's own limbs, spreading into its crown (canopy.ts).
    3.6 * Math.pow(Math.max(0, y - HOLLOW_H) / LIMBS, 1.5) +
    1.2 +
    0.55 * Math.exp(-Math.max(0, y) / 0.7) -
    0.18 * smooth(0, HOLLOW_H, y);

  // ── The lattice ─────────────────────────────────────────────────────────────────────────────────
  type Strand = { a0: number; tw: number; ph: number; r: number };
  const strands: Strand[] = [];
  // Spread the strands evenly round the parts of the circle that are not gaps.
  const K = opts.lite ? 18 : 26;
  const free: number[] = [];
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * Math.PI * 2;
    if (!inGap(a)) free.push(a);
  }
  for (let k = 0; k < K; k++) {
    const a0 = free[Math.floor(((k + 0.5) / K) * free.length)] + (rand() - 0.5) * 0.06;
    const s = k % 2 ? 1 : -1;
    strands.push({
      a0,
      tw: s * (0.16 + rand() * 0.08),
      ph: rand() * 6.28,
      r: 0.11 + rand() * 0.08,
    });
  }
  /** Where strand k is at height y (its centre line). */
  const angleAt = (st: Strand, y: number) =>
    st.a0 + st.tw * Math.max(0, y - ARCH) + 0.05 * Math.sin(y * 1.7 + st.ph);
  const strandAt = (st: Strand, y: number, out = new THREE.Vector3()) => {
    const a = angleAt(st, y);
    // One set of roots runs inside the other, so where they cross one lies over the next.
    const r = R(y) + (st.tw > 0 ? 0.09 : 0) * smooth(ARCH - 1, ARCH + 1, y);
    return out.set(C.x + Math.cos(a) * r, y, C.z + Math.sin(a) * r);
  };
  const strandRadius = (st: Strand, y: number) =>
    st.r *
    (1 + 1.5 * Math.exp(-Math.max(0, y) / 0.45)) *
    (1 - 0.3 * smooth(4, HOLLOW_H, y)) *
    (1 - 0.72 * smooth(HOLLOW_H, HOLLOW_H + LIMBS, y));
  const geos: THREE.BufferGeometry[] = [];
  const seg = opts.lite ? 40 : 64;
  const radial = opts.lite ? 6 : 8;
  for (const st of strands) {
    const pts: THREE.Vector3[] = [];
    for (let y = -0.15; y <= HOLLOW_H + LIMBS; y += 0.6) pts.push(strandAt(st, y));
    geos.push(tube(pts, (_t, y) => strandRadius(st, y), C, seg, radial));
  }
  // Fusions: short sideways roots where neighbouring strands meet and grow together.
  const nFuse = opts.lite ? 70 : 130;
  for (let i = 0; i < nFuse; i++) {
    const k = Math.floor(rand() * K);
    const A = strands[k];
    const B = strands[(k + 1) % K];
    const y = ARCH + 0.6 + rand() * (HOLLOW_H - ARCH - 1.5);
    const aA = angleAt(A, y);
    let d = angDiff(angleAt(B, y), aA);
    // Only bridge short spans: a long one would run across a gap, and one cut short would end in the air.
    if (Math.abs(d) > 0.75) continue;
    const tilt = (rand() - 0.5) * 0.7;
    d = angDiff(angleAt(B, y + tilt * 0.5), aA);
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 5; j++) {
      const t = j / 5;
      const aa = aA + d * t;
      const yy = y + tilt * (t - 0.5);
      const rr = R(yy);
      pts.push(new THREE.Vector3(C.x + Math.cos(aa) * rr, yy, C.z + Math.sin(aa) * rr));
    }
    const r0 = Math.min(strandRadius(A, y), strandRadius(B, y)) * (0.6 + rand() * 0.3);
    geos.push(tube(pts, (t) => r0 * (1.05 - 0.45 * Math.sin(Math.PI * t)), C, 10, radial - 2));
  }
  const lattice = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  const { map, normal, rough } = opts.bark;
  for (const t of [map, normal, rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  const latticeMat = new THREE.MeshStandardMaterial({
    map,
    normalMap: normal,
    roughnessMap: rough,
    // Strangler-fig bark is smooth and pale grey-brown.
    color: 0xc9bca4,
    vertexColors: true,
  });
  const fig = new THREE.Mesh(lattice, latticeMat);
  fig.castShadow = true;
  fig.receiveShadow = true;
  fig.userData.hollow = true;
  scene.add(fig);

  // ── Bats ────────────────────────────────────────────────────────────────────────────────────────
  const src = batG.scene;
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const S = SPAN / MODEL_SPAN;
  // The feet: the tail end of the body (−x), on the body's mid-line.
  const feet = new THREE.Vector3(box.min.x + 0.08, (box.min.y + box.max.y) / 2, 0);
  const clip = batG.animations[0];
  type Bat = {
    root: THREE.Object3D;
    hangAt: THREE.Vector3;
    hangQ: THREE.Quaternion;
    angle: number;
    flyer: number; // 0: stays; 1, 2…: leaves in this order
    mixer?: THREE.AnimationMixer;
    fold?: THREE.AnimationAction;
    flap?: THREE.AnimationAction;
    sway: number;
  };
  const bats: Bat[] = [];
  // A colony: most hang still (baked into one mesh below); a few are live and leave as the eye arrives.
  const nBats = opts.lite ? 12 : 22;
  const nFly = opts.lite ? 2 : 3;
  const roostGeos: THREE.BufferGeometry[] = [];
  let roostMat: THREE.Material | null = null;
  const used: { a: number; y: number }[] = [];
  for (let i = 0, tries = 0; bats.length < nBats && tries < 400; tries++) {
    // They roost together on the wall facing the way in: where the eye looks once inside.
    // (A little right of straight ahead, clear of the caption on the left.)
    const want = aIn + Math.PI + 0.45 + (rand() - 0.5) * 0.9;
    const y = 2.7 + rand() * 1.5;
    let st = strands[0];
    for (const c of strands)
      if (Math.abs(angDiff(angleAt(c, y), want)) < Math.abs(angDiff(angleAt(st, y), want))) st = c;
    const a = angleAt(st, y);
    if (used.some((u) => Math.abs(angDiff(u.a, a)) < 0.1 && Math.abs(u.y - y) < 0.2)) continue;
    used.push({ a, y });
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const at = strandAt(st, y).addScaledVector(out, -strandRadius(st, y));
    const root = cloneSkinned(src);
    root.scale.setScalar(S);
    // Head down (+x → −y), back to the wall (+y → outward), belly to the hollow's middle.
    const X = new THREE.Vector3(0, -1, 0);
    const Y = out.clone();
    const Z = new THREE.Vector3().crossVectors(X, Y);
    const hangQ = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(X, Y, Z),
    );
    root.quaternion.copy(hangQ);
    root.position.copy(at).sub(feet.clone().multiplyScalar(S).applyQuaternion(hangQ));
    root.updateMatrixWorld(true);
    const posed = foldWings(root);
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.frustumCulled = false;
        m.castShadow = false;
      }
    });
    const flyer = i < nFly ? i + 1 : 0;
    const bat: Bat = {
      root,
      hangAt: root.position.clone(),
      hangQ,
      angle: a,
      flyer,
      sway: rand() * 6.28,
    };
    if (flyer && clip) {
      // A one-key clip of the folded pose, so the mixer can blend from it into the wingbeat.
      const tracks = posed.map(
        (b) =>
          new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, [0], b.quaternion.toArray()),
      );
      const mixer = new THREE.AnimationMixer(root);
      bat.mixer = mixer;
      bat.fold = mixer.clipAction(new THREE.AnimationClip("fold", -1, tracks));
      bat.flap = mixer.clipAction(clip);
      bat.flap.timeScale = 2.8; // the model's beat is slow; small bats beat several times a second
      bat.fold.play();
      bat.flap.play();
      bat.flap.setEffectiveWeight(0);
      mixer.update(0);
    }
    if (flyer) {
      root.userData.hollow = true;
      scene.add(root);
      bats.push(bat);
    } else {
      // A still bat costs nothing once its posed skin is baked into the colony's one mesh.
      root.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh || (m.material as THREE.Material).name === "eyes") return;
        roostMat ??= m.material as THREE.Material;
        const g = new THREE.BufferGeometry();
        const src = m.geometry;
        const pos = src.getAttribute("position");
        const out = new Float32Array(pos.count * 3);
        const v = new THREE.Vector3();
        for (let k = 0; k < pos.count; k++) {
          v.fromBufferAttribute(pos, k);
          m.applyBoneTransform(k, v).applyMatrix4(m.matrixWorld);
          out.set([v.x, v.y, v.z], k * 3);
        }
        g.setAttribute("position", new THREE.BufferAttribute(out, 3));
        const uvA = src.getAttribute("uv");
        g.setAttribute(
          "uv",
          uvA
            ? new THREE.BufferAttribute(
                Float32Array.from({ length: uvA.count * 2 }, (_, j) =>
                  j % 2 ? uvA.getY(j >> 1) : uvA.getX(j >> 1),
                ),
                2,
              )
            : new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2),
        );
        if (src.index) g.setIndex(Array.from(src.index.array));
        g.computeVertexNormals();
        roostGeos.push(g);
      });
    }
    i++;
  }

  const roost = roostGeos.length ? mergeGeometries(roostGeos) : null;
  for (const g of roostGeos) g.dispose();
  if (roost && roostMat) {
    const colony = new THREE.Mesh(roost, roostMat);
    colony.userData.hollow = true;
    scene.add(colony);
  }

  const q = new THREE.Quaternion();
  const look = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  /** Where a leaving bat is at flight progress f (0 hanging, 1 out of the top). */
  const flightAt = (b: Bat, f: number, time: number, out: THREE.Vector3) => {
    const drop = 0.35 * Math.sin(Math.min(1, f / 0.12) * Math.PI * 0.5);
    const rise = f * f;
    const r = lerp(R(b.hangAt.y) - 0.15, 0.65, smooth(0, 0.25, f));
    const ang = b.angle + f * Math.PI * 4.5 * (b.flyer % 2 ? 1 : -1);
    out.set(
      C.x + Math.cos(ang) * r + Math.sin(time * 6.3 + b.sway) * 0.04 * f,
      b.hangAt.y -
        drop +
        (HOLLOW_H + 5 - b.hangAt.y) * rise +
        Math.sin(time * 5.1 + b.sway) * 0.05 * f,
      C.z + Math.sin(ang) * r,
    );
    return out;
  };

  /** u: the chapter's progress (0..1); the leaving bats follow it, so scrolling back brings them home. */
  function update(dt: number, time: number, u: number) {
    for (const b of bats) {
      if (!b.flyer || !b.mixer || !b.flap || !b.fold) {
        // Roosting: a slow breathing sway about the feet.
        b.root.quaternion.copy(b.hangQ);
        b.root.rotateY(Math.sin(time * 0.7 + b.sway) * 0.03);
        continue;
      }
      const f = clamp01((u - 0.5 - (b.flyer - 1) * 0.07) / 0.36);
      const open = smooth(0.0, 0.08, f);
      b.flap.setEffectiveWeight(open);
      b.fold.setEffectiveWeight(1 - open);
      if (f > 0 && f < 1) b.mixer.update(dt);
      if (f <= 0) {
        b.root.position.copy(b.hangAt);
        b.root.quaternion.copy(b.hangQ);
        continue;
      }
      flightAt(b, f, time, p);
      flightAt(b, Math.min(1, f + 0.01), time, pNext);
      // Fly head first along the path, back up; from hanging head-down into flight over the drop.
      const fwd = pNext.sub(p).normalize();
      if (fwd.lengthSq() < 1e-6) fwd.set(0, 1, 0);
      const up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(fwd, up).normalize();
      const back = new THREE.Vector3().crossVectors(side, fwd).normalize();
      look.makeBasis(fwd, back, side.negate());
      q.setFromRotationMatrix(look);
      b.root.quaternion.copy(b.hangQ).slerp(q, smooth(0, 0.14, f));
      b.root.position.copy(p);
    }
  }

  /** Take out anything the forest planted where the fig stands (when the scene is built). */
  function clearGround() {
    const m = new THREE.Matrix4();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const inside = (x: number, z: number, r: number) => Math.hypot(x - C.x, z - C.z) < r;
    scene.traverse((o) => {
      const inst = o as THREE.InstancedMesh;
      if (!inst.isInstancedMesh) return;
      inst.updateMatrixWorld(true);
      let changed = false;
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, m);
        p.setFromMatrixPosition(m).applyMatrix4(inst.matrixWorld);
        if (inside(p.x, p.z, 2.3)) {
          inst.setMatrixAt(i, zero);
          changed = true;
        }
      }
      if (changed) inst.instanceMatrix.needsUpdate = true;
    });
    for (const o of scene.children) {
      if (o === fig || bats.some((b) => b.root === o) || (o as THREE.Light).isLight) continue;
      if ((o as THREE.InstancedMesh).isInstancedMesh || o.renderOrder === -10) continue;
      if (o.position.lengthSq() === 0) continue;
      if (inside(o.position.x, o.position.z, 2.6)) o.visible = false;
    }
  }

  // Where to stand (just inside the way in) and what to look at (straight on, up the far wall).
  const eyeIn = C.clone().addScaledVector(opts.doorIn, 0.25).setY(1.5);
  const lookUp = C.clone().addScaledVector(opts.doorIn, -1.0).setY(7.5);
  return { update, clearGround, eyeIn, lookUp, center: C, radius: R };
}
