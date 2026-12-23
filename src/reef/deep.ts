/**
 * The water beyond the reef (V90).
 *   boat      a fishing boat going out over the reef (opening), with its own flag (flag.ts)
 *   passers   a manta ray over the school (03), a blacktip reef shark on the slope (05 to 06), a humpback
 *             whale far off in the blue beyond the edge (07 to 08)
 *   wreck     08: an old wooden ship on the terrace (a real wreck, scanned under water), with what people
 *             drop in the sea now: bottles, a bag, a lost net
 *   deep      09: where no daylight comes. Going down we pass a nautilus and a dumbo octopus,
 *             each at its own depth; at the bottom an anglerfish with its lamp, giant isopods on the mud, comb jellies and a long string of a siphonophore. One bottle, too: plastic
 *             has been found at every depth there is (Chiba et al., Marine Policy 2018).
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { fbm, fineBed, seabed } from "./ground";
import { AT, WRECK } from "./journey";
import { sea, waveHeight } from "./sea";
import { strawHatFlag } from "./flag";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type DeepFiles = Record<
  | "boat"
  | "wreck"
  | "bottles"
  | "net"
  | "manta"
  | "blacktip"
  | "humpback"
  | "angler"
  | "dumbo"
  | "nautilus"
  | "isopod",
  GLTF
>;

/** Put a model in a holder: its middle at the origin, `size` metres along its longest side. */
function hold(file: GLTF, size: number, turn = 0, foot = false) {
  const root = new THREE.Group();
  const body = file.scene;
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body, true);
  const c = box.getCenter(V(0, 0, 0));
  const d = box.getSize(V(0, 0, 0));
  const k = size / Math.max(d.x, d.y, d.z);
  const inner = new THREE.Group();
  body.position.sub(foot ? V(c.x, box.min.y, c.z) : c);
  inner.add(body);
  inner.scale.setScalar(k);
  inner.rotation.y = turn;
  root.add(inner);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    for (const mat of [m.material].flat() as THREE.MeshStandardMaterial[]) {
      if ("metalness" in mat) mat.metalness = 0;
      if (m.geometry.getAttribute("color")) mat.vertexColors = true;
    }
  });
  return root;
}
/** Change a built-in material's points, keeping whatever was patched before. */
function shape(
  mat: THREE.Material,
  key: string,
  uniforms: Record<string, THREE.IUniform>,
  head: string,
  body: string,
) {
  // (Several meshes of one model may share a material.)
  if (mat.userData.shaped) return;
  mat.userData.shaped = true;
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${head}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${body}`);
  };
  mat.customProgramCacheKey = () => key;
}
const eachMat = (root: THREE.Object3D, f: (m: THREE.MeshStandardMaterial, o: THREE.Mesh) => void) =>
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) for (const x of [m.material].flat()) f(x as THREE.MeshStandardMaterial, m);
  });

// ── On the surface ────────────────────────────────────────────────────────────────────────────────
export function buildBoat(scene: THREE.Scene, file: GLTF) {
  const root = new THREE.Group();
  root.add(file.scene);
  file.scene.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  });
  // The flag flies from the tallest aerial.
  const W = 2.1;
  const H = 1.4;
  const g = new THREE.PlaneGeometry(W, H, 26, 12).translate(W / 2 + 0.03, 0, 0);
  const cloth = new THREE.MeshStandardMaterial({
    map: strawHatFlag(),
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  shape(
    cloth,
    "jollyflag",
    { uFlagClock: sea.uSeaTime },
    "uniform float uFlagClock;",
    `{ float a = uv.x; float t = uFlagClock; float w = sin(a * 7.5 - t * 6.2) * 0.13 * a + sin(a * 13.0 - t * 9.1 + uv.y * 2.0) * 0.045 * a; transformed.z += w; transformed.x -= a * a * 0.10; transformed.y -= a * a * 0.12 + 0.03 * a * sin(t * 2.3 - a * 5.0); }`,
  );
  const flag = new THREE.Mesh(g, cloth);
  flag.position.set(-0.16, 4.42, 1.95);
  flag.rotation.y = -1.78;
  flag.castShadow = true;
  flag.frustumCulled = false;
  root.add(flag);
  scene.add(root);
  const way = V(0.86, 0, -0.51).normalize();
  const side = V(-way.z, 0, way.x);
  const at = V(0, 0, 0);
  return {
    update(p: number, t: number, narrow: boolean) {
      root.visible = p < 4.3;
      if (!root.visible) return;
      // Out past the reef at a walking pace; by the time we look up from the school it is overhead.
      at.set(narrow ? 0.4 : 4.2, 0, narrow ? -19 : -15.5).addScaledVector(
        way,
        2.6 * Math.min(p, 1.6) + 0.02 * (t % 400),
      );
      if (p > 2.4)
        at.set(AT.school.x - 1.2, 0, AT.school.z - 4.5).addScaledVector(way, (p - 3.6) * 6);
      const f = waveHeight(at.x + way.x * 3, at.z + way.z * 3, t);
      const b = waveHeight(at.x - way.x * 3, at.z - way.z * 3, t);
      const l = waveHeight(at.x + side.x * 1.3, at.z + side.z * 1.3, t);
      const r = waveHeight(at.x - side.x * 1.3, at.z - side.z * 1.3, t);
      root.position.set(at.x, (f + b + l + r) / 4 + 0.02, at.z);
      root.rotation.set(
        -(f - b) / 6 + 0.012 * Math.sin(t * 0.9),
        Math.atan2(way.x, way.z),
        (l - r) / 2.6 + 0.03 * Math.sin(t * 0.7),
        "YXZ",
      );
    },
  };
}

// ── Passing by ────────────────────────────────────────────────────────────────────────────────────
export function buildWanderers(scene: THREE.Scene, f: DeepFiles) {
  const clock = { uSwimClock: sea.uSeaTime };
  const manta = hold(f.manta, 4.1);
  // Its wings: a slow wave out along each of them.
  eachMat(manta, (mat, o) => {
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox!;
    const wide = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2;
    shape(
      mat,
      "manta",
      { ...clock, uWide: { value: wide } },
      "uniform float uSwimClock, uWide;",
      `{ float a = abs(position.x) / uWide; float w = sin(uSwimClock * 1.5 - a * 1.5); transformed.z += uWide * (0.42 * w * a * a + 0.05 * a); transformed.x *= 1.0 - 0.10 * a * w * w; }`,
    );
  });
  const shark = hold(f.blacktip, 1.45);
  const whale = hold(f.humpback, 13);
  const mixers = [
    [shark, f.blacktip],
    [whale, f.humpback],
  ].map(([root, file]) => {
    const m = new THREE.AnimationMixer((file as GLTF).scene);
    const c = (file as GLTF).animations[0];
    if (c) m.clipAction(c).play();
    void root;
    return m;
  });
  scene.add(manta, shark, whale);
  const next = V(0, 0, 0);
  const go = (
    o: THREE.Group,
    at: (s: number, out: THREE.Vector3) => void,
    s: number,
    model: number,
    bank = 0,
  ) => {
    at(s, o.position);
    at(s + 0.02, next);
    next.sub(o.position);
    o.rotation.set(0, Math.atan2(next.x, next.z) + model, 0, "YXZ");
    o.children[0].rotation.x = -Math.atan2(next.y, Math.hypot(next.x, next.z));
    o.children[0].rotation.z = bank;
  };
  return {
    update(p: number, dt: number, t: number) {
      manta.visible = p > 2.4 && p < 4.4;
      if (manta.visible)
        go(
          manta,
          (s, v) => {
            const u = s - 3.6;
            v.set(
              AT.school.x + 3.4 - u * 9,
              AT.school.y + 2.9 + 0.5 * Math.sin(u * 3),
              AT.school.z - 3.2 - u * 2.4,
            );
          },
          p + (t % 1000) * 0.004,
          Math.PI,
          0.16,
        );
      shark.visible = p > 4.3 && p < 7;
      if (shark.visible) {
        mixers[0].update(dt * 0.8);
        go(
          shark,
          (s, v) => {
            const u = s * 1.1;
            v.set(AT.burrow.x - 1.6 + Math.cos(u) * 4.2, 0, AT.burrow.z - 5 + Math.sin(u) * 2.6);
            v.y = Math.max(seabed(v.x, v.z) + 1.3, AT.burrow.y + 1.1);
          },
          p * 2.1 + t * 0.05,
          -Math.PI / 2,
        );
      }
      whale.visible = p > 6.3 && p < 8.9;
      if (whale.visible) {
        mixers[1].update(dt * 0.5);
        go(
          whale,
          (s, v) => {
            const u = s - 7.6;
            v.set(8.5 - u * 17, -6.2 - u * 2.4, -129 + u * 4);
          },
          p + (t % 1000) * 0.003,
          Math.PI / 2,
        );
      }
    },
  };
}

// ── 08: the terrace ───────────────────────────────────────────────────────────────────────────────
/** One thin sheet of plastic, crumpled and slowly breathing with the water. */
function bag(clock: { value: number }) {
  const g = new THREE.SphereGeometry(0.16, 40, 28, 0, Math.PI * 2, 0, 2.35);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const a = Math.atan2(v.z, v.x);
    const k = 1 + 0.34 * (fbm(a * 2.2 + 9, v.y * 11, 4) - 0.45) + 0.09 * Math.sin(a * 9 + v.y * 22);
    p.setXYZ(i, v.x * k * 0.8, v.y * (1.05 + 0.2 * Math.sin(a * 3)), v.z * k * 0.62);
  }
  g.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x9fb0b4,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.32,
    depthWrite: false,
  });
  shape(
    mat,
    "plasticbag",
    { uBagClock: clock },
    "uniform float uBagClock;",
    "{ float k = smoothstep(0.1, -0.16, position.y); transformed.xz *= 1.0 + 0.12 * k * sin(uBagClock * 0.9 + position.x * 14.0); transformed.x += 0.03 * k * sin(uBagClock * 0.7 + position.y * 9.0); }",
  );
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 5;
  return m;
}

export function buildTerrace(scene: THREE.Scene, f: DeepFiles, lite: boolean) {
  const group = new THREE.Group();
  scene.add(group);
  // The ship: her stem towards us, heeled over, sunk to where the sand has built up round her.
  const ship = new THREE.Group();
  ship.add(f.wreck.scene);
  eachMat(f.wreck.scene, (mat, o) => {
    mat.vertexColors = true;
    mat.metalness = 0;
    mat.roughness = 0.95;
    o.castShadow = o.receiveShadow = true;
    // Planks close to: the grain and growth that colours on points cannot hold.
    const before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      before.call(mat, sh, r);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vHull;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvHull = (modelMatrix * vec4(position, 1.0)).xyz;",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 vHull;
float hH(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float hN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hH(i), hH(i + vec3(1,0,0)), f.x), mix(hH(i + vec3(0,1,0)), hH(i + vec3(1,1,0)), f.x), f.y), mix(mix(hH(i + vec3(0,0,1)), hH(i + vec3(1,0,1)), f.x), mix(hH(i + vec3(0,1,1)), hH(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
{ vec3 p = vHull; float grain = hN(vec3(p.x * 9.0, p.y * 30.0, p.z * 5.0)); float grow = hN(p * 5.0) * 0.6 + hN(p * 17.0) * 0.4; float seam = smoothstep(0.06, 0.0, abs(fract(p.y * 3.6 + 0.3 * hN(p * 0.7)) - 0.5) - 0.44);
  float l = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.62);
  diffuseColor.rgb *= (0.55 + 0.75 * grain) * (1.0 - 0.6 * (1.0 - seam)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.17, 0.10) * (0.6 + 0.9 * grow), smoothstep(0.55, 0.8, grow) * 0.55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.12, 0.09), smoothstep(0.72, 0.84, hN(p * 2.3 + 7.0)) * 0.4); }`,
        );
    };
    mat.customProgramCacheKey = () => "hull";
  });
  ship.position.set(WRECK.x, seabed(WRECK.x, WRECK.z - 10) - 0.75, WRECK.z - 19.4);
  ship.rotation.set(0.02, 0.1, -0.13);
  group.add(ship);

  // The net: a lost one, hung over her bow and down to the sand.
  const net = hold(f.net, 6.2);
  eachMat(net, (mat) => {
    mat.color.setRGB(0.16, 0.2, 0.17);
    mat.side = THREE.DoubleSide;
  });
  net.scale.set(1, 1.25, 0.55);
  net.position.set(WRECK.x - 2.6, ship.position.y + 2.7, WRECK.z - 1.6);
  net.rotation.set(0.35, 0.5, 0.6);
  group.add(net);

  // Bottles: as they fall, some on the sand, some half in it.
  const kinds: THREE.Object3D[] = [];
  const by: Record<string, THREE.Group> = {};
  f.bottles.scene.updateMatrixWorld(true);
  f.bottles.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const id = (o.name.match(/Cylinder0*(\d+)/) ??
      o.parent?.name.match(/Cylinder0*(\d+)/) ??
      [])[1];
    if (!id) return;
    const g = (by[id] ??= new THREE.Group());
    const c = new THREE.Mesh(m.geometry, m.material);
    m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
    g.add(c);
  });
  const plastic = (cap: boolean) =>
    new THREE.MeshPhysicalMaterial(
      cap
        ? { color: 0x2f63a8, roughness: 0.5 }
        : {
            color: 0x86a0a4,
            transparent: true,
            opacity: 0.36,
            roughness: 0.22,
            side: THREE.DoubleSide,
            depthWrite: false,
          },
    );
  const clear = plastic(false);
  const caps = [plastic(true), plastic(true)];
  caps[1].color.set(0xa33a2c);
  for (const [id, g] of Object.entries(by)) {
    const box = new THREE.Box3().setFromObject(g, true);
    const c = box.getCenter(V(0, 0, 0));
    const d = box.getSize(V(0, 0, 0));
    const holder = new THREE.Group();
    const inner = new THREE.Group();
    g.position.sub(c);
    inner.add(g);
    inner.scale.setScalar(0.235 / Math.max(d.x, d.y, d.z));
    holder.add(inner);
    g.children.forEach((o) => {
      const m = o as THREE.Mesh;
      const count = m.geometry.index?.count ?? 0;
      m.material = count / 3 < 400 ? caps[+id % 2] : clear;
      m.renderOrder = count / 3 < 400 ? 0 : 5;
      m.castShadow = true;
    });
    holder.userData.long = d.y > d.x && d.y > d.z ? "y" : d.z > d.x ? "z" : "x";
    kinds.push(holder);
  }
  const lay = (i: number, x: number, z: number, turn: number, tip: number, sink: number) => {
    if (!kinds.length) return;
    const o = kinds[i % kinds.length].clone(true);
    // Lying down: its long side level.
    o.rotation.set(o.userData.long === "z" ? 0 : Math.PI / 2 + tip, 0, turn, "ZXY");
    const h = new THREE.Group();
    h.rotation.y = turn;
    o.rotation.set(o.userData.long === "y" ? Math.PI / 2 + tip : tip, 0, 0);
    h.add(o);
    h.position.set(x, fineBed(x, z) + 0.034 - sink, z);
    group.add(h);
    return h;
  };
  const { crab, deep } = AT;
  lay(0, crab.x - 0.2, crab.z + 0.12, 0.7, 0.1, 0.012);
  lay(3, crab.x + 0.42, crab.z - 0.36, 2.2, -0.35, 0.035);
  lay(5, crab.x - 0.95, crab.z - 0.7, 1.3, 0.2, 0.03);
  lay(1, crab.x + 0.95, crab.z - 1.5, -0.5, 0.05, 0.02);
  lay(6, crab.x - 0.3, crab.z - 2.3, 0.2, -0.2, 0.04);
  lay(2, crab.x + 1.9, crab.z - 2.9, 1.8, 0.5, 0.05);
  // And one in the deep.
  lay(4, deep.x + 0.62, deep.z - 0.62, 0.9, 0.25, 0.03);
  const bags = [bag(sea.uSeaTime), bag(sea.uSeaTime)];
  bags[0].position.set(WRECK.x - 1.9, ship.position.y + 4.1, WRECK.z + 0.6);
  bags[0].scale.setScalar(2.1);
  bags[1].position.set(crab.x + 1.25, crab.y + 1.05, crab.z - 1.6);
  group.add(...bags);
  // What light reaches the ship: a diver's lamp, held far back.
  const lamp = new THREE.SpotLight(0xcfe2ff, 0, 30, 0.8, 1, 1.4);
  lamp.position.set(crab.x - 1.4, crab.y + 1.1, crab.z + 2.2);
  lamp.target.position.set(WRECK.x - 0.6, crab.y + 3.9, WRECK.z);
  scene.add(lamp, lamp.target);
  void lite;
  return {
    update(p: number, t: number) {
      group.visible = p > 6.8;
      lamp.intensity = 72 * smooth((p - 8.12) / 0.3) * (1 - smooth((p - 9.02) / 0.14));
      bags[1].position.y = crab.y + 1.05 + 0.12 * Math.sin(t * 0.21);
      bags[1].position.x = crab.x + 1.25 + 0.18 * Math.sin(t * 0.13);
      bags[1].rotation.set(0.3 * Math.sin(t * 0.17), t * 0.06, 0.3 + 0.2 * Math.sin(t * 0.23));
      bags[0].rotation.set(0.2, 0.4, 0.5 + 0.15 * Math.sin(t * 0.5));
    },
  };
}

// ── 09: the deep ──────────────────────────────────────────────────────────────────────────────────
export function buildDeep(scene: THREE.Scene, f: DeepFiles, lite: boolean) {
  const group = new THREE.Group();
  scene.add(group);
  const { deep } = AT;
  const on = { value: 0 };
  // The anglerfish. Its lamp is a growth on its brow full of glowing bacteria.
  const angler = hold(f.angler, 0.42);
  eachMat(angler, (mat) => {
    mat.roughness = 0.55;
    mat.color.multiplyScalar(0.8);
  });
  const mixer = new THREE.AnimationMixer(f.angler.scene);
  const bulb = f.angler.scene.getObjectByName("Esca7_07");
  if (f.angler.animations[0]) mixer.clipAction(f.angler.animations[0]).play();
  const lure = new THREE.PointLight(0x7fe8ff, 0, 3.4, 1.6);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uClock: sea.uSeaTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "varying vec2 vQ; void main(){ vQ = position.xy * 2.0; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * 0.46; gl_Position = projectionMatrix * v; }",
      fragmentShader:
        "varying vec2 vQ; uniform float uOn, uClock; void main(){ float d = length(vQ); float a = pow(max(0.0, 1.0 - d), 3.2); float beat = 0.85 + 0.15 * sin(uClock * 2.1) * sin(uClock * 0.83); gl_FragColor = vec4((vec3(0.10, 0.62, 0.95) * a * 0.55 + vec3(0.75, 1.0, 1.0) * smoothstep(0.09, 0.02, d) * 3.2) * uOn * beat, 1.0); }",
    }),
  );
  glow.renderOrder = 9;
  group.add(angler, lure, glow);

  // The dumbo octopus: it rows with the two fins on its head, and opens and shuts like an umbrella.
  const dumbo = hold(f.dumbo, 0.34);
  eachMat(dumbo, (mat, o) => {
    mat.color.setRGB(0.9, 0.36, 0.27);
    mat.roughness = 0.6;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox!;
    const half = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / 2;
    shape(
      mat,
      "dumbo",
      { uSoft: sea.uSeaTime, uHalf: { value: half } },
      "uniform float uSoft, uHalf;",
      "{ vec3 q = position / uHalf; float s = uSoft * 1.25; float skirt = smoothstep(0.1, 0.9, length(q.xy)) * step(q.z, 0.5); transformed.z -= uHalf * 0.16 * skirt * sin(s + q.x * 2.0); transformed.xy *= 1.0 - 0.10 * skirt * (0.5 + 0.5 * sin(s + 0.8)); }",
    );
  });
  group.add(dumbo);

  const nautilus = hold(f.nautilus, 0.21);
  group.add(nautilus);

  const mud = [
    [-0.85, -0.15, 0.6, 0.31],
    [0.35, -1.5, 2.4, 0.26],
    [1.5, -0.9, -1.1, 0.29],
  ].map(([x, z, turn, size], i) => {
    const o = i === 0 ? hold(f.isopod, size, Math.PI / 2, true) : null;
    return { o, x, z, turn, size };
  });
  const first = mud[0].o!;
  const isopods = mud.map((q, i) => {
    const o = i === 0 ? first : first.clone(true);
    if (i) o.children[0].scale.multiplyScalar(q.size / mud[0].size);
    group.add(o);
    return { ...q, o };
  });

  // Comb jellies: clear bodies, and eight rows of beating combs that split the light into colours.
  const combs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uClock: sea.uSeaTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vI; void main(){ vP = position; vI = instanceMatrix[3].x; vec3 p = position; float a = atan(p.z, p.x); p.xz *= 1.0 + 0.10 * cos(a * 8.0) * (1.0 - p.y * p.y); vec4 w = instanceMatrix * vec4(p, 1.0); vec4 v = modelViewMatrix * w; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }",
      fragmentShader:
        "varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vI; uniform float uOn, uClock; void main(){ float a = atan(vP.z, vP.x); float row = smoothstep(0.80, 0.99, cos(a * 8.0)) * smoothstep(0.96, 0.7, abs(vP.y)); float run = vP.y * 9.0 - uClock * 1.7 + vI * 5.0; vec3 hue = 0.5 + 0.5 * cos(6.283 * (run * 0.33 + vec3(0.0, 0.33, 0.67))); float beat = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(vP.y * 60.0 - uClock * 11.0), 2.0); float rim = pow(1.0 - abs(dot(normalize(vN), vV)), 2.6); gl_FragColor = vec4((hue * row * beat * 0.95 + vec3(0.10, 0.22, 0.32) * rim * 0.6) * uOn, 1.0); }",
    }),
    lite ? 4 : 6,
  );
  combs.frustumCulled = false;
  combs.renderOrder = 8;
  group.add(combs);
  const jelly = [
    [-1.5, 1.35, -1.5, 0.075],
    [0.95, 1.55, -2.1, 0.06],
    [-0.5, 1.75, -2.9, 0.07],
    [2.1, 0.95, -2.6, 0.08],
    [-2.7, 0.8, -3.2, 0.09],
    [0.2, 2.3, -3.8, 0.08],
  ];

  // The siphonophore: one animal made of hundreds, hung in a long spiral to fish.
  const n = lite ? 900 : 2200;
  const r = rng(61);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const turns = u * 15;
    const wide = 0.35 + u * 2.7;
    const c = V(
      Math.cos(turns) * wide,
      2.7 - u * 0.9 + 0.12 * Math.sin(turns * 2.3),
      Math.sin(turns) * wide * 0.8,
    );
    const thread = i % 4 === 0 ? 0.55 * Math.pow(r(), 1.6) : 0;
    c.x += (r() - 0.5) * 0.03;
    c.y += (r() - 0.5) * 0.03 - thread;
    c.z += (r() - 0.5) * 0.03;
    pos.set([c.x, c.y, c.z], i * 3);
    seed.set([r(), u], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 2));
  const px = { value: 900 };
  const string = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uClock: sea.uSeaTime, uPx: px },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "attribute vec2 aSeed; uniform float uClock, uPx; varying float vA; varying float vS; void main(){ vec3 p = position; float a = uClock * 0.035; p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz; p.y += 0.05 * sin(uClock * 0.4 + aSeed.y * 30.0); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float s = (0.006 + 0.012 * aSeed.x * aSeed.x) * uPx / max(-v.z, 0.2); gl_PointSize = clamp(s, 1.6, 26.0); float wave = pow(0.5 + 0.5 * sin(aSeed.y * 42.0 - uClock * 1.1), 6.0); vA = (0.16 + 0.95 * wave) * min(1.0, s / 1.6) * exp(v.z * 0.10); vS = aSeed.x; }",
      fragmentShader:
        "varying float vA; varying float vS; uniform float uOn; void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - q), 2.0); gl_FragColor = vec4(mix(vec3(0.12, 0.5, 1.0), vec3(0.55, 0.85, 1.0), vS) * a * vA * 1.5 * uOn, 1.0); }",
    }),
  );
  string.position.set(deep.x + 0.5, deep.y, deep.z - 5.2);
  string.frustumCulled = false;
  string.renderOrder = 8;
  group.add(string);
  // The mud and the animals near the lamp, faintly, as a submersible's dimmed lights would show them.
  const cold = new THREE.Color(0x5f9dff);
  const fill = new THREE.PointLight(0x5f9dff, 0, 7, 1.4);
  fill.position.set(deep.x - 1.3, deep.y + 2.1, deep.z + 0.9);
  scene.add(fill);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const tip = V(0, 0, 0);
  return {
    update(p: number, dt: number, t: number, height: number) {
      const k = smooth((p - 9.2) / 0.08) * (1 - smooth((p - 10.06) / 0.12));
      group.visible = k > 0 || (p > 9.1 && p < 10.3);
      on.value = group.visible ? 1 : 0;
      lure.intensity = group.visible ? 0.8 * (0.85 + 0.15 * Math.sin(t * 2.1)) : 0;
      // The lens's own light on the way down; at the bottom only a little of it is left.
      const down = smooth((p - 9.44) / 0.1);
      fill.intensity = group.visible ? 6 + (0.12 - 6) * down : 0;
      const lens = deep.y + 0.92 + 8 * (1 - THREE.MathUtils.smootherstep(p, 9.2, 9.6));
      fill.color.set(0xe6f0ff).lerp(cold, down);
      fill.position.set(
        deep.x - 1.0,
        THREE.MathUtils.lerp(lens + 0.6, deep.y + 2.1, down),
        deep.z + 1.2,
      );
      if (!group.visible) return;
      px.value = height;
      mixer.update(dt * 0.6);
      // It hangs still and lets things come to it; as the words come it turns its mouth to us.
      const turn = smooth((p - 9.5) / 0.3);
      angler.position.set(
        deep.x + 0.34 + 0.02 * Math.sin(t * 0.3),
        deep.y + 0.8 + 0.018 * Math.sin(t * 0.47),
        deep.z + 0.1 - 0.12 * (1 - turn),
      );
      angler.rotation.y = 0.1 + 0.62 * turn + 0.05 * Math.sin(t * 0.21);
      // (The last bone of its rod.)
      angler.updateMatrixWorld(true);
      bulb?.getWorldPosition(tip);
      lure.position.copy(tip);
      glow.position.copy(tip);
      // Met one after the other as we sink past them.
      const past = (o: THREE.Object3D, a: number, b: number, x: number, z: number) => {
        const u = (p - a) / (b - a);
        o.visible = u > 0 && u < 1;
        o.position.set(deep.x + x, lens - 1.7 + 3.1 * u + 0.03 * Math.sin(t * 0.8), deep.z + z);
      };
      past(nautilus, 9.25, 9.36, -0.02, 0.45);
      past(dumbo, 9.35, 9.455, 0.35, 0.1);
      dumbo.rotation.set(0.16, 0.5 + 0.2 * Math.sin(t * 0.2), 0.06 * Math.sin(t * 0.6));
      nautilus.rotation.set(0.12 * Math.sin(t * 0.8), 0.6, 0);
      for (const s of isopods) {
        const go = ((t * 0.006 + s.x) % 1) * 0.35;
        const x = deep.x + s.x + Math.sin(s.turn) * go;
        const z = deep.z + s.z + Math.cos(s.turn) * go;
        s.o.position.set(x, fineBed(x, z) - 0.006, z);
        s.o.rotation.y = s.turn;
      }
      for (let i = 0; i < combs.count; i++) {
        const [x, y, z, size] = jelly[i];
        e.set(0.3 * Math.sin(t * 0.13 + i), t * 0.1 + i, 0.4 * Math.sin(t * 0.17 + i * 2));
        combs.setMatrixAt(
          i,
          m.compose(
            V(
              deep.x + x + 0.12 * Math.sin(t * 0.11 + i * 2),
              deep.y + y + 0.1 * Math.sin(t * 0.17 + i),
              deep.z + z,
            ),
            q.setFromEuler(e),
            V(size * 0.62, size, size * 0.62),
          ),
        );
      }
      combs.instanceMatrix.needsUpdate = true;
    },
  };
}
