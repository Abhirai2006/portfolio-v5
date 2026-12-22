/**
 * Chapter 05 (DECISIONS V25): Ro-Bio as a hummingbird at a heliconia: sense (it hovers, looking),
 * decide, act (it reaches in on a smooth curve and feeds). Ro-Bio's arm moves on minimum-jerk curves,
 * the smooth start-and-stop of a reach; a hummingbird's approach to a flower is the same kind of motion.
 *
 * As in life:
 *  - Heliconia rostrata hangs its inflorescence; each boat-shaped bract opens upward and holds the
 *    small flowers that a hummingbird probes with its bill.
 *  - A hovering hummingbird beats its wings tens of times a second. To the eye, and to a camera at an
 *    ordinary shutter speed, the wings are a translucent blur. The model's clips are authored slowed
 *    down (~6 beats/s), so at real speed the wings run REAL× faster, and the blur is what a camera
 *    records: the wing's poses during one exposure (SHUTTER), laid over each other.
 *  - When the chapter slows time (as a high-speed camera does), the body and the wings slow together;
 *    only then are single wing strokes visible. The page says so ("slowed down").
 *  - A sunlit glade: clearer air than the misty floor, sun flecks glinting on leaves far behind
 *    (out of focus, they become round bokeh), a faint shaft of light.
 *
 * Bird: "Hummingbird – Rigged, 6 Animations (Open Bill)" by Animal Animator (CC BY).
 * Flower: "Heliconia Rostrata" by Meownster (CC BY).
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { makeBendable } from "./wind";
import { clamp01, rng } from "./physics";

/** Minimum-jerk position profile (10τ³ − 15τ⁴ + 6τ⁵): zero velocity and acceleration at both ends. */
export const minJerk = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Real wing speed relative to the clips, which are authored slowed down. */
export const REAL = 8;
/** The virtual camera's exposure time, in seconds. */
const SHUTTER = 1 / 90;
/** One wing-beat cycle in clip time (the clips beat ~6 times a second). */
const CYCLE = 1 / 6;
/** Bones that carry the wing stroke (their tracks run at wing speed). */
const WING_BONE = /^(shoulder|humerus|ulna|hand|prim|covert)/;
/** Bones whose skinned vertices are the wing itself (not the shoulder). */
const WING_SKIN = /^(humerus|ulna|hand|prim|covert)/;
/** Heliconia model units are centimetres. */
const HEL_SCALE = 0.01;
/** The bird, bill tip to tail tip, in metres. */
const BIRD_LENGTH = 0.095;

type Part = { mat: THREE.Material; geo: THREE.BufferGeometry; center: THREE.Vector3 };

/** Every mesh of a model as plain float geometry in the model's own space (cm), with its material. */
function bake(root: THREE.Object3D): Part[] {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const parts: Part[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.geometry;
    const g = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "uv"]) {
      const a = src.getAttribute(name) as THREE.BufferAttribute | undefined;
      if (!a) continue;
      const arr = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++)
        for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    if (src.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    g.computeBoundingBox();
    parts.push({
      mat: m.material as THREE.Material,
      geo: g,
      center: g.boundingBox!.getCenter(new THREE.Vector3()),
    });
  });
  return parts;
}

/** One mesh per material: three draw calls for a whole plant. */
function mergeByMaterial(parts: Part[]) {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const p of parts) {
    const list = byMat.get(p.mat) ?? [];
    list.push(p.geo);
    byMat.set(p.mat, list);
  }
  return [...byMat].map(([mat, geos]) => ({ mat, geo: mergeGeometries(geos, false)! }));
}

/** A radial glow for sun flecks: bright core, soft edge. */
function fleckTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type HummingOpts = {
  /** Where the bract the bird feeds at hangs (x, z; its height comes from the plant). */
  at: THREE.Vector3;
  /** Horizontal direction the chapter's camera looks in. */
  view: THREE.Vector3;
  /** Points towards the sun. */
  sunDir: THREE.Vector3;
  /** Keep the camera's path in from the chorus clear of plants (xz segments). */
  keepClear: [THREE.Vector3, THREE.Vector3][];
  camera: THREE.Camera;
  /** Prepared understory plants from the opening (userData.height in model units). */
  understory: (r: number, shrub: boolean) => THREE.Object3D;
  lite: boolean;
};

export function buildHummingbird(scene: THREE.Scene, birdG: GLTF, helG: GLTF, opts: HummingOpts) {
  const { at, lite } = opts;
  const rand = rng(505);
  const up = new THREE.Vector3(0, 1, 0);
  const view = opts.view.clone().setY(0).normalize();
  const toCam = view.clone().negate();
  // Screen-right as the chapter's camera sees it: the bird faces this way, into the bloom.
  const face = new THREE.Vector3().crossVectors(view, up).normalize();

  // ── The heliconia ─────────────────────────────────────────────────────────────
  // (Its leaf and stem textures were toned from a flat lime to a forest green when the asset was made.)
  const parts = bake(helG.scene);
  const merged = mergeByMaterial(parts);
  let plantH = 0;
  for (const p of parts) plantH = Math.max(plantH, p.geo.boundingBox!.max.y);
  // Its blooms: the 'flower' parts grouped by where they hang; the largest is the one it feeds at.
  const bracts = parts.filter((p) => /flower/i.test(p.mat.name));
  const blooms: Part[][] = [];
  for (const b of bracts) {
    const home = blooms.find((g) => g[0].center.distanceTo(b.center) < 30);
    if (home) home.push(b);
    else blooms.push([b]);
  }
  blooms.sort((a, b) => b.length - a.length);
  const bloom = blooms[0] ?? [];
  const axis = new THREE.Vector3();
  for (const b of bloom) axis.add(b.center);
  axis.divideScalar(Math.max(1, bloom.length));
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const b of bloom) {
    yMin = Math.min(yMin, b.geo.boundingBox!.min.y);
    yMax = Math.max(yMax, b.geo.boundingBox!.max.y);
  }
  // Each bract's outer tip (farthest from the hanging axis); pick a long one in the middle of the bloom.
  const v = new THREE.Vector3();
  let best: { tip: THREE.Vector3; reach: number } | null = null;
  for (const b of bloom) {
    const pos = b.geo.getAttribute("position");
    let tip = new THREE.Vector3();
    let reach = -1;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const r = Math.hypot(v.x - axis.x, v.z - axis.z);
      if (r > reach) {
        reach = r;
        tip = v.clone();
      }
    }
    const h = (tip.y - yMin) / Math.max(1e-3, yMax - yMin);
    if (h < 0.35 || h > 0.75) continue;
    if (!best || reach > best.reach) best = { tip, reach };
  }
  const tip = best ? best.tip : axis.clone();
  // Turn the plant so that bract reaches out towards the bird (left on screen, a little to the lens).
  const want = face.clone().negate().addScaledVector(toCam, 0.6).normalize();
  const tipDir = new THREE.Vector3(tip.x - axis.x, 0, tip.z - axis.z).normalize();
  const yaw = Math.atan2(want.x, want.z) - Math.atan2(tipDir.x, tipDir.z);
  const plant = new THREE.Group();
  for (const m of merged) {
    const mesh = new THREE.Mesh(m.geo, m.mat);
    mesh.castShadow = mesh.receiveShadow = true;
    plant.add(mesh);
  }
  plant.scale.setScalar(HEL_SCALE);
  plant.rotation.y = yaw;
  plant.updateMatrixWorld(true);
  const tipWorld = tip.clone().applyMatrix4(plant.matrixWorld);
  plant.position.set(at.x - tipWorld.x, 0, at.z - tipWorld.z);
  plant.updateMatrixWorld(true);
  makeBendable(plant, plantH, 0.4);
  scene.add(plant);
  // The bill goes into the bract's mouth: just inside its tip, where the small flowers come out.
  const inner = tip.clone().lerp(new THREE.Vector3(axis.x, tip.y, axis.z), 0.12);
  inner.y -= 0.4;
  const mouth = inner.applyMatrix4(plant.matrixWorld);

  // ── The glade behind it: more heliconias, out of focus, with the sun glinting on their leaves ──
  const clearOf = (x: number, z: number, r: number) => {
    for (const [a, b] of opts.keepClear) {
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const t = clamp01(
        ((x - a.x) * abx + (z - a.z) * abz) / Math.max(1e-6, abx * abx + abz * abz),
      );
      if (Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t)) < r) return false;
    }
    return true;
  };
  const backdrop: THREE.Group[] = [];
  const wantPlants = lite ? 5 : 8;
  // Two stand right behind the bird and the bloom, so their leaves (not a bare trunk) fill the frame.
  const fixed: [number, number][] = [
    [2.3, -0.15],
    [3.4, 1.1],
  ];
  // Heliconia leaves grow in one flat fan, each blade spreading across the fan's plane from its midrib.
  // Find the fan's direction from the leaf vertices (the main axis of their spread on the ground plane)
  // and turn each plant behind the bird so its fan faces the lens: the blades are then seen near
  // edge-on. A blade seen face-on, out of focus, fills the frame as a flat green slab.
  let cxx = 0,
    czz = 0,
    cxz = 0,
    mx = 0,
    mz = 0,
    n = 0;
  for (const m of merged) {
    if (!/lea/i.test(m.mat.name)) continue;
    const pos = m.geo.getAttribute("position");
    for (let i = 0; i < pos.count; i += 3) {
      mx += pos.getX(i);
      mz += pos.getZ(i);
      n++;
    }
    mx /= Math.max(1, n);
    mz /= Math.max(1, n);
    for (let i = 0; i < pos.count; i += 3) {
      const x = pos.getX(i) - mx;
      const z = pos.getZ(i) - mz;
      cxx += x * x;
      czz += z * z;
      cxz += x * z;
    }
  }
  const fanAng = 0.5 * Math.atan2(2 * cxz, cxx - czz); // angle of the fan's axis from +x, in x-z
  const fanYaw =
    Math.atan2(view.x, view.z) - Math.atan2(Math.cos(fanAng), Math.sin(fanAng)) + Math.PI / 2;
  for (let tries = 0; backdrop.length < wantPlants && tries < 200; tries++) {
    const f = fixed[tries];
    const d = f ? f[0] : 1.6 + rand() * 6.5;
    const side = f ? f[1] : (rand() * 2 - 1) * (1.2 + d * 0.45);
    const p = at.clone().addScaledVector(view, d).addScaledVector(face, side);
    if (!f && !clearOf(p.x, p.z, 1.7)) continue;
    if (backdrop.some((o) => Math.hypot(o.position.x - p.x, o.position.z - p.z) < 1.4)) continue;
    const g = new THREE.Group();
    for (const m of merged) {
      const mesh = new THREE.Mesh(m.geo, m.mat);
      mesh.castShadow = d < 4;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    g.position.set(p.x, 0, p.z);
    // Fan near face-on (within about ±35°), either way round.
    const r = rand();
    g.rotation.y = fanYaw + (r < 0.5 ? 0 : Math.PI) + (((r * 2) % 1) - 0.5) * 1.2;
    g.scale.setScalar(HEL_SCALE * (0.75 + rand() * 0.5));
    makeBendable(g, plantH, 1);
    scene.add(g);
    backdrop.push(g);
  }
  // Low growth between: heliconias carry their leaves high, so at a hummingbird's height the glade is
  // shrubs, ferns and broad leaves. A pachira stands right behind the bird (no bare trunk in the frame).
  const low: [number, number, boolean, number][] = [
    [2.0, -0.25, true, 1.35],
    [1.5, 0.75, false, 1.6],
  ];
  const nLow = lite ? 7 : 12;
  for (let tries = 0, placed = 0; placed < nLow && tries < 300; tries++) {
    const f = low[tries];
    const d = f ? f[0] : 1.0 + rand() * 4.5;
    const side = f ? f[1] : (rand() * 2 - 1) * (0.7 + d * 0.55);
    const p = at.clone().addScaledVector(view, d).addScaledVector(face, side);
    if (!f && !clearOf(p.x, p.z, 0.9)) continue;
    const shrub = f ? f[2] : rand() < 0.35;
    const o = opts.understory(rand(), shrub);
    const s = f ? f[3] : shrub ? 0.9 + rand() * 0.6 : 1.2 + rand() * 1.2;
    o.position.set(p.x, 0, p.z);
    o.rotation.y = rand() * Math.PI * 2;
    o.scale.setScalar(s);
    o.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
    });
    makeBendable(o, (o.userData.height as number) ?? 0.5, 1);
    scene.add(o);
    placed++;
  }

  // Sun flecks: sunlight through gaps in the canopy, glinting on wet leaves in the glade behind.
  const fleckTex = fleckTexture();
  const flecks: { s: THREE.Sprite; base: number; w: number; ph: number }[] = [];
  const nFlecks = lite ? 20 : 40;
  for (let i = 0; i < nFlecks; i++) {
    const d = 2.5 + Math.pow(rand(), 0.8) * 7;
    const side = (rand() * 2 - 1) * (0.8 + d * 0.42);
    v.copy(at)
      .addScaledVector(view, d)
      .addScaledVector(face, side)
      .setY(0.25 + rand() * (0.7 + d * 0.22));
    const base = 4 + rand() * 5;
    // Writes its own depth, so the lens blurs it by its own distance (not by what lies behind it).
    const mat = new THREE.SpriteMaterial({
      map: fleckTex,
      color: new THREE.Color(1.0, 0.88, 0.62).multiplyScalar(base),
      blending: THREE.AdditiveBlending,
      depthWrite: true,
      alphaTest: 0.08,
      fog: false,
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(v);
    s.scale.setScalar(0.07 + rand() * 0.09);
    scene.add(s);
    flecks.push({ s, base, w: 0.6 + rand() * 1.4, ph: rand() * 6.28 });
  }
  // A shaft of sunlight slanting down behind the flower: faint, until the sun breaks through the
  // canopy as the bird arrives (V71, a key moment), then softening again.
  const SHAFT = new THREE.Color(1.0, 0.9, 0.68);
  let shaftColor: THREE.Color | null = null;
  {
    const len = 16;
    const geo = new THREE.CylinderGeometry(0.32, 0.55, len, 24, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { uColor: { value: SHAFT.clone().multiplyScalar(0.14) } },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying float vY;
        void main(){ float core = pow(abs(dot(normalize(vN), normalize(vV))), 2.5);
          float ends = smoothstep(0.0, 0.35, vY) * smoothstep(1.0, 0.6, vY);
          gl_FragColor = vec4(uColor * core * ends, 1.0); }`,
    });
    const shaft = new THREE.Mesh(geo, mat);
    const sun = opts.sunDir.clone().normalize();
    const through = at.clone().addScaledVector(view, 2.8).addScaledVector(face, 0.3).setY(1.0);
    shaft.position.copy(through).addScaledVector(sun, len * 0.3);
    shaft.quaternion.setFromUnitVectors(up, sun);
    shaft.renderOrder = 2;
    scene.add(shaft);
    shaftColor = mat.uniforms.uColor.value as THREE.Color;
  }

  // ── The hummingbird ────────────────────────────────────────────────────────────
  const clip = (prefix: string) => birdG.animations.find((a) => a.name.startsWith(prefix))!;
  const isWing = (t: THREE.KeyframeTrack) => WING_BONE.test(t.name.split(".")[0]);
  const split = (c: THREE.AnimationClip) => ({
    w: new THREE.AnimationClip(`${c.name}:wings`, c.duration, c.tracks.filter(isWing)),
    b: new THREE.AnimationClip(
      `${c.name}:body`,
      c.duration,
      c.tracks.filter((t) => !isWing(t)),
    ),
  });
  const hover = split(clip("01_Hover"));
  const feed = split(clip("06_Flower"));

  type Rig = { root: THREE.Object3D; mixer: THREE.AnimationMixer; acts: THREE.AnimationAction[] };
  const rig = (root: THREE.Object3D): Rig => {
    const mixer = new THREE.AnimationMixer(root);
    const acts = [hover.w, hover.b, feed.w, feed.b].map((c) => {
      const a = mixer.clipAction(c);
      a.play();
      return a;
    });
    return { root, mixer, acts };
  };
  const wrap = (t: number, d: number) => ((t % d) + d) % d;
  /** Pose a rig: wing time, body times, weight of the feeding clip. */
  const pose = (r: Rig, wingT: number, hoverT: number, feedT: number, f: number) => {
    const [hw, hb, fw, fb] = r.acts;
    hw.time = wrap(wingT, hover.w.duration);
    fw.time = wrap(wingT, feed.w.duration);
    hb.time = wrap(hoverT, hover.b.duration);
    fb.time = wrap(feedT, feed.b.duration);
    hw.setEffectiveWeight(1 - f);
    hb.setEffectiveWeight(1 - f);
    fw.setEffectiveWeight(f);
    fb.setEffectiveWeight(f);
    r.mixer.update(0);
  };

  const src = birdG.scene;
  let plumage: THREE.SkinnedMesh | null = null;
  src.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    m.castShadow = true;
    m.frustumCulled = false;
    const n = m.geometry.attributes.position.count;
    if (!plumage || n > plumage.geometry.attributes.position.count) plumage = m;
  });
  const plum = plumage as unknown as THREE.SkinnedMesh;
  // How much each plumage vertex belongs to the wing (sum of its wing-bone weights).
  {
    const si = plum.geometry.getAttribute("skinIndex");
    const sw = plum.geometry.getAttribute("skinWeight");
    const wingBone = plum.skeleton.bones.map((b) => WING_SKIN.test(b.name));
    const aWing = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) {
      let s = 0;
      for (let k = 0; k < 4; k++) if (wingBone[si.getComponent(i, k)]) s += sw.getComponent(i, k);
      aWing[i] = s;
    }
    plum.geometry.setAttribute("aWing", new THREE.BufferAttribute(aWing, 1));
  }
  const baseMat = plum.material as THREE.MeshStandardMaterial;
  const wingPars = "#include <common>\nattribute float aWing; varying float vWing;";
  const wingVert = "#include <begin_vertex>\nvWing = aWing;";
  // The bird itself: its wings fade out (dithered) as the shutter blur takes over.
  const uCut = { value: 0 };
  baseMat.onBeforeCompile = (sh) => {
    sh.uniforms.uCut = uCut;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", wingPars)
      .replace("#include <begin_vertex>", wingVert);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uCut; varying float vWing;")
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vWing > 0.5 && ign < uCut) discard;`,
      );
  };
  baseMat.customProgramCacheKey = () => "hb-body";
  // The blur: copies of the wing at poses spread over one exposure, laid over each other.
  const uGhost = { value: 0 };
  const ghostMat = baseMat.clone();
  ghostMat.transparent = true;
  ghostMat.depthWrite = false;
  ghostMat.onBeforeCompile = (sh) => {
    sh.uniforms.uGhost = uGhost;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", wingPars)
      .replace("#include <begin_vertex>", wingVert);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uGhost; varying float vWing;")
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\n  if (vWing < 0.5) discard;",
      )
      .replace(
        "#include <opaque_fragment>",
        "#include <opaque_fragment>\n  gl_FragColor.a = uGhost;",
      );
  };
  ghostMat.customProgramCacheKey = () => "hb-wing-blur";

  const holder = new THREE.Group();
  const main = rig(src);
  holder.add(src);
  const nGhost = lite ? 4 : 8;
  const ghosts: Rig[] = [];
  for (let i = 0; i < nGhost; i++) {
    const c = cloneSkinned(src);
    c.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      m.castShadow = false;
      if (m.isSkinnedMesh && m.geometry === plum.geometry) {
        m.material = ghostMat;
        m.renderOrder = 4;
      } else m.visible = false;
    });
    holder.add(c);
    ghosts.push(rig(c));
  }

  // Size and heading: the model faces +X.
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(plum);
  const scale = BIRD_LENGTH / Math.max(1e-3, box.max.x - box.min.x);
  holder.scale.setScalar(scale);
  holder.rotation.y = Math.atan2(-face.z, face.x);
  scene.add(holder);
  // Where the bill tip is when it feeds (clip 06 at its start), in the bird's own space.
  pose(main, 0, 0, 0, 1);
  src.updateMatrixWorld(true);
  const billBone = src.getObjectByName("bill_tip_0");
  const rootBone = src.getObjectByName("root_55") ?? src.getObjectByName("hips_54");
  const billLocal = billBone
    ? billBone.getWorldPosition(new THREE.Vector3())
    : new THREE.Vector3(0.9, 0.05, 0);
  const bodyLocal = rootBone ? rootBone.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  const rot = new THREE.Matrix4().makeRotationY(holder.rotation.y);
  const toWorld = (p: THREE.Vector3) => p.clone().multiplyScalar(scale).applyMatrix4(rot);
  // Feeding: the bill tip in the bract's mouth. Sensing: a hand's width back, a little higher.
  const feedAt = mouth.clone().sub(toWorld(billLocal));
  const hoverAt = feedAt
    .clone()
    .addScaledVector(face, -0.085)
    .addScaledVector(up, 0.028)
    .addScaledVector(toCam, 0.012);
  /** Between the bird (as it feeds) and the bract: what the lens frames. */
  const subject = feedAt.clone().add(toWorld(bodyLocal)).lerp(mouth, 0.55);

  let wingT = 0;
  let hoverT = 0;
  let feedT = 0;
  const state = { slow: 0 };
  function update(dt: number, time: number, u: number) {
    // sense (hover) → decide → act (min-jerk reach in) → feed; time slows as it feeds.
    const reach = minJerk((u - 0.4) / 0.16);
    const f = smooth(0.46, 0.56, u);
    const slow = smooth(0.58, 0.68, u);
    state.slow = slow;
    const sigma = 1 + (1 / REAL - 1) * slow; // how fast time runs (1 = real time)
    const wingRate = REAL * sigma; // clip seconds of wing stroke per second
    wingT += dt * wingRate;
    hoverT += dt * sigma;
    // The feeding clip starts at its first probe each time the bird goes in.
    feedT = f > 0 ? feedT + dt * sigma : 0;
    holder.position.copy(hoverAt).lerp(feedAt, reach);
    pose(main, wingT, hoverT, feedT, f);
    // Motion blur: the wing's poses over one exposure, trailing the current one.
    const spread = Math.min(CYCLE * 0.95, wingRate * SHUTTER);
    const cut = smooth(0.012, 0.04, spread);
    uCut.value = cut;
    uGhost.value = cut * (lite ? 0.4 : 0.26);
    for (let i = 0; i < ghosts.length; i++) {
      const k = ghosts.length > 1 ? i / (ghosts.length - 1) : 0;
      ghosts[i].root.visible = cut > 0.001;
      if (ghosts[i].root.visible) pose(ghosts[i], wingT - spread * k, hoverT, feedT, f);
    }
    // Leaves move across the sun: the flecks come and go. A glint is a reflection, seen only from
    // near the angle it was cast; from far off (other chapters) they fade.
    const near = smooth(16, 7, opts.camera.position.distanceTo(at));
    // The sunbeam: breaks through as the bird reaches in, holds while it feeds, eases at the end.
    const beam = smooth(0.3, 0.48, u) * (1 - smooth(0.85, 1.0, u));
    shaftColor?.copy(SHAFT).multiplyScalar(0.14 * (1 + 6 * beam));
    for (const fl of flecks) {
      const k = 0.55 + 0.45 * Math.sin(time * fl.w + fl.ph);
      (fl.s.material as THREE.SpriteMaterial).color
        .setRGB(1.0, 0.88, 0.62)
        .multiplyScalar(fl.base * k * k * near * (1 + 0.8 * beam));
      fl.s.visible = near > 0.001;
    }
  }
  update(0, 0, 0);
  return { update, mouth, hoverAt, feedAt, subject, state };
}
