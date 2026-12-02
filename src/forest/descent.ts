/**
 * The descent below the title (DECISIONS V19). Global progress g: 0..1 is the opening (opening.ts);
 * 1..2 is chapter 01, the canopy: the camera rises in one straight line into the kapok's crown,
 * ~42 m up, where blue morpho butterflies fly in the sunlit air. More chapters follow in order.
 *
 * Morpho flight, as in life: wingbeats of ~4–5 Hz in bursts with glides between, the body bobbing
 * up on each downstroke, a wandering path; the blue is structural colour, rendered with thin-film
 * iridescence (chitin, n ≈ 1.56).
 */
import * as THREE from "three";
import { clamp01, lerp, rng } from "./physics";
import type { Lens } from "./optics";
import type { Load, Tier } from "./opening";
import { bodyPath, buildBranch } from "./boa";
import { buildSnake } from "./snake";

export { CHAPTERS } from "./layout";

const smoothEase = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

type Hinge = { name: string; side: 1 | -1; hinge: THREE.Vector3; axis: THREE.Vector3 };
type Wing = {
  node: THREE.Object3D;
  base: THREE.Matrix4;
  side: 1 | -1;
  hinge: THREE.Vector3;
  axis: THREE.Vector3;
};
type Morpho = {
  root: THREE.Group;
  wings: Wing[];
  phase: number;
  seed: number;
  center: THREE.Vector3;
  radius: number;
  speed: number;
};

/** Each wing hinges on its root edge: the wing's vertices nearest the body's mid-plane. */
function findHinges(src: THREE.Object3D): Hinge[] {
  src.updateMatrixWorld(true);
  const out: Hinge[] = [];
  src.traverse((o) => {
    if (!/^wing_(left|right)_(up|under)$/.test(o.name) || !o.parent) return;
    const side: 1 | -1 = o.name.includes("right") ? 1 : -1;
    // Work in the wing's parent space: that is the space its local matrix lives in.
    const parentInv = new THREE.Matrix4().copy(o.parent.matrixWorld).invert();
    const rootInv = new THREE.Matrix4().copy(src.matrixWorld).invert();
    const pts: { local: THREE.Vector3; x: number }[] = [];
    const v = new THREE.Vector3();
    o.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 2) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        const x = v.clone().applyMatrix4(rootInv).x; // distance from the body's mid-plane
        pts.push({ local: v.clone().applyMatrix4(parentInv), x: Math.abs(x) });
      }
    });
    pts.sort((a, b) => a.x - b.x);
    const root = pts.slice(0, Math.max(8, Math.floor(pts.length * 0.04))).map((p) => p.local);
    // The two ends of the root edge: the pair of root points farthest apart.
    let a = root[0];
    let b = root[0];
    let best = -1;
    for (const p of root)
      for (const q of root) {
        const d = p.distanceToSquared(q);
        if (d > best) {
          best = d;
          a = p;
          b = q;
        }
      }
    out.push({
      name: o.name,
      side,
      hinge: a.clone().add(b).multiplyScalar(0.5),
      axis: b.clone().sub(a).normalize(),
    });
  });
  return out;
}

export async function buildDescent(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  load: Load,
  tier: Tier,
  ctx: { treeSpot: THREE.Vector3; stand: THREE.Vector3 },
) {
  const rand = rng(77);
  const lite = tier === "lite";
  const { treeSpot, stand } = ctx;

  // ── 01 · the canopy ───────────────────────────────────────────────────────────
  // Where the camera arrives: just outside the kapok's crown, 44 m up (inside it, branches cross the
  // lens), with the crown on the right and open, sunlit air on the left where the butterflies fly.
  const canopyEye = new THREE.Vector3(treeSpot.x - 25, 44, treeSpot.z + 40);
  const canopyLook = new THREE.Vector3(treeSpot.x - 12, 46, treeSpot.z);
  const canopyDrift = new THREE.Vector3(treeSpot.x - 22, 44.6, treeSpot.z + 38);
  const flyZone = canopyEye.clone().lerp(canopyLook, 0.12);

  // Everything of chapters 01–02 loads with the opening, so it is all in the scene from the first frame.
  const pending: Promise<unknown>[] = [];
  const morphos: Morpho[] = [];
  const morphoReady = load
    .gltf("/3d/forest/morpho.glb")
    .then((g) => {
      const src = g.scene;
      src.traverse((m) => {
        const mesh = m as THREE.Mesh;
        if (!mesh.isMesh) return;
        const old = mesh.material as THREE.MeshStandardMaterial;
        const wing = /wing/.test(mesh.name);
        mesh.material = new THREE.MeshPhysicalMaterial({
          map: old.map,
          normalMap: old.normalMap,
          alphaMap: old.alphaMap,
          alphaTest: wing ? Math.max(old.alphaTest, 0.35) : old.alphaTest,
          side: THREE.DoubleSide,
          roughness: wing ? 0.45 : 0.6,
          metalness: 0,
          // Structural colour: thin chitin films make the blue shift with the viewing angle.
          iridescence: wing ? 1 : 0,
          iridescenceIOR: 1.56,
          iridescenceThicknessRange: [180, 420],
          sheen: wing ? 0.4 : 0,
          sheenColor: new THREE.Color(0x6fb6ff),
        });
      });
      const hinges = findHinges(src);
      const box = new THREE.Box3().setFromObject(src);
      const span = box.max.x - box.min.x;
      const center = box.getCenter(new THREE.Vector3());
      // Canopy flyers, plus a few that patrol low over the clearing (morphos fly along forest gaps
      // and paths): they are there from the very first view of the giant, and the camera rises past them.
      const low = lite ? 3 : 5;
      const count = (lite ? 5 : 9) + low;
      for (let i = 0; i < count; i++) {
        const c = src.clone(true);
        const wings: Wing[] = [];
        c.traverse((o) => {
          const h = hinges.find((x) => x.name === o.name);
          if (!h) return;
          o.updateMatrix();
          o.matrixAutoUpdate = false;
          wings.push({
            node: o,
            base: o.matrix.clone(),
            side: h.side,
            hinge: h.hinge,
            axis: h.axis,
          });
        });
        c.position.sub(center);
        const holder = new THREE.Group();
        holder.add(c);
        // A blue morpho's wingspan is 12–20 cm.
        holder.scale.setScalar((0.13 + rand() * 0.06) / span);
        scene.add(holder);
        const near = i < 2; // two fly close to the lens
        const isLow = i >= count - low;
        morphos.push({
          root: holder,
          wings,
          phase: rand() * 10,
          seed: rand() * 100,
          center: isLow
            ? new THREE.Vector3(
                stand.x + (rand() - 0.5) * 10,
                2 + rand() * 6,
                stand.z - 8 - rand() * 30,
              )
            : near
            ? canopyEye
                .clone()
                .lerp(canopyLook, i === 0 ? 0.06 : 0.1)
                .add(new THREE.Vector3(i === 0 ? -0.5 : 0.8, -0.3 + i * 0.4, 0))
            : flyZone
                .clone()
                .add(new THREE.Vector3((rand() - 0.5) * 7, (rand() - 0.5) * 3, (rand() - 0.5) * 5)),
          radius: isLow ? 1.5 + rand() * 2 : near ? 0.45 : 1 + rand() * 2.2,
          speed: 0.6 + rand() * 0.5,
        });
      }
    })
    .catch((e) => console.warn("morpho failed to load", e));
  pending.push(morphoReady);

  // ── 02 · the understory ───────────────────────────────────────────────────────
  // A tall jungle tree under the kapok's crown (bare trunk, crown high above); 9 m up, a branch
  // reaches out into clear air, and an emerald tree boa lies coiled on it. Under the crown most of the sun is blocked: the light drops as the camera descends.
  const boaSite = new THREE.Vector3(treeSpot.x + 22, 0, treeSpot.z - 4);
  const branchDir = new THREE.Vector3(-1, 0, 0.7).normalize();
  const branchYaw = Math.atan2(-branchDir.z, branchDir.x);
  const branchGroup = new THREE.Group();
  branchGroup.rotation.y = branchYaw;
  const thickEnd = new THREE.Vector3(-3.2 * 0.55, -0.12, 0).applyEuler(branchGroup.rotation);
  branchGroup.position
    .copy(boaSite)
    .add(new THREE.Vector3(0, 9, 0))
    .sub(thickEnd);
  branchGroup.updateMatrixWorld(true);
  // A little above the branch, so the head resting on top of the coils is in view.
  const boaEye = new THREE.Vector3(0.28, 0.62, 0.9).applyMatrix4(branchGroup.matrixWorld);
  const boaLook = new THREE.Vector3(0.0, 0.1, 0.05).applyMatrix4(branchGroup.matrixWorld);
  let boa: ReturnType<typeof buildSnake> | null = null;
  const understory = Promise.all([
    load.texture("/3d/forest/bark_diff.webp", true),
    load.texture("/3d/forest/bark_nor.webp"),
    load.texture("/3d/forest/bark_rough.webp"),
    load.gltf("/3d/forest/jungle_tree.glb"),
    load.gltf("/3d/forest/snake.glb"),
  ])
    .then(([map, normalMap, roughnessMap, host, snakeG]) => {
      const branch = buildBranch({ map, normalMap, roughnessMap });
      branch.mesh.castShadow = branch.mesh.receiveShadow = true;
      branchGroup.add(branch.mesh);
      // The boa's coil over the branch (radius ≈ 4.7 cm where it rests): three saddle loops, the body
      // ≈ 4.5 cm thick (the scan's girth at this length), so the coils lie against each other and the bark.
      const coil = bodyPath(0.047, 0.023, 3);
      const frames: THREE.Vector3[] = [];
      {
        const n = 400;
        const T2 = new THREE.Vector3();
        const P2 = new THREE.Vector3();
        const N2 = new THREE.Vector3(0, 1, 0);
        const out = new THREE.Vector3();
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          coil.getPointAt(u, P2);
          coil.getTangentAt(u, T2);
          out.set(0, P2.y, P2.z);
          if (out.lengthSq() < 1e-6) out.set(0, 1, 0);
          out.normalize();
          if (u > 0.93) out.lerp(new THREE.Vector3(0, 1, 0), Math.min(1, (u - 0.93) / 0.04)).normalize();
          out.addScaledVector(T2, -T2.dot(out));
          if (i === 0) N2.copy(out).normalize();
          else {
            N2.addScaledVector(T2, -T2.dot(N2)).normalize();
            if (out.lengthSq() > 1e-4) N2.lerp(out.normalize(), 0.12).addScaledVector(T2, -T2.dot(N2)).normalize();
          }
          frames.push(N2.clone());
        }
      }
      boa = buildSnake(snakeG, {
        curve: coil,
        upAt: (u, o) => o.copy(frames[Math.round(Math.min(1, Math.max(0, u)) * (frames.length - 1))]),
      });
      branchGroup.add(boa.object);
      scene.add(branchGroup);
      // Epiphytes: in a rainforest every branch carries ferns and moss, and ivy hangs from it.
      const epiphytes = Promise.all([
        load.gltf("/3d/forest/fern_02.glb"),
        load.gltf("/3d/forest/moss_01.glb"),
        load.gltf("/3d/forest/ivy_vine.glb"),
      ])
        .then(([fern, moss, ivy]) => {
          const pick = (g: { scene: THREE.Object3D }, i: number) => {
            g.scene.updateMatrixWorld(true);
            const kids = [...g.scene.children];
            const src = kids[i % kids.length];
            // Poly Haven files lay their variants out side by side: centre this one on its own footprint.
            const bb = new THREE.Box3().setFromObject(src);
            const cc = bb.getCenter(new THREE.Vector3());
            const inner = src.clone(true);
            inner.position.x -= cc.x;
            inner.position.z -= cc.z;
            inner.position.y -= bb.min.y;
            const o = new THREE.Group();
            o.add(inner);
            o.traverse((m) => {
              const mesh = m as THREE.Mesh;
              if (!mesh.isMesh) return;
              const mat = mesh.material as THREE.MeshStandardMaterial;
              if (mat.map) {
                mat.alphaTest = Math.max(mat.alphaTest, 0.3);
                mat.transparent = false;
                mat.side = THREE.DoubleSide;
              }
            });
            return o;
          };
          const along = (x: number) =>
            branch.curve.getPointAt(Math.min(1, Math.max(0, (x + 1.76) / 3.2)));
          // Only the larger ferns: the small ones read as black shards against the bright sky.
          for (const [x, k, s2, yaw] of [
            [0.65, 0, 0.55, 4.0],
            [1.15, 1, 0.45, 1.2],
          ] as const) {
            const f = pick(fern, k);
            const p2 = along(x);
            f.position.set(p2.x, p2.y + 0.05, p2.z);
            f.scale.setScalar(s2);
            f.rotation.y = yaw;
            branchGroup.add(f);
          }
          for (let i = 0; i < 7; i++) {
            const m = pick(moss, i);
            const p2 = along(-1.5 + i * 0.42);
            m.position.set(p2.x, p2.y + 0.055, p2.z + (i % 2 ? 0.02 : -0.02));
            m.scale.setScalar(1.4 + (i % 3) * 0.4);
            m.rotation.y = i * 1.3;
            branchGroup.add(m);
          }
          // Ivy grows from the branch itself and hangs from it (real leaves 5–10 cm: the 1 m model
          // is used at about that size), so nothing floats.
          for (const [x, len, yaw] of [
            [-1.35, 1.1, 0.3],
            [-0.55, 0.8, 2.4],
            [0.75, 1.0, 4.1],
            [1.25, 0.7, 1.2],
          ] as const) {
            const v = pick(ivy, 0);
            const b2 = new THREE.Box3().setFromObject(v);
            const k2 = len / (b2.max.y - b2.min.y);
            v.scale.setScalar(k2);
            v.rotation.y = yaw;
            const p2 = along(x);
            // Its top sits on the branch's flank, just under the bark surface.
            v.position.set(p2.x, p2.y + 0.03 - (b2.max.y - b2.min.y) * k2, p2.z + 0.04);
            branchGroup.add(v);
          }
        })
        .catch((e) => console.warn("epiphytes failed to load", e));
      // The tree the branch grows from, its trunk standing at the branch's base.
      const f = host.scene;
      f.traverse((m) => {
        const mesh = m as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat.transparent) {
          mat.alphaTest = 0.3;
          mat.transparent = false;
          mat.side = THREE.DoubleSide;
        }
      });
      const b = new THREE.Box3().setFromObject(f);
      const s = 26 / (b.max.y - b.min.y);
      const c = b.getCenter(new THREE.Vector3());
      f.scale.setScalar(s);
      f.position.set(boaSite.x - c.x * s, -b.min.y * s - 0.3, boaSite.z - c.z * s);
      f.rotation.y = 1.1;
      scene.add(f);
      return epiphytes;
    })
    .catch((e) => console.warn("understory failed to load", e));
  pending.push(understory);

  const sun = scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as
    THREE.DirectionalLight | undefined;
  const sunBase = sun?.intensity ?? 3;
  const envBase = scene.environmentIntensity;

  const pivotM = new THREE.Matrix4();
  const rotM = new THREE.Matrix4();
  const backM = new THREE.Matrix4();
  const camPos = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const prev = new THREE.Vector3();

  /** Where a morpho is at time t: a slow wander around its home that never quite repeats. */
  const flightAt = (m: Morpho, t: number, out: THREE.Vector3) => {
    const s = m.seed;
    const w = m.speed * 0.35;
    out.set(
      Math.sin(t * w + s) * m.radius + Math.sin(t * w * 2.3 + s * 1.7) * m.radius * 0.35,
      Math.sin(t * w * 1.3 + s * 0.6) * m.radius * 0.35,
      Math.cos(t * w * 0.9 + s * 1.1) * m.radius + Math.cos(t * w * 1.9 + s) * m.radius * 0.3,
    );
    return out.add(m.center);
  };

  // Where the opening left the camera: standing, looking up at the kapok.
  const yaw0 = Math.atan2(-(treeSpot.x - stand.x), -(treeSpot.z - stand.z));
  const pitch0 = Math.atan2(30 - stand.y, Math.hypot(treeSpot.x - stand.x, treeSpot.z - stand.z));

  /** Plain heading/tilt angles from a position to a target (no roll, ever). */
  const anglesTo = (from: THREE.Vector3, to: THREE.Vector3) => {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(to.y - from.y, Math.hypot(dx, dz)) };
  };
  const blendYaw = (a: number, b: number, t: number) =>
    a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  // The canopy view at the end of chapter 01 (where chapter 02 starts).
  const canopyEnd = stand.clone().lerp(canopyEye, 1).lerp(canopyDrift, 0.6);
  const canopyEndAng = anglesTo(canopyEnd, canopyLook);

  // Debug: ?view=boa puts the camera right at the boa's head.
  const debugBoa = typeof location !== "undefined" && /view=boa/.test(location.search);

  /** Returns false while the opening still owns the camera (g ≤ 1). */
  function update(g: number, time: number, lens: Lens) {
    animate(time);
    if (g <= 1) {
      if (sun) sun.intensity = sunBase;
      scene.environmentIntensity = envBase;
      return false;
    }
    if (g <= 2) {
      const u = clamp01(g - 1);
      // 01: one straight rise into the crown, then a slow drift along the canopy edge.
      const rise = smoothEase(clamp01(u / 0.6));
      const drift = smoothEase(clamp01((u - 0.55) / 0.45));
      camPos
        .copy(stand)
        .lerp(canopyEye, rise)
        .lerp(canopyDrift, drift * 0.6);
      const end = anglesTo(camPos, canopyLook);
      const turn = smoothEase(clamp01((u - 0.15) / 0.55));
      camera.rotation.set(lerp(pitch0, end.pitch, turn), blendYaw(yaw0, end.yaw, turn), 0, "YXZ");
      camera.fov = lerp(44, 40, rise);
      const f = smoothEase(clamp01((u - 0.4) / 0.3));
      lens.focus = lerp(
        camPos.distanceTo(treeSpot),
        Math.max(2.5, camPos.distanceTo(flyZone) * 0.8),
        f,
      );
      lens.fNumber = lerp(9, 4, f);
      if (sun) sun.intensity = sunBase;
      scene.environmentIntensity = envBase;
    } else {
      const u = clamp01(g - 2);
      // 02: one straight line down from the canopy to the boa, then hold on it.
      const go = smoothEase(clamp01(u / 0.62));
      camPos.copy(canopyEnd).lerp(boaEye, go);
      const end = anglesTo(boaEye, boaLook);
      const turn = smoothEase(clamp01((u - 0.05) / 0.6));
      camera.rotation.set(
        lerp(canopyEndAng.pitch, end.pitch, turn),
        blendYaw(canopyEndAng.yaw, end.yaw, turn),
        0,
        "YXZ",
      );
      camera.fov = lerp(40, 34, go);
      const f = smoothEase(clamp01((u - 0.45) / 0.2));
      lens.focus = lerp(Math.max(3, camPos.distanceTo(boaLook)), camPos.distanceTo(boaLook), f);
      lens.fNumber = lerp(5.6, 2.8, f);
      // Below the crown: the canopy takes most of the direct sun.
      const under = smoothEase(clamp01((u - 0.2) / 0.4));
      if (sun) sun.intensity = lerp(sunBase, sunBase * 0.35, under);
      scene.environmentIntensity = lerp(envBase, envBase * 0.7, under);
    }
    camPos.x += Math.sin(time * 0.5) * (g > 2.5 ? 0.002 : 0.02);
    camPos.y += Math.sin(time * 0.7 + 1) * (g > 2.5 ? 0.0015 : 0.015);
    camera.position.copy(camPos);
    if (debugBoa) {
      const headAt = new THREE.Vector3();
      boa?.object.updateMatrixWorld(true);
      boa?.head.getWorldPosition(headAt);
      camera.position.copy(headAt).add(new THREE.Vector3(0.02, 0.07, 0.11));
      camera.lookAt(headAt);
      camera.fov = 30;
      lens.fNumber = 1e4;
    }
    camera.updateProjectionMatrix();
    return true;
  }

  /** The creatures live all the time, whether or not the camera is with them. */
  let lastT = 0;
  function animate(time: number) {
    const dt = Math.min(0.05, Math.max(0, time - lastT));
    lastT = time;
    boa?.update(dt, time);
    for (const m of morphos) {
      const t = time + m.phase;
      flightAt(m, t, pos);
      flightAt(m, t - 0.05, prev);
      // Bursts of flapping (~4.5 Hz) with glides between them.
      const flapping = 0.5 + 0.5 * Math.sin(t * 0.9 + m.seed) > 0.35;
      const beat = t * Math.PI * 2 * 4.5;
      const angle = flapping ? 0.15 + Math.sin(beat) * 0.95 : 0.25 + Math.sin(t * 2) * 0.05;
      // Lift on the downstroke: the body rises a little with each beat.
      if (flapping) pos.y += Math.max(0, -Math.cos(beat)) * 0.012;
      m.root.position.copy(pos);
      m.root.rotation.set(0, Math.atan2(pos.x - prev.x, pos.z - prev.z) + Math.PI, 0);
      for (const w of m.wings) {
        pivotM.makeTranslation(w.hinge.x, w.hinge.y, w.hinge.z);
        rotM.makeRotationAxis(w.axis, angle * w.side);
        backM.makeTranslation(-w.hinge.x, -w.hinge.y, -w.hinge.z);
        w.node.matrix.copy(pivotM).multiply(rotM).multiply(backM).multiply(w.base);
      }
    }
    return true;
  }

  return { update, ready: Promise.all(pending) };
}
