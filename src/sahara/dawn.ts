/**
 * Chapters 01 and 02 of the Sahara (V60).
 * 01 · Dawn: a fennec fox on a dune crest, lit by the first sun (the animated fennec by
 *      animalanimator.com, CC BY: its own fur and the alert part of its idle clip).
 * 02 · Early morning: a jerboa hopping home to its burrow after its night out ("Jerboa" by yanix,
 *      CC BY). Fennecs hunt jerboas, so the two share the dawn.
 * Both are in the scene from the first frame (no pop-in). The jerboa hops in real time, each hop a
 * gravity parabola, towards a point the scroll sets, so it never hangs in mid-air when the page stops.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { hop, type Vec3 } from "@/forest/physics";
import { duneHeight } from "./dunes";

/** Where the fox stands: at the brink of a big dune, 14 m above the flat to the west. */
export const FOX_AT = new THREE.Vector2(169.0, 12.0);

/** The jerboa's last stretch home, east to west, ending at its burrow (far enough west to be out of
 *  the big dune's early-morning shadow). */
export const JERBOA_FROM = new THREE.Vector2(120.6, 22.5);
export const BURROW_AT = new THREE.Vector2(117.7, 21.8);

const ground = (p: THREE.Vector2, y = 0) => new THREE.Vector3(p.x, duneHeight(p.x, p.y) + y, p.y);

/** A small disc of sand that follows the dune's surface (for the burrow and the prints). */
function sandPatch(x: number, z: number, r: number, seg: number, lift: number) {
  const g = new THREE.CircleGeometry(r, seg, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const wx = x + p.getX(i);
    const wz = z + p.getZ(i);
    p.setXYZ(i, wx, duneHeight(wx, wz) + lift, wz);
  }
  g.computeVertexNormals();
  return g;
}

/** Normal of the sand at a point (for standing an animal on a slope). */
function sandNormal(x: number, z: number) {
  const e = 0.2;
  return new THREE.Vector3(
    duneHeight(x - e, z) - duneHeight(x + e, z),
    2 * e,
    duneHeight(x, z - e) - duneHeight(x, z + e),
  ).normalize();
}

/** Scale a model so its bounding box has this height, and put its feet at y = 0. */
function fit(root: THREE.Object3D, size: number, axis: "y" | "z") {
  const box = new THREE.Box3().setFromObject(root);
  const s = box.getSize(new THREE.Vector3());
  const k = size / (axis === "y" ? s.y : s.z);
  root.scale.multiplyScalar(k);
  root.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(root);
  const c = b2.getCenter(new THREE.Vector3());
  root.position.sub(new THREE.Vector3(c.x, b2.min.y, c.z));
  const holder = new THREE.Group();
  holder.add(root);
  return holder;
}

/**
 * Fur as hair, not flakes (V80): each hair card is as see-through as its picture says. Which pixels it
 * fills changes from frame to frame, and lib/taa.ts adds the frames up into soft hair.
 */
const furTurn = { value: 0 };
function softFur(mat: THREE.Material) {
  mat.alphaTest = 0;
  mat.alphaHash = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTurn = furTurn;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTurn;")
      .replace(
        "#include <alphahash_fragment>",
        `{ vec2 q = gl_FragCoord.xy + 5.588238 * uTurn;
  float t = fract(52.9829189 * fract(dot(q, vec2(0.06711056, 0.00583715))));
  if (diffuseColor.a * 1.25 < t * 0.92 + 0.05) discard; diffuseColor.a = 1.0; }`,
      );
  };
}

export type Dawn = {
  update: (g: number, dt: number, sunDir: THREE.Vector3, snap: boolean) => void;
};

export function buildDawn(scene: THREE.Scene, { fox, jerboa }: { fox: GLTF; jerboa: GLTF }): Dawn {
  // ----- the fennec: the model's own fur cards and textures; its idle clip runs in real time.
  const foxRoot = fox.scene;
  foxRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      for (const mat of [m.material].flat()) if (/Fur/.test(mat.name)) softFur(mat);
    }
  });
  const foxMixer = new THREE.AnimationMixer(foxRoot);
  const idle = fox.animations.find((a) => /Idle/.test(a.name)) ?? fox.animations[0];
  if (idle) {
    // The watchful part of its clip, there and back (the rest is one long yawn, mouth to the lens):
    // from 7.7 s over the loop's seam to 1.7 s, which are one movement.
    const FPS = 30;
    const at = Array.from({ length: 120 }, (_, i) => (7.7 + i / FPS) % idle.duration);
    const alert = new THREE.AnimationClip(
      "alert",
      -1,
      idle.tracks.map((t): THREE.KeyframeTrack => {
        const from = (
          t as unknown as { createInterpolant: (r: Float32Array) => THREE.Interpolant }
        ).createInterpolant(new Float32Array(t.getValueSize()));
        const values = at.flatMap((x) => Array.from(from.evaluate(x) as ArrayLike<number>));
        const Track = t.constructor as new (
          n: string,
          times: number[],
          v: number[],
        ) => THREE.KeyframeTrack;
        return new Track(
          t.name,
          at.map((_, i) => i / FPS),
          values,
        );
      }),
    );
    foxMixer.clipAction(alert).setLoop(THREE.LoopPingPong, Infinity).play();
  }
  // A fennec stands about 20 cm at the shoulder; its ears reach about 37 cm.
  const foxObj = fit(foxRoot, 0.37, "y");
  const fp = ground(FOX_AT, -0.004);
  foxObj.position.copy(fp);
  // Three-quarters to the lens and looking into the picture, the first sun on its flank. An animal stands upright
  // on a slope, more than square to it.
  const facing0 = new THREE.Vector3(0.85, 0, 0.53).normalize();
  foxObj.rotation.y = Math.atan2(facing0.x, facing0.z);
  const tilt = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    sandNormal(FOX_AT.x, FOX_AT.y)
      .lerp(new THREE.Vector3(0, 1, 0), 0.6)
      .normalize(),
  );
  foxObj.quaternion.premultiply(tilt);
  foxObj.userData.keep = true;
  scene.add(foxObj);

  // The clip holds its nose in the air; a fox on watch looks out level. Its neck and head are turned
  // down by a share each, over whatever the clip does.
  const nod = new THREE.Vector3(0, 1, 0).cross(facing0).normalize();
  const bent = [
    [/^neck_01/, 0.05],
    [/^neck_03/, 0.14],
    [/^head/, 0.24],
  ].flatMap(([re, by]) => {
    let bone: THREE.Object3D | undefined;
    foxRoot.traverse((o) => {
      if (!bone && (re as RegExp).test(o.name)) bone = o;
    });
    return bone ? [{ bone, by: by as number, clip: bone.quaternion.clone() }] : [];
  });
  const pq = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const foxFrame = (dt: number) => {
    for (const b of bent) b.bone.quaternion.copy(b.clip);
    foxMixer.update(dt);
    for (const b of bent) {
      b.clip.copy(b.bone.quaternion);
      b.bone.parent!.getWorldQuaternion(pq);
      turn.setFromAxisAngle(nod, b.by).multiply(pq).premultiply(pq.invert());
      b.bone.quaternion.premultiply(turn);
    }
  };

  // ----- the jerboa and its burrow.
  const jRoot = jerboa.scene;
  jRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      // (The file's material takes no light and leaves no depth, so the sun missed it and the lens
      // blurred it: a lit, solid one in its place.)
      const was = m.material as THREE.MeshBasicMaterial;
      if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
      m.material = new THREE.MeshStandardMaterial({
        map: was.map,
        color: was.color,
        vertexColors: was.vertexColors,
        side: was.side,
        alphaTest: 0.4,
        roughness: 0.9,
      });
    }
  });
  // Nose to tail tip about 30 cm (body 10–12 cm, a long tufted tail).
  const jObj = fit(jRoot, 0.3, "z");
  scene.add(jObj);

  const burrowMat = new THREE.MeshStandardMaterial({
    color: "#1a0e06",
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const hole = new THREE.Mesh(sandPatch(BURROW_AT.x, BURROW_AT.y, 0.045, 20, 0.003), burrowMat);
  scene.add(hole);
  // The sand round the mouth falls away into it, in shade.
  for (const [r, o] of [
    [0.06, 0.4],
    [0.085, 0.22],
  ])
    scene.add(
      new THREE.Mesh(
        sandPatch(BURROW_AT.x, BURROW_AT.y, r, 24, 0.0015),
        new THREE.MeshStandardMaterial({
          color: "#6b3f1f",
          roughness: 1,
          transparent: true,
          opacity: o,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      ),
    );
  // The sand it dug out, in a low fan on the downhill side.
  const spoil = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#c98f58", roughness: 0.95 }),
  );
  spoil.scale.set(1, 0.18, 0.7);
  spoil.position.copy(ground(new THREE.Vector2(BURROW_AT.x - 0.2, BURROW_AT.y + 0.05), -0.01));
  spoil.receiveShadow = true;
  scene.add(spoil);

  // The path home and its prints: a jerboa lands on both hind feet side by side.
  // (The model's middle is halfway to its tail tip, so it stops with its feet, not its middle, at the hole.)
  const HOME = BURROW_AT.clone().lerp(JERBOA_FROM, 0.12 / BURROW_AT.distanceTo(JERBOA_FROM));
  const path = (s: number) => JERBOA_FROM.clone().lerp(HOME, s);
  const L = JERBOA_FROM.distanceTo(HOME);
  const HOP = 0.32;
  const n = Math.floor(L / HOP);
  const printMat = new THREE.MeshStandardMaterial({
    color: "#7a4a26",
    roughness: 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    transparent: true,
    opacity: 0.55,
  });
  const dir = BURROW_AT.clone().sub(JERBOA_FROM).normalize();
  const side = new THREE.Vector2(-dir.y, dir.x);
  const prints: { mesh: THREE.Mesh; s: number }[] = [];
  for (let i = 1; i <= n; i++) {
    const s = (i * HOP) / L;
    for (const k of [-1, 1]) {
      const p = path(s).addScaledVector(side, k * 0.018);
      const m = new THREE.Mesh(sandPatch(p.x, p.y, 0.011, 8, 0.002), printMat);
      m.scale.set(1, 1, 1);
      scene.add(m);
      prints.push({ mesh: m, s });
    }
  }

  // Hop state: real-time hops towards the point the scroll sets.
  let at = 0; // 0..1 along the path
  let flight: { h: ReturnType<typeof hop>; t: number; to: number } | null = null;
  let inBurrow = 0; // 0 outside .. 1 gone down the hole
  const place = (s: number, y = 0) => {
    const p = path(s);
    jObj.position.copy(ground(p, y - 0.004 - inBurrow * 0.32));
  };
  const facing = (fwd: boolean) => {
    const d = fwd ? dir : dir.clone().negate();
    // The model faces −z.
    jObj.rotation.set(0, Math.atan2(-d.x, -d.y), 0);
  };
  facing(true);
  place(0);

  return {
    update(g, dt, sunDir, snap) {
      // The fox lives (looks round, blinks) while it can be seen: the opening and chapter 01.
      // (Past that the walk has left it behind the dune.)
      foxObj.visible = g < 2.6;
      if (g < 2.4) foxFrame(snap ? 0.6 : dt);
      furTurn.value = (furTurn.value + 1) % 64;
      void sunDir;

      // Chapter 02 runs over g 2..3: most of the way by the middle, then the last hops in full view
      // while the caption is up, and down the hole at the very end.
      const u = g - 2;
      const target = THREE.MathUtils.clamp(
        u < 0.5 ? ((u - 0.18) / 0.32) * 0.74 : 0.74 + ((u - 0.5) / 0.41) * 0.26,
        0,
        1,
      );
      const wantIn = THREE.MathUtils.clamp((u - 0.92) / 0.06, 0, 1);
      if (snap) {
        flight = null;
        at = target;
        inBurrow = target >= 1 ? wantIn : 0;
        facing(true);
        place(at);
      } else if (flight) {
        flight.t += dt;
        const k = Math.min(1, flight.t / flight.h.T);
        const sNow = at + (flight.to - at) * k;
        const y = flight.h.at(Math.min(flight.t, flight.h.T))[1];
        place(sNow, y);
        if (k >= 1) {
          at = flight.to;
          flight = null;
        }
      } else if (Math.abs(target - at) * L > 0.04 && inBurrow < 0.01) {
        // One hop: up to 32 cm, about a fifth of a second in the air.
        const step = Math.min(HOP / L, Math.abs(target - at)) * Math.sign(target - at);
        const T = 0.2;
        facing(step > 0);
        flight = { h: hop([0, 0, 0], [0, 0, 0], T), t: 0, to: at + step };
      } else {
        // At home: slip down the hole (or back out when scrolling up).
        const goal = at >= 0.999 ? wantIn : 0;
        inBurrow += (goal - inBurrow) * Math.min(1, dt * 6);
        place(at);
      }
      jObj.visible = inBurrow < 0.98;
      for (const p of prints) p.mesh.visible = p.s <= at + 1e-6;
    },
  };
}
