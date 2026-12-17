/**
 * Chapters 01 and 02 of the Sahara (V60).
 * 01 · Dawn: a fennec fox on a dune crest, lit by the first sun ("Fennec Fox" by yanix, CC BY, an
 *      untextured sculpt coloured here).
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

export type Dawn = {
  update: (g: number, dt: number, sunDir: THREE.Vector3, snap: boolean) => void;
};

export function buildDawn(scene: THREE.Scene, { fox, jerboa }: { fox: GLTF; jerboa: GLTF }): Dawn {
  // ----- the fennec: pale sandy fur, darker on the back; thin ears glow when the sun is behind them.
  const foxRoot = fox.scene;
  const sunU = {
    uSunDir: { value: new THREE.Vector3() },
    uSunCol: { value: new THREE.Color() },
    uBaseY: { value: 0 },
  };
  const foxMat = new THREE.MeshStandardMaterial({ color: "#d9b583", roughness: 0.88 });
  foxMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sunU);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal; varying vec3 vWN;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvLocal = position; vWN = normalize(mat3(modelMatrix) * objectNormal);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uBaseY; varying vec3 vLocal; varying vec3 vWN;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
// Cream belly and face, a warmer back.
diffuseColor.rgb *= mix(vec3(1.08, 1.06, 1.02), vec3(0.86, 0.72, 0.56), smoothstep(-0.2, 0.9, vWN.y));`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  // Light through the ears (thin skin): seen against the sun they glow warm.
  vec3 V = normalize(cameraPosition - vWorldPosition);
  float back = pow(max(dot(-V, uSunDir), 0.0), 3.0);
  float ear = smoothstep(0.2, 0.27, vWorldPosition.y - uBaseY);
  float rim = pow(1.0 - max(dot(normalize(vWN), V), 0.0), 3.0);
  totalEmissiveRadiance += uSunCol * (ear * back * 0.9 + rim * 0.12);
}`,
      );
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldPosition;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec3 vWorldPosition;",
    );
  };
  foxRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.material = foxMat;
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  // A fennec stands about 20 cm at the shoulder; with its ears about 30 cm tall.
  const foxObj = fit(foxRoot, 0.3, "y");
  const fp = ground(FOX_AT, -0.004);
  foxObj.position.copy(fp);
  sunU.uBaseY.value = fp.y;
  // Face the morning sun (east-north-east), turned a little towards the slope below.
  foxObj.rotation.y = Math.atan2(0.9, -0.42);
  const tilt = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    sandNormal(FOX_AT.x, FOX_AT.y),
  );
  foxObj.quaternion.premultiply(tilt);
  foxObj.userData.keep = true;
  scene.add(foxObj);

  // ----- the jerboa and its burrow.
  const jRoot = jerboa.scene;
  jRoot.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.roughness = 0.9;
      mat.metalness = 0;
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
  hole.scale.set(1, 1, 1);
  scene.add(hole);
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
  const path = (s: number) => JERBOA_FROM.clone().lerp(BURROW_AT, s);
  const L = JERBOA_FROM.distanceTo(BURROW_AT);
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
      sunU.uSunDir.value.copy(sunDir);
      sunU.uSunCol.value
        .set("#ffb46a")
        .multiplyScalar(THREE.MathUtils.smoothstep(sunDir.y, -0.02, 0.06) * 1.4);
      // Breathing: a few millimetres.
      foxObj.scale.setScalar(1 + Math.sin((performance.now() / 1000) * 2.6) * 0.004);

      // Chapter 02 runs over g 2..3: home between 18% and 70% of it, down the hole by 80%.
      const u = g - 2;
      const target = THREE.MathUtils.clamp((u - 0.18) / 0.52, 0, 1);
      const wantIn = THREE.MathUtils.clamp((u - 0.72) / 0.08, 0, 1);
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
