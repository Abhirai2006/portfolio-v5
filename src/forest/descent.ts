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
import { buildBranch } from "./boa";
import { buildAnts } from "./ants";
import { buildChorus } from "./chorus";
import { buildHummingbird } from "./humming";
import { buildRiver } from "./river";
import { buildHollow, HOLLOW_H } from "./hollow";
import { buildBeam, buildGlasswings } from "./glasswing";
import { buildNest } from "./nest";
import { buildCanopy } from "./canopy";
import { buildFall } from "./fall";
import { buildVine } from "./vine";
import { buildConstrictor, constrictorFrame } from "./constrictor";
import { cullTiny, offMirror, patches, simplifierReady } from "./economy";
import { FINALE_AT } from "./layout";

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
  ctx: {
    /** The foot of the giant kapok, the kapok itself (once loaded), and the direction to the sun. */
    giantSpot: THREE.Vector3;
    giant: Promise<THREE.Object3D>;
    /** The optics' air layer: mist and spray go here (optics.ts). */
    air: THREE.Scene;
    sunDir: THREE.Vector3;
    stand: THREE.Vector3;
    /** A prepared understory plant from the opening's pool (r in 0..1 picks which). */
    understory: (r: number, shrub: boolean) => THREE.Object3D;
  },
) {
  const rand = rng(77);
  const lite = tier === "lite";
  const { giantSpot, stand } = ctx;
  /** The point the walk of chapters 02 to 09 was laid out from. */
  const treeSpot = new THREE.Vector3(3.5, 0, -92);

  // ── 01 · the canopy ───────────────────────────────────────────────────────────
  // Where the camera arrives: just outside the kapok's crown, 44 m up (inside it, branches cross the
  // lens), with the crown on the right and open, sunlit air on the left where the butterflies fly.
  const canopyEye = new THREE.Vector3(treeSpot.x - 25, 44, treeSpot.z + 40);
  const canopyLook = new THREE.Vector3(treeSpot.x - 14, 41.5, treeSpot.z);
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
                  .add(
                    new THREE.Vector3((rand() - 0.5) * 7, (rand() - 0.5) * 3, (rand() - 0.5) * 5),
                  ),
          radius: isLow ? 1.5 + rand() * 2 : near ? 0.45 : 1 + rand() * 2.2,
          speed: 0.6 + rand() * 0.5,
        });
      }
    })
    .catch((e) => console.warn("morpho failed to load", e));
  pending.push(morphoReady);

  // ── 02 · the understory ───────────────────────────────────────────────────────
  // A tall jungle tree under the kapok's crown (bare trunk, crown high above); 9 m up a dead
  // limb reaches out into clear air with a big snake wound round it; a live branch, all ferns, grows behind. Under the crown most of the sun is blocked: the light drops as the camera descends.
  const boaSite = new THREE.Vector3(treeSpot.x + 22, 0, treeSpot.z - 4);
  const limbDir = new THREE.Vector3(-1, 0, 0.7).normalize();
  const branchDir = new THREE.Vector3(-0.4, 0, -0.92).normalize();
  const branchYaw = Math.atan2(-branchDir.z, branchDir.x);
  const branchGroup = new THREE.Group();
  branchGroup.rotation.y = branchYaw;
  const thickEnd = new THREE.Vector3(-3.2 * 0.55, -0.12, 0).applyEuler(branchGroup.rotation);
  branchGroup.position
    .copy(boaSite)
    .add(new THREE.Vector3(0, 8.4, 0))
    .sub(thickEnd);
  branchGroup.updateMatrixWorld(true);
  const snakeFrame = constrictorFrame(
    boaSite.clone().addScaledVector(limbDir, 1.9).setY(9.1),
    limbDir.clone().negate(),
  );
  /** A place given in the snake model's own units (constrictor.ts): its head is at [-385, 228, 45]. */
  const bySnake = (x: number, y: number, z: number) =>
    new THREE.Vector3(x, y, z).applyMatrix4(snakeFrame);
  // From a little under its head, so it stands clear of its own coils, seen side-on, the coils going away behind it. The caption is on the left.
  const boaEye = bySnake(-712, 128, 128);
  const boaLook = bySnake(-385, 200, -42);
  const boaEyeNarrow = bySnake(-880, 118, 176);
  const boaLookNarrow = bySnake(-340, 122, 34);
  let boa: ReturnType<typeof buildConstrictor> | null = null;
  // One bark scan for the thin stems, the canopy's trunks and the frogs' twigs, tiling both ways.
  const barkMaps = Promise.all([
    load.texture("/3d/forest/bark_diff.webp", true),
    load.texture("/3d/forest/bark_nor.webp"),
  ]).then(([map, normal]) => {
    for (const t of [map, normal]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
    }
    return { map, normal };
  });
  const understory = Promise.all([
    load.texture("/3d/forest/bark_diff.webp", true),
    load.texture("/3d/forest/bark_nor.webp"),
    load.texture("/3d/forest/bark_rough.webp"),
    load.gltf("/3d/forest/jungle_tree.glb"),
    load.gltf("/3d/forest/constrictor.glb"),
  ])
    .then(([map, normalMap, roughnessMap, host, snakeG]) => {
      const branch = buildBranch({ map, normalMap, roughnessMap });
      branch.mesh.castShadow = branch.mesh.receiveShadow = true;
      branchGroup.add(branch.mesh);
      barkMaps.then((bark) => {
        boa = buildConstrictor(scene, snakeG, bark, { frame: snakeFrame, reach: 2.4 });
      });
      scene.add(branchGroup);
      // Epiphytes: in a rainforest every branch carries ferns and moss, and climbing aroids hang from it.
      const epiphytes = Promise.all([
        load.gltf("/3d/forest/fern_02.glb"),
        load.gltf("/3d/forest/moss_01.glb"),
      ])
        .then(([fern, moss]) => {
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
            [0.75, 0, 0.55, 4.0],
            [1.2, 1, 0.45, 1.2],
          ] as const) {
            const f = pick(fern, k);
            const p2 = along(x);
            f.position.set(p2.x, p2.y + branch.radiusAt((x + 1.76) / 3.2) * 0.92, p2.z);
            f.scale.setScalar(s2);
            f.rotation.y = yaw;
            branchGroup.add(f);
          }
          for (let i = 0; i < 7; i++) {
            const m = pick(moss, i);
            const xm = -1.5 + i * 0.42;
            const p2 = along(xm);
            m.position.set(
              p2.x,
              p2.y + branch.radiusAt((-1.5 + i * 0.42 + 1.76) / 3.2) * 0.97,
              p2.z + (i % 2 ? 0.03 : -0.03),
            );
            m.scale.setScalar(1.4 + (i % 3) * 0.4);
            m.rotation.y = i * 1.3;
            branchGroup.add(m);
          }
          // The aroids root on the branch itself and hang from it (vine.ts), so nothing floats.
          for (const [x, len, yaw] of [
            [-1.35, 1.1, 0.3],
            [-0.55, 0.8, 2.4],
            [0.75, 1.0, 4.1],
            [1.25, 0.7, 1.2],
          ] as const) {
            const v = buildVine(Math.round(yaw * 100));
            const b2 = new THREE.Box3().setFromObject(v);
            const k2 = len / (b2.max.y - b2.min.y);
            v.scale.setScalar(k2);
            v.rotation.y = yaw;
            const p2 = along(x);
            // Its top sits on the branch's flank, just under the bark surface.
            v.position.set(
              p2.x,
              p2.y + 0.03 - (b2.max.y - b2.min.y) * k2,
              p2.z + branch.radiusAt((x + 1.76) / 3.2) * 0.9,
            );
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

  // ── 03 · the forest floor ─────────────────────────────────────────────────────
  // A leaf-cutter trail crosses the litter beside the snake's tree; the lens comes down to ant height.
  const trailCenter = boaSite.clone().add(new THREE.Vector3(-0.6, 0, 3.2));
  let ants: ReturnType<typeof buildAnts> | null = null;
  pending.push(
    load
      .gltf("/3d/forest/ant.glb")
      .then((g) => {
        ants = buildAnts(scene, g, {
          center: trailCenter,
          length: 2.4,
          count: lite ? 70 : 150,
          lite,
        });
      })
      .catch((e) => console.warn("ants failed to load", e)),
  );
  // ── 04 · the chorus ───────────────────────────────────────────────────────────
  // Broad leaves round a wet hollow a little further on; tree frogs sit on them and call.
  const chorusCenter = trailCenter.clone().add(new THREE.Vector3(1.5, 0, -0.9));
  let chorus: ReturnType<typeof buildChorus> | null = null;
  let chapter4 = 0;
  pending.push(
    Promise.all([
      load.gltf("/3d/forest/leaf_frog.glb"),
      load.gltf("/3d/forest/calathea_orbifolia_01.glb"),
      barkMaps,
    ])
      .then(([frog, cal, bark]) => {
        chorus = buildChorus(scene, frog, cal, { center: chorusCenter, count: lite ? 5 : 8, bark });
      })
      .catch((e) => console.warn("chorus failed to load", e)),
  );
  // ── 05 · the flower ───────────────────────────────────────────────────────────
  // A heliconia at the edge of a sunlit gap; the camera looks along view5, side-on to the bird.
  const flowerAt = chorusCenter.clone().add(new THREE.Vector3(1.3, 0, -0.7));
  // (Turned ~27° off the line to the snake's tree, which stands 2.7 m behind: it falls just out of frame.)
  const view5 = new THREE.Vector3(-0.44, 0, -0.9).normalize();
  const face5 = new THREE.Vector3().crossVectors(view5, new THREE.Vector3(0, 1, 0)).normalize();
  let bird: ReturnType<typeof buildHummingbird> | null = null;
  let chapter5 = 0;

  // ── The finale · the stream at night ──────────────────────────────────────────
  // A stream crosses the forest ~20 m beyond the flower, square to the chapter-05 view (the kapok
  // stays well clear of it). The camera leaves the bird in one straight line, forward and to the left
  // (clear of the plants that stand behind the bird), to the near bank.
  const river = buildRiver(scene, {
    center: flowerAt.clone().addScaledVector(view5, 20),
    along: face5,
    halfWidth: 3.5,
    lite,
    understory: ctx.understory,
  });
  const finaleS = -12;
  const finaleEye = river.at(finaleS, 3.5 + 1.9, 1.35);
  const finaleLook = river.at(finaleS + 3.2, -(3.5 + 2), 0.95);
  const finaleEyeNarrow = river.at(finaleS - 0.4, 3.5 + 3.2, 1.6);
  const finaleLook5Narrow = river.at(finaleS + 1.6, -(3.5 + 1.5), 0.85);
  const flowerEye5 = flowerAt.clone().addScaledVector(view5, -0.6);
  // The way in stays clear of bank plants (river.ts) and of the glade's plants (humming.ts).
  const finaleWay: [THREE.Vector3, THREE.Vector3][] = [
    [flowerEye5, finaleEye],
    [flowerEye5, finaleEyeNarrow],
  ];
  // ── 06 · the hollow ────────────────────────────────────────────────────────────
  // A strangler fig stands between the flower and the stream, with a gap facing each:
  // the camera walks in through one, looks up at the roosting bats, and the finale leaves by the other.
  // It stands off to the side of the straight line, away from the stream, so the gaps are ~110° apart:
  // walking in, the eye meets the far wall (not the open stream bed through the other gap).
  const wayDir = finaleEye.clone().sub(flowerEye5).setY(0);
  const awayFromStream = new THREE.Vector3(-wayDir.z, 0, wayDir.x).normalize();
  if (awayFromStream.dot(view5) > 0) awayFromStream.negate();
  const hollowC = flowerEye5
    .clone()
    .lerp(finaleEye, 0.5)
    .addScaledVector(awayFromStream, wayDir.length() * 0.35)
    .setY(0);
  const doorIn = flowerEye5.clone().sub(hollowC).setY(0).normalize();
  // ── 07–09 · upstream of the fig, before the bank (V57–V59) ────────────────────────────
  // In the stream's own frame (s along it, d out from its middle towards the flower): the fig stands
  // at about s −12, d 17. The walk goes out of the fig to a shaft of sun (07), on to the giant's foot (08),
  // back towards the water as the light goes (09), then down to the bank (the finale, s −12, d 5.4).
  // The sun comes from upstream (+s) and high: seen from the stream side, the shaft slants up across
  // the frame with the forest behind it.
  // Glasswings are 6 cm across: the lens comes to within a metre of them.
  const beamAt = river.at(-15.8, 14.6, 0);
  const eye7 = river.at(-15.8, 13.85, 0.62);
  const look7 = beamAt.clone().setY(0.52);
  const eye7Narrow = river.at(-15.8, 13.45, 1.05);
  const look7Narrow = beamAt.clone().setY(0.3);
  // The nest hangs on the giant's flank, a little above eye height; its exact place comes from the bark
  // (nest.ts casts a ray from `nestFrom` to `nestAim`), and the shot is laid out from there.
  const eye8 = river.at(-19.1, 11.7, 1.5);
  const nestFrom = eye8.clone().setY(2.25);
  const nestAim = giantSpot.clone().add(new THREE.Vector3(1.5, 2.25, 0.5));
  const eye8Narrow = eye8.clone();
  const look8 = nestAim.clone();
  const look8Wide = nestAim.clone();
  const placeNestShot = (c: THREE.Vector3, out: THREE.Vector3) => {
    const side = new THREE.Vector3(out.z, 0, -out.x);
    eye8.copy(c).addScaledVector(out, 2.6).addScaledVector(side, 0.3).setY(1.6);
    eye8Narrow.copy(c).addScaledVector(out, 3.3).addScaledVector(side, 0.25).setY(1.8);
    look8.copy(c).setY(c.y - 0.62);
    // On a wide screen the caption is on the left: aim to the left of the nest so it stands to the right.
    const f = c.clone().sub(eye8).setY(0).normalize();
    look8Wide
      .copy(c)
      .add(new THREE.Vector3(f.z, 0, -f.x).multiplyScalar(0.56))
      .setY(c.y - 0.06);
  };
  /** Where the stream comes down its ledge (metres along it, upstream of the bank). */
  const FALL_S = -28.5;
  const eye9 = river.at(-17.5, 8.6, 1.35);
  const swarmAt = river.at(-20.5, 7.4, 0);
  const look9 = river.at(-20.5, 6.8, 0.9);
  // On a wide screen the caption is on the left, so the waterfall stands right of the middle.
  const look9Wide = river.at(-20.5, 7.5, 0.93);
  const doorOut = eye7.clone().sub(hollowC).setY(0).normalize();
  const acrossHollow = new THREE.Vector3(-doorIn.z, 0, doorIn.x);
  // The way now bends at the fig: flower → hollow → bank. The glade keeps its plants off it.
  finaleWay.length = 0;
  const walk: [THREE.Vector3, THREE.Vector3][] = [
    [hollowC.clone(), eye7],
    [eye7, eye8],
    [eye7Narrow, eye8Narrow],
    [eye8, eye9],
    [eye8Narrow, eye9],
    [eye9, finaleEye],
    [eye9, finaleEyeNarrow],
  ];
  finaleWay.push([flowerEye5, hollowC.clone().setY(flowerEye5.y)], ...walk);
  finaleWay.push([
    hollowC.clone().addScaledVector(acrossHollow, -1.7),
    hollowC.clone().addScaledVector(acrossHollow, 1.7),
  ]);
  let hollow: ReturnType<typeof buildHollow> | null = null;
  let chapter6 = 0;
  pending.push(
    Promise.all([
      load.gltf("/3d/forest/bat.glb"),
      load.texture("/3d/forest/bark_diff.webp", true),
      load.texture("/3d/forest/bark_nor.webp"),
      load.texture("/3d/forest/bark_rough.webp"),
    ])
      .then(([batG, map, normal, rough]) => {
        hollow = buildHollow(scene, batG, {
          center: hollowC,
          doorIn,
          doorOut,
          lite,
          bark: { map, normal, rough },
        });
      })
      .catch((e) => console.warn("hollow failed to load", e)),
  );
  river.plantBanks(walk);

  // 07 · a shaft of sun through a gap in the canopy, a few broad leaves in it, glasswings gathering.
  const sunLight = scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as
    THREE.DirectionalLight | undefined;
  const sunFrom = sunLight
    ? sunLight.position.clone().sub(sunLight.target.position).normalize()
    : new THREE.Vector3(0.3, 1, 0.2).normalize();
  const beam = buildBeam(scene, beamAt, sunFrom, lite);
  const perchPlants: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    // Broad, smooth leaves to settle on (the pool's calatheas).
    const o = ctx.understory(0.36 + i * 0.045, false);
    o.position.copy(beamAt).add(new THREE.Vector3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3));
    o.rotation.y = a * 2.3;
    o.scale.setScalar(1.0 + (i % 2) * 0.25);
    o.userData.keep = true;
    scene.add(o);
    perchPlants.push(o);
  }
  // Behind the shaft, as seen from the lens: a bank of shrubs, so the wings show against green, not bare floor.
  {
    const back = beamAt.clone().sub(eye7).setY(0).normalize();
    const side = new THREE.Vector3(-back.z, 0, back.x);
    for (let i = 0; i < 7; i++) {
      const o = ctx.understory(0.11 + i * 0.13, i % 3 !== 0);
      o.position
        .copy(beamAt)
        .addScaledVector(back, 1.6 + (i % 3) * 0.9)
        .addScaledVector(side, (i - 3) * 0.75);
      o.rotation.y = i * 1.7;
      o.scale.setScalar(i % 3 !== 0 ? 1.1 : 1.6);
      o.userData.keep = true;
      scene.add(o);
    }
  }
  const glasswings = buildGlasswings(scene, {
    center: beamAt,
    sunDir: sunFrom.clone().negate(),
    perchOn: perchPlants,
    lite,
  });
  {
    // The lens settles on the leaves they really sit on, a hand's width right of the middle on a wide
    // screen (the caption is on the left).
    const heart = glasswings.heart(eye7);
    const f = heart.clone().sub(eye7).setY(0).normalize();
    const left = new THREE.Vector3(f.z, 0, -f.x);
    const layOut = (at: THREE.Vector3, one: THREE.Vector3) => {
      look7
        .copy(at)
        .addScaledVector(left, 0.12)
        .setY(at.y + 0.02);
      eye7
        .copy(at)
        .addScaledVector(f, -0.36)
        .setY(at.y + 0.15);
      look7Narrow.copy(one).setY(one.y - 0.045);
      eye7Narrow
        .copy(one)
        .addScaledVector(f, -0.34)
        .setY(one.y + 0.17);
    };
    layOut(heart, heart);
    const seen = glasswings.gather(heart, [eye7, eye7Narrow]);
    layOut(seen.middle, seen.first);
  }

  // 08 · the termites' nest on the flank of the giant kapok.
  const nestReady = Promise.all([
    ctx.giant,
    load.texture("/3d/forest/carton_diff.webp", true),
    load.texture("/3d/forest/carton_nor.webp"),
    load.texture("/3d/forest/carton_arm.webp"),
    barkMaps,
  ])
    .then(([tree, diff, nor, arm, bark]) => {
      const nest = buildNest(scene, tree, { diff, nor, arm }, bark, {
        from: nestFrom,
        aim: nestAim,
        lite,
      });
      if (!nest) return;
      placeNestShot(nest.center, nest.out);
    })
    .catch((e) => console.warn("nest failed to load", e));
  pending.push(nestReady);

  // The stream's own waterfall, upstream (fall.ts), in view as the walk turns back to the water.
  let fall: ReturnType<typeof buildFall> | null = null;
  pending.push(
    Promise.all([
      load.texture("/3d/forest/ledge_diff.webp", true),
      load.texture("/3d/forest/ledge_nor.webp"),
      load.texture("/3d/forest/ledge_disp.webp"),
      load.gltf("/3d/forest/cliff_a.glb"),
      load.gltf("/3d/forest/cliff_b.glb"),
      load.gltf("/3d/forest/moss_rocks.glb"),
      load.gltf("/3d/forest/ledge_fern.glb"),
    ])
      .then(([diff, nor, disp, cliffA, cliffB, stones, fern]) => {
        const floor = scene.children.find((o) => {
          const g = (o as THREE.Mesh).geometry as THREE.PlaneGeometry | undefined;
          return g?.type === "PlaneGeometry" && g.parameters.width >= 400;
        }) as THREE.Mesh | undefined;
        fall = buildFall(scene, river, {
          s: FALL_S,
          cliffs: [cliffA, cliffB],
          rock: { diff, nor, disp },
          stones,
          fern,
          air: ctx.air,
          litter: (floor?.material as THREE.MeshStandardMaterial | undefined)?.map ?? null,
          understory: ctx.understory,
          lite,
        });
        river.setFlow(fall.splashes, fall.stones);
      })
      .catch((e) => console.warn("waterfall failed to load", e)),
  );

  // The closed canopy over it all, its trunks clear of the walk and its crowns clear of the flight.
  let canopy: ReturnType<typeof buildCanopy> | null = null;
  pending.push(
    Promise.all([barkMaps, simplifierReady, nestReady])
      .then(([bark]) => {
        const canopyLast = canopyEye.clone().lerp(canopyDrift, 0.6);
        const chorusEye = chorusCenter.clone().add(new THREE.Vector3(0, 0, 0.9));
        canopy = buildCanopy(scene, {
          lite,
          bark,
          giant: giantSpot,
          stand,
          sunDir: ctx.sunDir,
          understory: ctx.understory,
          clear: {
            flight: [
              [stand, canopyEye],
              [canopyEye, canopyLast],
              [canopyLast, boaEye],
              [canopyLast, boaEyeNarrow],
            ],
            walk: [
              [boaEye, trailCenter],
              [trailCenter, chorusEye],
              [chorusEye, flowerEye5],
              ...finaleWay,
            ],
            look: [
              [eye8, look8],
              [eye8Narrow, look8],
              [eye9, river.at(FALL_S + 2, 1.5)],
              [finaleEye, finaleLook],
            ],
            eyes: [eye7, eye8, eye8Narrow, eye9, finaleEye, finaleEyeNarrow],
            spots: [
              { x: boaSite.x, z: boaSite.z, trunk: 3.2, crown: 4 },
              { x: flowerAt.x, z: flowerAt.z, trunk: 2.6, crown: 3 },
              { x: hollowC.x, z: hollowC.z, trunk: 5, crown: 0 },
              { x: beamAt.x, z: beamAt.z, trunk: 1.8, crown: 2 },
              // Open air in front of the waterfall and over it.
              ...[-6, 0, 6].map((d) => {
                const p = river.at(FALL_S - 3, d);
                return { x: p.x, z: p.z, trunk: 5, crown: 4 };
              }),
              ...[-23, -19].map((q) => {
                const p = river.at(q, 2);
                return { x: p.x, z: p.z, trunk: 5, crown: 5 };
              }),
            ],
            river: river.local,
            fig: { x: hollowC.x, z: hollowC.z, top: HOLLOW_H },
          },
        });
      })
      .catch((e) => console.warn("canopy failed to build", e)),
  );

  // 09 · fireflies waking in the undergrowth as the light goes (the same fireflies as the stream's).
  river.addSwarm(swarmAt, 3.2, lite ? 40 : 80);
  pending.push(
    Promise.all([load.gltf("/3d/forest/hummingbird.glb"), load.gltf("/3d/forest/heliconia.glb")])
      .then(([g, hel]) => {
        const light = scene.children.find(
          (o) => (o as THREE.DirectionalLight).isDirectionalLight,
        ) as THREE.DirectionalLight | undefined;
        const sunDir = light
          ? light.position.clone().sub(light.target.position).normalize()
          : new THREE.Vector3(0.3, 1, 0.2).normalize();
        // Keep the camera's way in from the chorus (and the chorus itself) clear of the glade's plants.
        const chorusEye = chorusCenter.clone().add(new THREE.Vector3(-0.3, 0, 0.7));
        const chorusEyeNarrow = chorusCenter.clone().add(new THREE.Vector3(0.04, 0, 1.05));
        const flowerEye = flowerAt.clone().addScaledVector(view5, -0.6);
        bird = buildHummingbird(scene, g, hel, {
          at: flowerAt,
          view: view5,
          sunDir,
          keepClear: [
            [chorusEye, flowerEye],
            [chorusEyeNarrow, flowerEye],
            [chorusCenter, chorusCenter],
            ...finaleWay,
          ],
          camera,
          understory: ctx.understory,
          lite,
        });
      })
      .catch((e) => console.warn("hummingbird failed to load", e)),
  );
  const strayInfo = { x: 0, y: 0, visible: false };
  let chapter3 = 0;
  let inCh3 = false;
  let inCh5 = false;
  const projectTmp = new THREE.Vector3();

  const sun = scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as
    THREE.DirectionalLight | undefined;
  const sunBase = sun?.intensity ?? 3;
  const envBase = scene.environmentIntensity;
  const fog = scene.fog instanceof THREE.FogExp2 ? scene.fog : null;
  const fogBase = fog?.density ?? 0;
  const fogColorBase = fog ? fog.color.clone() : new THREE.Color();
  const sunColorBase = sun ? sun.color.clone() : new THREE.Color();
  const moon = new THREE.Color(0xa9bcff);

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
  const yaw0 = Math.atan2(-(giantSpot.x - stand.x), -(giantSpot.z - stand.z));
  const pitch0 = Math.atan2(30 - stand.y, Math.hypot(giantSpot.x - stand.x, giantSpot.z - stand.z));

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

  // ── The air (V73): bright and open above the crowns, dim and green under them. ─────────────────────
  const dome = scene.children.find((o) => o.renderOrder === -10) as THREE.Mesh | undefined;
  const domeU = (dome?.material as THREE.ShaderMaterial | undefined)?.uniforms;
  const hemi = scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as
    THREE.HemisphereLight | undefined;
  const openAir = new THREE.Color(0xb3c3c4);
  const underAir = new THREE.Color(0x31402f);
  let nightNow = 0;
  /** How strongly the shafts of sun stand in the air (ForestStage gives it to lib/air.ts). */
  let beamNow = 0;
  /** After a shot has set its own light: what the canopy does to it. `inside`: past chapter 01. */
  function setAir(inside: number, y: number) {
    const above = THREE.MathUtils.smoothstep(y, 7, 26);
    const under = inside * (1 - THREE.MathUtils.smoothstep(y, 13, 32));
    const day = 1 - nightNow;
    if (domeU) {
      domeU.uOpen.value = above;
      domeU.uDim.value = lerp(1, 0.6, under * day);
    }
    if (fog) {
      fog.color.lerp(openAir, above).lerp(underAir, under * day);
      fog.density *= lerp(1, 0.72, above);
      // The sky's mist is the same air as the ground's, so no line shows where they meet.
      if (domeU) (domeU.uFog.value as THREE.Color).copy(fog.color);
    }
    // (Inside the hollow fig, 06, the eye has had time to get used to the dark.)
    scene.environmentIntensity *= lerp(1, 0.6 + 0.55 * chapter6, under * day);
    // By night the moon reaches the open water and the banks, and the canopy keeps the rest dark.
    if (hemi) hemi.intensity *= lerp(2.6, lerp(1, 0.55, under), day);
    // Where the sun does get through, it is full sun: the light pattern itself is in atmosphere.ts.
    if (sun) sun.intensity = lerp(sun.intensity, Math.max(sun.intensity, sunBase), under * day);
    canopy?.setHeight(y);
    beamNow = 0.0095 * sunBase * under * day * day * day;
  }

  /** 03 · the camera of chapter 03 at progress u (also where chapter 04 starts). */
  function shot3(u: number, lens: Lens) {
    // 03: one straight line down from the snake to ant height, beside the trail.
    const narrow = camera.aspect < 0.8;
    const from = narrow ? boaEyeNarrow : boaEye;
    const fromLook = narrow ? boaLookNarrow : boaLook;
    const col = ants?.column ?? trailCenter;
    const eye = col
      .clone()
      .add(new THREE.Vector3(0.05, narrow ? 0.16 : 0.12, narrow ? 0.42 : 0.32));
    const go = smoothEase(clamp01(u / 0.4));
    camPos.copy(from).lerp(eye, go);
    const a0 = anglesTo(from, fromLook);
    // The lens drifts with the ant that leaves, keeping it in frame.
    const follow = smoothEase(clamp01((u - 0.5) / 0.3));
    const look = col.clone().add(new THREE.Vector3(0, 0.01, 0.02));
    if (ants) {
      // On a wide screen the caption is on the left, so the ant is kept right of the middle.
      const aim = ants.strayPos.clone();
      if (!narrow) aim.x -= 0.036;
      look.lerp(aim, follow);
    }
    // …and moves in on it (still one straight line: towards the ant).
    if (ants)
      camPos.lerp(ants.strayPos.clone().add(new THREE.Vector3(0, 0.022, 0.056)), follow * 0.9);
    const a1 = anglesTo(eye, look);
    const turn = smoothEase(clamp01(u / 0.42));
    camera.rotation.set(lerp(a0.pitch, a1.pitch, turn), blendYaw(a0.yaw, a1.yaw, turn), 0, "YXZ");
    camera.fov = lerp(34, 32, go);
    // Focus: on the column, then it follows the one ant that leaves.
    const strayD = ants ? camPos.distanceTo(ants.strayPos) : 0.3;
    const colD = camPos.distanceTo(col);
    lens.focus = lerp(
      lerp(camPos.distanceTo(fromLook), colD, smoothEase(clamp01((u - 0.25) / 0.2))),
      strayD,
      smoothEase(clamp01((u - 0.5) / 0.15)),
    );
    // This close, only a small aperture keeps a whole ant sharp.
    lens.fNumber = lerp(lerp(2.8, 3.5, go), 22, follow);
    if (sun) sun.intensity = sunBase * lerp(0.3, 0.8, follow);
    scene.environmentIntensity = envBase * lerp(0.65, 1.1, follow);
  }

  /** 05 · one straight move from the chorus to the heliconia, side-on to the hummingbird. */
  function shot5(u: number, lens: Lens) {
    shot4(1, scratchLens);
    const p0 = camPos.clone();
    const pitch0 = camera.rotation.x;
    const yaw0b = camera.rotation.y;
    const narrow = camera.aspect < 0.8;
    const subject = bird ? bird.subject : flowerAt.clone().setY(0.8);
    // Desktop: the bird and the bract sit right of the text; phone: centred, above the text.
    const look = subject
      .clone()
      .addScaledVector(face5, narrow ? 0 : -0.085)
      .add(new THREE.Vector3(0, narrow ? -0.06 : 0, 0));
    const eye = look
      .clone()
      .addScaledVector(view5, narrow ? -0.66 : -0.5)
      .add(new THREE.Vector3(0, 0.035, 0));
    const go = smoothEase(clamp01(u / 0.35));
    camPos.copy(p0).lerp(eye, go);
    const a1 = anglesTo(eye, look);
    camera.rotation.set(lerp(pitch0, a1.pitch, go), blendYaw(yaw0b, a1.yaw, go), 0, "YXZ");
    camera.fov = lerp(narrow ? 36 : 31, 30, go);
    lens.focus = lerp(
      scratchLens.focus,
      camPos.distanceTo(subject),
      smoothEase(clamp01((u - 0.15) / 0.2)),
    );
    // Close up, a small aperture keeps the whole bird sharp; the glade behind melts into bokeh.
    lens.fNumber = lerp(9, 8, go);
    chapter5 = u;
    // Out of the shade into a sunlit gap: more direct sun, clearer air.
    const glade = smoothEase(clamp01(u / 0.4));
    if (sun) sun.intensity = sunBase * lerp(0.32, 0.95, glade);
    scene.environmentIntensity = envBase * lerp(0.65, 0.85, glade);
    if (fog) fog.density = fogBase * lerp(1, 0.2, glade);
  }

  /** 04 · one straight move from the ant to the chorus of tree frogs. */
  const shot3End = { pos: new THREE.Vector3(), pitch: 0, yaw: 0, fov: 32 };
  const scratchLens: Lens = { focus: 1, fNumber: 4 };
  function shot4(u: number, lens: Lens) {
    shot3(1, scratchLens);
    shot3End.pos.copy(camPos);
    shot3End.pitch = camera.rotation.x;
    shot3End.yaw = camera.rotation.y;
    const narrow = camera.aspect < 0.8;
    // Above and in front of the hollow, looking down at the calling frogs.
    // Desktop: the frogs sit right of the text (look a little left of them); phone: centred above it.
    const eye = chorusCenter
      .clone()
      .add(new THREE.Vector3(narrow ? 0.04 : -0.3, narrow ? 0.72 : 0.52, narrow ? 1.05 : 0.66));
    const look = chorusCenter
      .clone()
      .add(new THREE.Vector3(narrow ? 0 : -0.26, narrow ? 0.12 : 0.22, -0.12));
    const go = smoothEase(clamp01(u / 0.4));
    camPos.copy(shot3End.pos).lerp(eye, go);
    const a1 = anglesTo(eye, look);
    camera.rotation.set(
      lerp(shot3End.pitch, a1.pitch, go),
      blendYaw(shot3End.yaw, a1.yaw, go),
      0,
      "YXZ",
    );
    camera.fov = lerp(32, narrow ? 36 : 31, go);
    // Focus: the first frog that calls, then the aperture closes as the others join, until all are sharp.
    const first = chorus ? chorus.firstPos : look;
    lens.focus = lerp(
      scratchLens.focus,
      camPos.distanceTo(first),
      smoothEase(clamp01((u - 0.2) / 0.2)),
    );
    lens.focus = lerp(lens.focus, camPos.distanceTo(look), smoothEase(clamp01((u - 0.55) / 0.25)));
    lens.fNumber = lerp(2.8, 9, smoothEase(clamp01((u - 0.5) / 0.35)));
    chapter4 = u;
    if (sun) sun.intensity = sunBase * 0.32;
    scene.environmentIntensity = envBase * 0.65;
  }

  /** 06 · one straight walk from the flower into the fig's hollow; then the lens looks up. */
  const shot6Light = { sun: 0, env: 0 };
  function shot6(u: number, lens: Lens) {
    shot5(1, scratchLens);
    const p0 = camPos.clone();
    const pitch0 = camera.rotation.x;
    const yaw0b = camera.rotation.y;
    const fov0 = camera.fov;
    const eye = hollow ? hollow.eyeIn : hollowC.clone().setY(1.5);
    const lookWide = hollow ? hollow.lookUp : hollowC.clone().setY(7.5);
    // On a narrow (portrait) screen the caption fills the lower half: aim lower, so the colony rides
    // higher in the frame.
    const look = camera.aspect < 0.8 ? lookWide.clone().setY(3.0) : lookWide;
    const go = smoothEase(clamp01(u / 0.5));
    camPos.copy(p0).lerp(eye, go);
    const a1 = anglesTo(eye, look);
    // The heading comes round to the fig early in the walk; the lens tilts up once inside.
    const yawT = smoothEase(clamp01((u - 0.03) / 0.32));
    const tilt = smoothEase(clamp01((u - 0.25) / 0.45));
    camera.rotation.set(lerp(pitch0, a1.pitch, tilt), blendYaw(yaw0b, a1.yaw, yawT), 0, "YXZ");
    camera.fov = lerp(fov0, 58, smoothEase(clamp01((u - 0.2) / 0.5)));
    lens.focus = lerp(scratchLens.focus, 4.5, smoothEase(clamp01((u - 0.15) / 0.4)));
    lens.fNumber = lerp(scratchLens.fNumber, 5.6, go);
    chapter6 = u;
    // Inside the fig the light comes in through the gaps: less sun, less sky.
    const inside = smoothEase(clamp01((u - 0.25) / 0.3));
    shot6Light.sun = sunBase * lerp(0.95, 0.5, inside);
    shot6Light.env = envBase * lerp(0.85, 0.55, inside);
    if (sun) sun.intensity = shot6Light.sun;
    scene.environmentIntensity = shot6Light.env;
  }

  // ── Light, handed on from chapter to chapter: day in the fig, the shaft of sun, late afternoon at the
  // nest, dusk as the fireflies wake, night on the stream. Each shot starts from the last one's end.
  type Light = { sun: number; env: number; fog: number; night: number; beam: number };
  const lightOf = (shot6End: { sun: number; env: number }): Light => ({
    sun: shot6End.sun,
    env: shot6End.env,
    fog: 1,
    night: 0,
    beam: 1,
  });
  const L7: Light = { sun: sunBase * 0.9, env: envBase * 0.75, fog: 1, night: 0, beam: 1 };
  const L8: Light = { sun: sunBase * 0.7, env: envBase * 0.7, fog: 1.05, night: 0.08, beam: 0.55 };
  const L9: Light = { sun: sunBase * 0.4, env: envBase * 0.26, fog: 1.12, night: 0.72, beam: 0 };
  const LN: Light = { sun: sunBase * 0.62, env: envBase * 0.36, fog: 1.15, night: 1, beam: 0 };
  const mixLight = (a: Light, b: Light, t: number): Light => ({
    sun: lerp(a.sun, b.sun, t),
    env: lerp(a.env, b.env, t),
    fog: lerp(a.fog, b.fog, t),
    night: lerp(a.night, b.night, t),
    beam: lerp(a.beam, b.beam, t),
  });
  function applyLight(L: Light) {
    river.setNight(L.night);
    nightNow = L.night;
    beam.setStrength(L.beam);
    if (sun) {
      sun.intensity = L.sun;
      sun.color.copy(sunColorBase).lerp(moon, L.night);
    }
    scene.environmentIntensity = L.env;
    if (fog) {
      fog.density = fogBase * L.fog;
      fog.color.copy(fogColorBase).lerp(river.nightSky, L.night);
    }
  }

  /** One chapter's move: a straight line from the last chapter's end pose to `eye`, the heading coming
   *  round to `look` once moving, the lens and the light easing with it. */
  function move(
    u: number,
    lens: Lens,
    from: (lens: Lens) => Light,
    eye: THREE.Vector3,
    look: THREE.Vector3,
    o: { fov: number; fNumber: number; light: Light; goEnd?: number; lightEnd?: number },
  ): Light {
    const L0 = from(scratchLens);
    const focus0 = scratchLens.focus;
    const fn0 = scratchLens.fNumber;
    const p0 = camPos.clone();
    const pitch0 = camera.rotation.x;
    const yaw0b = camera.rotation.y;
    const fov0 = camera.fov;
    const go = smoothEase(clamp01(u / (o.goEnd ?? 0.5)));
    camPos.copy(p0).lerp(eye, go);
    const a1 = anglesTo(eye, look);
    const turn = smoothEase(clamp01((u - 0.05) / 0.5));
    camera.rotation.set(lerp(pitch0, a1.pitch, turn), blendYaw(yaw0b, a1.yaw, turn), 0, "YXZ");
    camera.fov = lerp(fov0, o.fov, go);
    lens.focus = lerp(focus0, eye.distanceTo(look), smoothEase(clamp01((u - 0.15) / 0.45)));
    lens.fNumber = lerp(fn0, o.fNumber, go);
    const L = mixLight(L0, o.light, smoothEase(clamp01(u / (o.lightEnd ?? 0.7))));
    applyLight(L);
    return L;
  }

  /** 07 · out of the fig through its far gap, to the glasswings in the shaft of sun. */
  function shot7(u: number, lens: Lens) {
    return move(
      u,
      lens,
      (l) => {
        shot6(1, l);
        return lightOf(shot6Light);
      },
      // On a narrow screen the caption fills the lower half: stand a little higher and further back and
      // look down onto the leaves, so the wings sit in the upper half.
      camera.aspect < 0.8 ? eye7Narrow : eye7,
      camera.aspect < 0.8 ? look7Narrow : look7,
      // f/11: enough depth that the leaves and wings around the focus read, not just a blur.
      { fov: 32, fNumber: 11, light: L7 },
    );
  }
  /** 08 · on to the giant kapok's foot, and the nest on its flank. */
  function shot8(u: number, lens: Lens) {
    const narrow = camera.aspect < 0.8;
    const eye = narrow ? eye8Narrow : eye8;
    return move(u, lens, (l) => shot7(1, l), eye, narrow ? look8 : look8Wide, {
      fov: narrow ? 42 : 38,
      fNumber: 5.6,
      light: L8,
      lightEnd: 1,
    });
  }
  /** 09 · back towards the water as the light goes; fireflies begin in the undergrowth. */
  function shot9(u: number, lens: Lens) {
    return move(u, lens, (l) => shot8(1, l), eye9, camera.aspect < 0.8 ? look9 : look9Wide, {
      fov: 50,
      fNumber: 2.8,
      light: L9,
      goEnd: 0.55,
      lightEnd: 0.95,
    });
  }
  /** The finale · down to the stream's bank, into the night. */
  function shotFinale(u: number, lens: Lens) {
    const narrow = camera.aspect < 0.8;
    move(
      u,
      lens,
      (l) => shot9(1, l),
      narrow ? finaleEyeNarrow : finaleEye,
      narrow ? finaleLook5Narrow : finaleLook,
      {
        fov: 46,
        fNumber: 5.6,
        light: LN,
        goEnd: 0.55,
        lightEnd: 0.5,
      },
    );
    chapter5 = 1;
  }

  let cull: ReturnType<typeof cullTiny> | null = null;
  function update(g: number, time: number, lens: Lens) {
    const own = placeCamera(g, time, lens);
    // The creatures move after the camera is placed (some, like the glints, depend on where it is).
    animate(time);
    cull?.(camera);
    return own;
  }

  /** Places the camera for progress g; returns false while the opening still owns it (g ≤ 1). */
  function placeCamera(g: number, time: number, lens: Lens) {
    // The stream's mirror runs where the camera is near it: the frogs' chorus by the water (04), and
    // from the walk back (09) through the finale. Elsewhere it is the same water without the mirror.
    river.setReflect((g > 3.7 && g < 5.3) || g > FINALE_AT - 1);
    inCh3 = g > 3 && g <= 4;
    inCh5 = g > 5 && g <= 6;
    chapter6 = 0;
    if (fog) {
      fog.density = fogBase;
      fog.color.copy(fogColorBase);
    }
    sun?.color.copy(sunColorBase);
    river.setNight(0);
    nightNow = 0;
    beam.setStrength(1);
    beamNow = 0;
    if (g <= 1) {
      setAir(0, stand.y);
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
        camPos.distanceTo(giantSpot),
        Math.max(2.5, camPos.distanceTo(flyZone) * 0.8),
        f,
      );
      lens.fNumber = lerp(9, 4, f);
      if (sun) sun.intensity = sunBase;
      scene.environmentIntensity = envBase;
    } else if (g <= 3) {
      const u = clamp01(g - 2);
      // 02: one straight line down from the canopy to the snake, then hold on it.
      const go = smoothEase(clamp01(u / 0.62));
      // On a narrow (portrait) screen the lens stands a little further back, centred on the head.
      const narrow = camera.aspect < 0.8;
      const eye = narrow ? boaEyeNarrow : boaEye;
      const look = narrow ? boaLookNarrow : boaLook;
      camPos.copy(canopyEnd).lerp(eye, go);
      const end = anglesTo(eye, look);
      const turn = smoothEase(clamp01((u - 0.05) / 0.6));
      camera.rotation.set(
        lerp(canopyEndAng.pitch, end.pitch, turn),
        blendYaw(canopyEndAng.yaw, end.yaw, turn),
        0,
        "YXZ",
      );
      camera.fov = lerp(40, 34, go);
      const f = smoothEase(clamp01((u - 0.45) / 0.2));
      lens.focus = lerp(Math.max(3, camPos.distanceTo(look)), camPos.distanceTo(look), f);
      lens.fNumber = lerp(5.6, 2.8, f);
      // Below the crown: the canopy takes most of the direct sun.
      const under = smoothEase(clamp01((u - 0.2) / 0.4));
      if (sun) sun.intensity = lerp(sunBase, sunBase * 0.35, under);
      scene.environmentIntensity = lerp(envBase, envBase * 0.7, under);
    } else if (g <= 4) {
      chapter3 = clamp01(g - 3);
      shot3(chapter3, lens);
    } else if (g <= 5) {
      chapter3 = 1;
      shot4(clamp01(g - 4), lens);
    } else if (g <= 6) {
      chapter3 = 1;
      chapter6 = 0;
      shot5(clamp01(g - 5), lens);
    } else if (g <= 7) {
      chapter3 = 1;
      shot6(clamp01(g - 6), lens);
    } else if (g <= 8) {
      chapter3 = 1;
      shot7(clamp01(g - 7), lens);
    } else if (g <= 9) {
      chapter3 = 1;
      shot8(clamp01(g - 8), lens);
    } else if (g <= FINALE_AT) {
      chapter3 = 1;
      shot9(clamp01(g - 9), lens);
    } else {
      chapter3 = 1;
      shotFinale(clamp01(g - FINALE_AT), lens);
    }
    setAir(g > 2 ? 1 : 0, camPos.y);
    const still = g > 3.4 ? 0.0004 : g > 2.5 ? 0.002 : 0.02;
    camPos.x += Math.sin(time * 0.5) * still;
    camPos.y += Math.sin(time * 0.7 + 1) * still * 0.75;
    camera.position.copy(camPos);
    camera.updateProjectionMatrix();
    return true;
  }

  /** The creatures live all the time, whether or not the camera is with them. */
  let lastT = 0;
  function animate(time: number) {
    const dt = Math.min(0.05, Math.max(0, time - lastT));
    lastT = time;
    boa?.update(time);
    ants?.update(time, chapter3);
    chorus?.update(dt, time, chapter4);
    bird?.update(dt, time, chapter5);
    hollow?.update(dt, time, chapter6);
    glasswings.update(dt, time);
    beam.update(time);
    const px = innerHeight * Math.min(devicePixelRatio, 1.25);
    river.update(time, camera, px);
    fall?.update(time, hemi, sun, px);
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

  /** Screen position of the ant that leaves (for its DOM label). */
  function stray() {
    strayInfo.visible = false;
    if (!ants || !inCh3 || chapter3 < 0.55) return strayInfo;
    projectTmp.copy(ants.strayPos).setY(0.006).project(camera);
    strayInfo.x = projectTmp.x * 0.5 + 0.5;
    strayInfo.y = 0.5 - projectTmp.y * 0.5;
    strayInfo.visible =
      projectTmp.z < 1 && Math.abs(projectTmp.x) < 1 && Math.abs(projectTmp.y) < 1;
    return strayInfo;
  }

  /** How slowed down time is in chapter 05 (0 = real time, 1 = fully slowed), for its DOM tag. */
  const slow = () => (inCh5 && bird ? bird.state.slow : 0);

  /** Take anything tall out of the camera's straight lines (and round two chapter spots), so no move
   *  passes through a trunk or a plant. Low ground cover stays: the floor does not show a path. */
  function clearWalk(
    segs: [THREE.Vector3, THREE.Vector3][],
    r: number,
    spots: [THREE.Vector3, number][],
  ) {
    const onSpot = (x: number, z: number) =>
      spots.some(([c, rr]) => Math.hypot(x - c.x, z - c.z) < rr);
    const near = (x: number, z: number) =>
      onSpot(x, z) ||
      segs.some(([a, b]) => {
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const t = clamp01(
          ((x - a.x) * abx + (z - a.z) * abz) / Math.max(1e-6, abx * abx + abz * abz),
        );
        return Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t)) < r;
      });
    const own = (o: THREE.Object3D) => o.userData.keep || o.userData.hollow;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    scene.traverse((o) => {
      const inst = o as THREE.InstancedMesh;
      if (!inst.isInstancedMesh || own(inst)) return;
      if (!inst.geometry.boundingSphere) inst.geometry.computeBoundingSphere();
      const R = inst.geometry.boundingSphere!.radius;
      inst.updateMatrixWorld(true);
      let changed = false;
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, m);
        m.premultiply(inst.matrixWorld).decompose(p, q, sc);
        // Ground cover stays along the way, but nothing leans into the lens where it stops.
        const low = R * Math.max(sc.x, sc.y, sc.z) < 0.5;
        if (low ? R * Math.max(sc.x, sc.y, sc.z) > 0.16 && onSpot(p.x, p.z) : near(p.x, p.z)) {
          inst.setMatrixAt(i, zero);
          changed = true;
        }
      }
      if (changed) inst.instanceMatrix.needsUpdate = true;
    });
    for (const o of scene.children) {
      if (own(o) || (o as THREE.Light).isLight || (o as THREE.InstancedMesh).isInstancedMesh)
        continue;
      if (o.renderOrder === -10 || o.position.lengthSq() === 0) continue;
      if (near(o.position.x, o.position.z)) o.visible = false;
    }
  }

  /** Frog notes begun since the last frame (their place across the arc), for the sound. */
  const frogNotes = () => (chorus ? chorus.takeNotes() : []);

  return {
    update,
    stray,
    slow,
    beams: () => beamNow,
    frogNotes,
    ready: Promise.all(pending).then(() => {
      river.clearBed();
      hollow?.clearGround();
      clearWalk(walk, 0.9, [
        [beamAt, 1.0],
        [eye8, 1.7],
        [eye8.clone().lerp(look8, 0.5), 1.7],
        [eye9, 1.6],
        ...[0.2, 0.4, 0.6, 0.8].map((t): [THREE.Vector3, number] => [
          eye9.clone().lerp(river.at(FALL_S + 2, 1.5), t),
          1.5,
        ]),
      ]);
      const shape = patches(scene);
      const tiny = cullTiny(scene);
      offMirror(scene, river.mirror, 14);
      cull = (cam) => {
        shape(cam);
        tiny(cam);
      };
    }),
  };
}
