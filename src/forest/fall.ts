/**
 * The waterfall (V77, third design): the forest stream comes down a broken cliff a little over four
 * metres high, as streams do in the rainforest round Presidente Figueiredo, north of Manaus. It stands
 * upstream, seen when the walk turns back to the water (09).
 *
 *   rock    real cliffs: two photo-scans ("Rock Face 01" and "02", Poly Haven, CC0) set side by side
 *           into a hillside whose rock is pushed in and out by a scan's height map (displacement, laid
 *           on from three sides so it never stretches), with moss, litter, ferns and fallen stones
 *   water   not drawn but let fall: hundreds of threads start at the brink and are followed down over
 *           the scans' own surface, under gravity. They leap where the rock overhangs, land on ledges,
 *           slide, scatter and turn white as air gets into them. Each remembers when the water passes
 *           each point, so its pattern runs down it at the speed the water really has there
 *   wet     the rock is dark and glossy where threads or spray touch it
 *   foot    where threads land: drops thrown up, mist that fades softly into what it meets
 *           (lib/air.ts), and foam carried off by the stream's flow map (flow.ts)
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { softPuffs } from "@/lib/air";
import type { Splash, Stone } from "./flow";
import { rng } from "./physics";
import { windTime } from "./wind";

type River = {
  at: (s: number, d: number, y?: number, out?: THREE.Vector3) => THREE.Vector3;
  local: (x: number, z: number) => { s: number; d: number };
};

const WATER_Y = -0.12;
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, y: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let u = x - i;
  let v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) +
    (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Fine threads of water, as a texture that repeats: long tapered strokes of many widths. */
function threadTexture() {
  const N = 256;
  const a = new Float32Array(N * N);
  const rand = rng(77);
  for (let i = 0; i < 420; i++) {
    const x = rand() * N;
    const y0 = rand() * N;
    const len = N * (0.12 + rand() * rand() * 0.75);
    const w = 0.5 + rand() * rand() * 3.2;
    const lum = (0.25 + rand() * 0.75) / Math.sqrt(w);
    const lean = (rand() - 0.5) * 0.07;
    for (let k = 0; k < len; k++) {
      const taper = Math.sin((k / len) * Math.PI) ** 0.7;
      const cx = x + k * lean;
      for (let q = Math.floor(cx - w * 2); q <= cx + w * 2; q++) {
        const g = Math.exp(-(((q - cx) / w) ** 2)) * lum * taper;
        a[((((y0 + k) | 0) % N) + 0) * N + (((q % N) + N) % N)] += g;
      }
    }
  }
  const data = new Uint8Array(N * N);
  for (let i = 0; i < a.length; i++) data[i] = 255 * (1 - Math.exp(-a[i] * 0.75));
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function buildFall(
  scene: THREE.Scene,
  river: River,
  opts: {
    s: number;
    cliffs: [GLTF, GLTF];
    rock: { diff: THREE.Texture; nor: THREE.Texture; disp: THREE.Texture };
    stones: GLTF;
    fern: GLTF;
    litter: THREE.Texture | null;
    understory: (r: number, shrub: boolean) => THREE.Object3D;
    air: THREE.Scene;
    lite: boolean;
  },
) {
  const { lite } = opts;
  const rand = rng(4242);
  const gauss = () => (rand() + rand() + rand() + rand() - 2) * 0.87;
  for (const t of Object.values(opts.rock)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }

  // The fall's own frame: x across, y up, z out from the cliff and downstream. Turned a little to the walk.
  const origin = river.at(opts.s, 0, 0);
  const down = river
    .at(opts.s + 2, 0, 0)
    .sub(river.at(opts.s - 1, 0, 0))
    .normalize();
  const group = new THREE.Group();
  group.position.copy(origin);
  const toWalk = river
    .at(opts.s + 11, 8.6, 0)
    .sub(origin)
    .normalize();
  const face = down.clone().lerp(toWalk, 0.38).normalize();
  group.rotation.y = Math.atan2(face.x, face.z);
  group.userData.keep = true;
  group.userData.water = true;
  group.userData.farMirror = true;
  group.updateMatrixWorld();
  scene.add(group);

  // ── How wet the rock is: filled in from the threads below, read by the rock's material ────────
  const X0 = -7;
  const X1 = 7;
  const Y0 = -0.4;
  const Y1 = 5.6;
  const CELL = 0.04;
  const NX = Math.round((X1 - X0) / CELL);
  const NY = Math.round((Y1 - Y0) / CELL);
  const wetData = new Uint8Array(NX * NY);
  const wetMap = new THREE.DataTexture(wetData, NX, NY, THREE.RedFormat);
  wetMap.minFilter = wetMap.magFilter = THREE.LinearFilter;
  const inv = { value: group.matrixWorld.clone().invert() };
  const rockUniforms = { tWet: { value: wetMap }, uToFall: inv, uTime: { value: 0 } };
  const ROCK_GLSL = `uniform sampler2D tWet; uniform mat4 uToFall; uniform float uTime; float rWet; float rMoss;
    float rh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float rn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(rh(i), rh(i + vec2(1.0, 0.0)), f.x), mix(rh(i + vec2(0.0, 1.0)), rh(i + vec2(1.0, 1.0)), f.x), f.y); }
    float wetAt(vec3 w){ vec3 q = (uToFall * vec4(w, 1.0)).xyz;
      vec2 u = (q.xy - vec2(${X0.toFixed(1)}, ${Y0.toFixed(1)})) / vec2(${(X1 - X0).toFixed(1)}, ${(Y1 - Y0).toFixed(1)});
      float foot = 1.0 - smoothstep(0.0, 0.55, q.y);
      return max(texture2D(tWet, u).r, foot * 0.8 * (1.0 - smoothstep(4.0, 6.5, abs(q.x)))); }`;

  // ── The cliffs ────────────────────────────────────────────────────────────────────────────────
  const scanMat = (src: THREE.MeshStandardMaterial) => {
    const m = src.clone();
    m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, rockUniforms);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vUpN;")
        .replace(
          "#include <beginnormal_vertex>",
          "#include <beginnormal_vertex>\nvUpN = normalize(mat3(modelMatrix) * objectNormal);",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vUpN; ${ROCK_GLSL}`)
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
{ vec3 P = vFogWorld; float n = rn(P.xz * 1.3 + P.y * 0.8) * 0.6 + rn(P.xy * 5.0 + P.z * 4.0) * 0.4;
  rWet = clamp(wetAt(P), 0.0, 1.0);
  float g = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  // The scans' warm, dry colours, greyed by lichen and damp; moss on whatever faces up.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(g), 0.75) * vec3(0.80, 0.80, 0.70);
  rMoss = smoothstep(0.5, 0.86, vUpN.y * 0.62 + n * 0.55) * (1.0 - 0.75 * smoothstep(0.3, 0.9, rWet));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.026, 0.040, 0.010) * (0.35 + 1.5 * n) * (0.6 + 0.8 * rn(P.xy * 38.0 + P.z * 31.0)) + diffuseColor.rgb * 0.22, rMoss * 0.85);
  diffuseColor.rgb *= mix(1.0, 0.40, rWet * (1.0 - 0.4 * rMoss)); }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
float film = rWet * (1.0 - rMoss * 0.8);
roughnessFactor = mix(max(roughnessFactor, 0.8), 0.16 + 0.12 * rn(vFogWorld.xy * 9.0 + vec2(0.0, uTime * 2.2)), film);`,
        );
    };
    m.customProgramCacheKey = () => "fall-scan";
    return m;
  };
  const colliders: THREE.Mesh[] = [];
  const cliff = (
    k: 0 | 1,
    at: [number, number, number],
    size: number,
    tilt: number,
    yaw: number,
    mirror = 1,
  ) => {
    const o = opts.cliffs[k].scene.clone(true);
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = scanMat(m.material as THREE.MeshStandardMaterial);
      m.castShadow = m.receiveShadow = !lite;
      colliders.push(m);
    });
    const h = new THREE.Group();
    h.add(o);
    h.scale.set(size * mirror, size, size);
    h.rotation.set(tilt, yaw, 0, "YXZ");
    h.position.set(...at);
    group.add(h);
  };
  cliff(0, [-0.1, -0.3, 0.55], 1.12, 0.24, 0.05); // the middle, with the overhang the water leaps from
  cliff(1, [-3.2, -0.3, 0.1], 1.5, 0.22, 0.42);
  cliff(1, [3.1, -0.35, 0.0], 1.42, 0.24, -0.4, -1);
  cliff(1, [-3.6, 2.0, -1.5], 1.25, 0.2, 0.2, -1);
  cliff(1, [3.7, 1.9, -1.4], 1.15, 0.2, -0.3);

  // ── The hillside they stand in ─────────────────────────────────────────────────────────────────
  const top = (x: number) =>
    4.15 * (1 - smooth(5, 19, Math.abs(x + 1.2 * (noise(x * 0.2, 4) - 0.5)))) +
    0.7 * (noise(x * 0.45, 9) - 0.5);
  /** The hillside at t (0 its foot .. 1 the brink .. 2 far back) and x. */
  const hill = (t: number, x: number, out: THREE.Vector3) => {
    const H = top(x);
    const side = smooth(3.5, 9, Math.abs(x));
    const up = Math.min(1, t);
    const z0 = -0.55 - 0.5 * side + 2.4 * smooth(6, 14, Math.abs(x));
    const lean = lerp2(1.9, 4.6, side);
    const y =
      t <= 1
        ? -0.6 + (H + 0.6) * Math.pow(up, lerp2(0.85, 1.15, side))
        : H + 0.25 * (t - 1) - 6 * smooth(1.5, 2, t);
    const z = z0 - lean * up - (t > 1 ? (t - 1) * 11 : 0);
    const n = (noise(x * 0.7, y * 0.9 + 5) - 0.5) * 0.9 + (noise(x * 1.9 + 9, y * 2.2) - 0.5) * 0.4;
    return out.set(x, y + 0.25 * n * side, z + n * (1 - 0.5 * side));
  };
  const rows = lite ? 60 : 150;
  const cols = lite ? 120 : 300;
  const pos: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const w = (j / cols) * 2 - 1;
      const f = i / rows;
      hill(
        f < 0.8 ? f / 0.8 : 1 + ((f - 0.8) / 0.2) * 1,
        Math.sign(w) * Math.pow(Math.abs(w), 1.2) * 20,
        v,
      );
      pos.push(v.x, v.y, v.z);
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  hg.setIndex(idx);
  hg.computeVertexNormals();
  const hillMat = new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide });
  hillMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, rockUniforms, {
      tR: { value: opts.rock.diff },
      tN: { value: opts.rock.nor },
      tH: { value: opts.rock.disp },
      tL: { value: opts.litter ?? opts.rock.diff },
    });
    const TRI =
      "vec3 triW(vec3 n){ vec3 w = pow(abs(n), vec3(3.0)); return w / (w.x + w.y + w.z); }";
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform sampler2D tH; varying vec3 vGn; varying vec3 vGp; ${TRI}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
{ // Displacement: the scan's own height map pushes the rock in and out, from three sides.
  vec3 q = (modelMatrix * vec4(position, 1.0)).xyz; vec3 n = normalize(mat3(modelMatrix) * normal); vec3 w = triW(n);
  float h = texture2D(tH, q.zy * 0.34).r * w.x + texture2D(tH, q.xz * 0.34).r * w.y + texture2D(tH, q.xy * 0.34).r * w.z;
  transformed += normal * (h - 0.5) * 0.62; vGn = n; vGp = q; }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform sampler2D tR, tN, tL; varying vec3 vGn; varying vec3 vGp; vec3 gW; ${TRI} ${ROCK_GLSL}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{ vec3 N = normalize(vGn); vec3 P = vGp; gW = triW(N);
  vec3 rock = texture2D(tR, P.zy * 0.34).rgb * gW.x + texture2D(tR, P.xz * 0.34).rgb * gW.y + texture2D(tR, P.xy * 0.34).rgb * gW.z;
  float n = rn(P.xz * 0.9 + P.y) * 0.6 + rn(P.xz * 3.7 - P.y * 2.0) * 0.4;
  rWet = clamp(wetAt(P), 0.0, 1.0);
  vec3 col = mix(rock, vec3(dot(rock, vec3(0.333))), 0.6) * vec3(0.72, 0.72, 0.62);
  rMoss = smoothstep(0.38, 0.72, N.y * 0.7 + n * 0.55);
  col = mix(col, vec3(0.026, 0.040, 0.010) * (0.4 + 1.4 * n) + rock * 0.12, rMoss * 0.85);
  float lies = smoothstep(0.55, 0.85, N.y + (n - 0.5) * 0.4) * (1.0 - rWet);
  col = mix(col, texture2D(tL, P.xz * 0.45).rgb * vec3(0.42, 0.40, 0.36), lies);
  diffuseColor.rgb = col * mix(1.0, 0.4, rWet); }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.92, 0.25, rWet * (1.0 - rMoss * 0.7));",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{ vec3 a = texture2D(tN, vGp.zy * 0.34).xyz * 2.0 - 1.0; vec3 b = texture2D(tN, vGp.xz * 0.34).xyz * 2.0 - 1.0; vec3 c = texture2D(tN, vGp.xy * 0.34).xyz * 2.0 - 1.0;
  vec3 dd = vec3(0.0, a.y, a.x) * gW.x + vec3(b.x, 0.0, b.y) * gW.y + vec3(c.x, c.y, 0.0) * gW.z;
  normal = normalize((viewMatrix * vec4(normalize(normalize(vGn) + dd), 0.0)).xyz); }`,
      );
  };
  const hillside = new THREE.Mesh(hg, hillMat);
  hillside.receiveShadow = true;
  group.add(hillside);

  // ── The rock as the water meets it: how far out it stands, for every x and height ──────────────
  const front = new Float32Array(NX * NY).fill(-50);
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const raster = (geo: THREE.BufferGeometry, m: THREE.Matrix4) => {
    const p = geo.attributes.position;
    const ix = geo.index!;
    for (let t = 0; t < ix.count; t += 3) {
      A.fromBufferAttribute(p, ix.getX(t)).applyMatrix4(m);
      B.fromBufferAttribute(p, ix.getX(t + 1)).applyMatrix4(m);
      C.fromBufferAttribute(p, ix.getX(t + 2)).applyMatrix4(m);
      const den = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x, C.x) - X0) / CELL));
      const i1 = Math.min(NX - 1, Math.ceil((Math.max(A.x, B.x, C.x) - X0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(A.y, B.y, C.y) - Y0) / CELL));
      const j1 = Math.min(NY - 1, Math.ceil((Math.max(A.y, B.y, C.y) - Y0) / CELL));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = X0 + i * CELL;
          const y = Y0 + j * CELL;
          const a = ((B.y - C.y) * (x - C.x) + (C.x - B.x) * (y - C.y)) / den;
          const b = ((C.y - A.y) * (x - C.x) + (A.x - C.x) * (y - C.y)) / den;
          const c = 1 - a - b;
          if (a < -0.02 || b < -0.02 || c < -0.02) continue;
          const z = a * A.z + b * B.z + c * C.z;
          if (z > front[j * NX + i]) front[j * NX + i] = z;
        }
    }
  };
  group.updateMatrixWorld(true);
  const toFall = inv.value;
  const M = new THREE.Matrix4();
  for (const m of colliders) raster(m.geometry, M.multiplyMatrices(toFall, m.matrixWorld));
  const scanFront = front.slice();
  raster(hg, new THREE.Matrix4());
  const zAt = (x: number, y: number) => {
    const fx = Math.min(NX - 1.001, Math.max(0, (x - X0) / CELL));
    const fy = Math.min(NY - 1.001, Math.max(0, (y - Y0) / CELL));
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = fx - i;
    const w = fy - j;
    const k = j * NX + i;
    return (
      (front[k] * (1 - u) + front[k + 1] * u) * (1 - w) +
      (front[k + NX] * (1 - u) + front[k + NX + 1] * u) * w
    );
  };
  /** The brink over x: the top of the middle cliff there. */
  const brink = (x: number) => {
    const i = Math.min(NX - 1, Math.max(0, Math.round((x - X0) / CELL)));
    for (let j = NY - 1; j > 0; j--) if (scanFront[j * NX + i] > -40) return Y0 + j * CELL;
    return 0;
  };

  // ── The water, let fall ────────────────────────────────────────────────────────────────────────
  // Most of the stream goes over in one place; the rest finds its own way down beside it.
  // Each stream is a handful of strands, as water gathers in the notches of the brink.
  const chutes: [number, number, number][] = [
    [0.42, 0.34, 0.5],
    [-0.45, 0.2, 0.2],
    [1.25, 0.16, 0.14],
    [-1.35, 0.1, 0.08],
    [0.3, 0.9, 0.08],
  ];
  const strands = chutes.flatMap(([x, w, share]) => {
    const n = Math.max(2, Math.round(share * 26));
    return Array.from({ length: n }, () => ({
      x: x + gauss() * w,
      w: 0.015 + rand() * rand() * 0.13,
      turn: gauss() * 0.3,
      seed: rand() * 40,
      share: (share / n) * (0.4 + rand() * 1.2),
    }));
  });
  const total = strands.reduce((q, c) => q + c.share, 0);
  const N = lite ? 420 : 1100;
  const PTS = lite ? 22 : 34;
  const wet = new Float32Array(NX * NY);
  type Hit = { p: THREE.Vector3; power: number };
  const hits: Hit[] = [];
  const lands: Hit[] = [];
  const sPos: number[] = [];
  const sTan: number[] = [];
  const sA: number[] = []; // side, time, width, air
  const sB: number[] = []; // seed, brightness, how far down 0..1, speed
  const sIdx: number[] = [];
  const dt = 1 / 100;
  for (let n = 0; n < N; n++) {
    let r = rand() * total;
    let strand = strands[0];
    for (const c of strands) {
      strand = c;
      r -= c.share;
      if (r <= 0) break;
    }
    const x0 = strand.x + gauss() * strand.w;
    const lip = brink(x0);
    if (lip < 3) continue;
    const layer = rand(); // 0 clings to the rock .. 1 rides on top
    const skin = 0.015 + 0.07 * layer;
    const p = new THREE.Vector3(x0, lip + 0.03 + 0.05 * layer, zAt(x0, lip - 0.08) - 0.75);
    const q = new THREE.Vector3(strand.turn + gauss() * 0.07, 0, 0.7 + 0.7 * layer + rand() * 0.3);
    let air = 0.05;
    let free = 0;
    const path: number[][] = [];
    for (let step = 0; step < 420; step++) {
      path.push([p.x, p.y, p.z, step * dt, air, Math.max(0, p.z - zAt(p.x, p.y))]);
      q.y -= 9.81 * dt;
      const oldY = p.y;
      p.addScaledVector(q, dt);
      if (p.y < WATER_Y) {
        lands.push({ p: new THREE.Vector3(p.x, WATER_Y, p.z), power: Math.min(1, q.length() / 7) });
        path.push([p.x, WATER_Y - 0.03, p.z, (step + 1) * dt, air, 0.3]);
        break;
      }
      const z = zAt(p.x, p.y) + skin;
      const below = p.y < lip - 0.02;
      if (z > p.z && z > -40 && below) {
        const speed = q.length();
        if (z - p.z > 0.09) {
          // Landed on a ledge: it stops falling, splashes, and runs on out over the edge.
          const power = Math.min(1, Math.abs(q.y) / 5.5);
          p.y = oldY;
          q.y = 0.18 * power * rand();
          q.z = Math.max(q.z * 0.7, 0) + 0.35 + 0.8 * power * rand();
          q.x = q.x * 0.6 + gauss() * (0.12 + 0.55 * power);
          if (power > 0.3 && rand() < 0.5) hits.push({ p: p.clone(), power });
          air = Math.min(1, air + 0.95 * power);
        } else {
          // Sliding: it keeps to the rock and loses a little speed to it.
          const gx = (zAt(p.x + 0.06, p.y) - zAt(p.x - 0.06, p.y)) / 0.12;
          const gy = (zAt(p.x, p.y + 0.06) - zAt(p.x, p.y - 0.06)) / 0.12;
          A.set(-Math.max(-2, Math.min(2, gx)), -Math.max(-3, Math.min(3, gy)), 1).normalize();
          const into = q.dot(A);
          if (into < 0) q.addScaledVector(A, -into * 1.06);
          q.multiplyScalar(1 - 1.9 * dt);
          // It runs together into the rock's channels, where the face stands furthest back.
          q.x += (zAt(p.x - 0.12, p.y - 0.05) - zAt(p.x + 0.12, p.y - 0.05)) * 7 * dt;
          q.x += gauss() * 0.05 * Math.min(1, -into);
          p.z = z;
          if (-into > 1.6 && rand() < 0.25)
            hits.push({ p: p.clone(), power: Math.min(1, -into / 5) });
          // Bubbles leave a thin sheet quickly: it clears again until the next step breaks it.
          air = Math.max(
            0,
            Math.min(
              1,
              air + (into < -0.8 ? -into * 0.16 : 0) - air * 1.5 * dt + 0.02 * speed * dt,
            ),
          );
        }
        free = 0;
      } else {
        free += dt;
        // In the air it breaks up the longer it falls.
        air = Math.min(1, air + dt * (0.3 + 1.5 * free));
        q.x += gauss() * 0.012;
      }
      const ci = Math.round((p.x - X0) / CELL);
      const cj = Math.round((p.y - Y0) / CELL);
      if (ci >= 0 && ci < NX && cj >= 0 && cj < NY) wet[cj * NX + ci] += 1;
    }
    if (path.length < 12) continue;
    // One ribbon a thread: points evenly spaced in time, a width that grows as it breaks up.
    const seed = strand.seed + rand() * 0.9;
    const base = sPos.length / 3;
    const T = path.length - 1;
    const wide = (0.009 + rand() * rand() * 0.032) * (lite ? 1.6 : 1);
    for (let i = 0; i < PTS; i++) {
      const f = (i / (PTS - 1)) * T;
      const a = path[Math.floor(f)];
      const b = path[Math.min(T, Math.floor(f) + 1)];
      const k = f - Math.floor(f);
      const at = (c: number) => a[c] + (b[c] - a[c]) * k;
      const w0 = path[Math.max(0, Math.floor(f) - 3)];
      const w1 = path[Math.min(T, Math.floor(f) + 4)];
      B.set(w1[0] - w0[0], w1[1] - w0[1], w1[2] - w0[2]);
      const speed = B.length() / Math.max(dt, w1[3] - w0[3]);
      B.normalize();
      for (const side of [-1, 1]) {
        sPos.push(at(0), at(1), at(2));
        sTan.push(B.x, B.y, B.z);
        sA.push(side, at(3), wide * (0.8 + 1.3 * at(4)), at(4));
        // Threads next to the rock lie in the shade of the ones in front.
        sB.push(
          seed,
          0.42 + 0.58 * Math.min(1, at(5) / 0.22) * (0.75 + 0.25 * layer),
          i / (PTS - 1),
          speed,
        );
      }
      if (i < PTS - 1) {
        const o = base + i * 2;
        sIdx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    }
  }
  // Wet: where water ran, and a hand's breadth round it.
  {
    let a = wet.map((w) => Math.min(1, w / 5));
    for (let pass = 0; pass < 7; pass++) {
      const b = a.slice();
      for (let j = 1; j < NY - 1; j++)
        for (let i = 1; i < NX - 1; i++) {
          const k = j * NX + i;
          b[k] = Math.max(
            a[k] * 0.985,
            (a[k] * 2 + a[k - 1] + a[k + 1] + a[k + NX] * 1.3 + a[k - NX] * 0.7) / 6,
          );
        }
      a = b;
    }
    for (let k = 0; k < a.length; k++) wetData[k] = 255 * Math.min(1, a[k] * 1.5);
    wetMap.needsUpdate = true;
  }

  const uniforms = {
    uTime: rockUniforms.uTime,
    uLight: { value: new THREE.Color(1, 1, 1) },
    uSun: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() },
    uFogDensity: { value: 0 },
  };
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.Float32BufferAttribute(sPos, 3));
  wg.setAttribute("aTan", new THREE.Float32BufferAttribute(sTan, 3));
  wg.setAttribute("aA", new THREE.Float32BufferAttribute(sA, 4));
  wg.setAttribute("aB", new THREE.Float32BufferAttribute(sB, 4));
  wg.setIndex(sIdx);
  const water = new THREE.Mesh(
    wg,
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, tThreads: { value: threadTexture() } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Colour blends as usual; alpha keeps how much of the rock still shows (optics.ts reads it).
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float uTime; attribute vec3 aTan; attribute vec4 aA; attribute vec4 aB; varying vec4 vA; varying vec4 vB; varying float vD;
        void main(){ vA = aA; vB = aB;
          vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; vec3 t = normalize(mat3(modelMatrix) * aTan);
          // Threads in the air waver a little, each in its own time, more the further they have come.
          float wob = aB.z * aA.w * 0.028; w.x += sin(uTime * 5.0 - aA.y * 9.0 + aB.x * 7.0) * wob; w.z += cos(uTime * 4.1 - aA.y * 8.0 + aB.x * 3.0) * wob;
          vec3 side = normalize(cross(t, cameraPosition - w));
          w += side * aA.x * aA.z; vD = length(cameraPosition - w);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform sampler2D tThreads; uniform vec3 uLight, uSun, uFog; uniform float uFogDensity;
        varying vec4 vA; varying vec4 vB; varying float vD;
        void main(){
          float air = vA.w; float t = vA.y - uTime;
          float a = texture2D(tThreads, vec2(vA.x * vA.z * 3.0 + vB.x, t * 0.62 + vB.x * 0.37)).r;
          float b = texture2D(tThreads, vec2(vA.x * vA.z * 6.1 - vB.x * 1.7, t * 1.35 + vB.x)).r;
          // Pulses: more and less water comes over the brink, and that travels down too.
          float gust = 0.62 + 0.24 * sin(t * 5.3 + vB.x * 1.6) * sin(t * 2.27 + vB.x) + 0.2 * sin(t * 11.0 - vB.x * 2.0);
          float body = a * 0.6 + b * 0.65;
          float edge = 1.0 - vA.x * vA.x;
          float cover = edge * smoothstep(mix(0.34, 0.20, air), mix(0.98, 0.80, air), body * gust + 0.06) * mix(0.14, 0.5, smoothstep(0.05, 0.6, air));
          cover *= smoothstep(0.0, 0.16, vB.z + 0.05 * sin(vB.x * 5.0));
          // Clear and dark where it slides, white where air is in it; a little light comes through it.
          vec3 white = vec3(0.86, 0.90, 0.89) * (uLight * vB.y + uSun * (0.35 + 0.65 * vB.y));
          vec3 clear = vec3(0.20, 0.23, 0.20) * uLight;
          vec3 col = mix(clear, white, smoothstep(0.05, 0.5, air) * (0.3 + 1.05 * body * (0.55 + 0.6 * gust)));
          col = mix(col, uFog, 1.0 - exp(-uFogDensity * uFogDensity * vD * vD));
          if (cover < 0.004) discard;
          gl_FragColor = vec4(col, cover);
        }`,
    }),
  );
  water.frustumCulled = false;
  water.renderOrder = 3; // over the stream's own surface (lib/water.ts, 2)
  group.add(water);

  // ── Drops thrown up where it lands ────────────────────────────────────────────────────────────
  const all = [...hits, ...lands];
  const pick = () => all[Math.floor(rand() * all.length)];
  if (all.length) {
    const nd = lite ? 220 : 800;
    const dp = new Float32Array(nd * 3);
    const dv = new Float32Array(nd * 4);
    for (let i = 0; i < nd; i++) {
      const h = pick();
      dp.set([h.p.x + gauss() * 0.08, h.p.y + 0.02, h.p.z + 0.03], i * 3);
      const up = (0.7 + rand() * 1.9) * (0.4 + h.power);
      dv.set([gauss() * 0.9, up, 0.2 + rand() * 0.9, rand() * 20], i * 4);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
    dg.setAttribute("aV", new THREE.BufferAttribute(dv, 4));
    const drops = new THREE.Points(
      dg,
      new THREE.ShaderMaterial({
        uniforms: { ...uniforms, uPx: { value: 600 } },
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float uTime, uPx; attribute vec4 aV; varying float vO;
          void main(){ float life = 0.75; float t = fract(uTime / life * 0.9 + aV.w) * life;
            vec3 p = position + aV.xyz * t; p.y -= 4.9 * t * t;
            vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
            float s = uPx * 0.011 / max(0.5, -mv.z); gl_PointSize = clamp(s, 1.0, 7.0);
            vO = min(1.0, s) * smoothstep(0.0, 0.05, t) * (1.0 - t / life); }`,
        fragmentShader: `uniform vec3 uLight, uSun; varying float vO;
          void main(){ vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard;
            gl_FragColor = vec4(vec3(0.9, 0.94, 0.94) * (uLight + uSun), vO * 0.75); }`,
      }),
    );
    drops.name = "drops";
    drops.frustumCulled = false;
    drops.renderOrder = 4;
    group.add(drops);
  }

  // ── Mist: rises where the water lands, drifts off down the stream and thins ────────────────────
  const mistU = {
    uTime: uniforms.uTime,
    uLight: { value: new THREE.Color() },
    uOut: { value: face },
  };
  if (all.length) {
    const nm = lite ? 26 : 70;
    const mp = new Float32Array(nm * 3);
    const ms = new Float32Array(nm * 4);
    for (let i = 0; i < nm; i++) {
      const foot = i < nm * 0.72;
      const from = foot && lands.length ? lands : all;
      const h = from[Math.floor(rand() * from.length)];
      A.set(h.p.x + gauss() * 0.4, h.p.y + 0.1, h.p.z + 0.15 + rand() * 0.4).applyMatrix4(
        group.matrixWorld,
      );
      mp.set([A.x, A.y, A.z], i * 3);
      ms.set([rand() * 30, 0.7 + rand() * 0.6, foot ? 1 : 0.55, rand() * 2 - 1], i * 4);
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("aAt", new THREE.BufferAttribute(mp, 3));
    mg.setAttribute("aM", new THREE.BufferAttribute(ms, 4));
    const mist = softPuffs({
      geometry: mg,
      count: nm,
      soft: 0.7,
      uniforms: mistU,
      attributes: "uniform float uTime; uniform vec3 uOut; attribute vec3 aAt; attribute vec4 aM;",
      puffGLSL: `void puff(out vec3 at, out float size, out float cover){
        float life = fract(uTime * 0.085 * aM.y + aM.x);
        vec3 side = vec3(uOut.z, 0.0, -uOut.x);
        at = aAt + uOut * life * 2.6 + side * aM.w * life * 1.3 + vec3(0.0, (0.25 + 1.5 * life) * aM.z * aM.y * smoothstep(0.0, 0.5, life), 0.0);
        size = (0.8 + 2.4 * life) * aM.z; cover = 0.21 * smoothstep(0.0, 0.12, life) * pow(1.0 - life, 1.5); }`,
    });
    opts.air.add(mist);
  }

  // ── Stones at the foot, ferns on the ledges, plants over the top and sides ─────────────────────
  const stones: Stone[] = [];
  const kinds: THREE.Mesh[] = [];
  opts.stones.scene.updateMatrixWorld(true);
  opts.stones.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) kinds.push(o as THREE.Mesh);
  });
  const stoneMat = kinds[0] ? scanMat(kinds[0].material as THREE.MeshStandardMaterial) : null;
  const box = new THREE.Box3();
  if (stoneMat)
    for (const [x, z, size, k, turn] of [
      [-2.2, 1.3, 1.7, 0, 0.4],
      [2.4, 1.1, 1.9, 2, 2.0],
      [-3.4, 1.9, 2.0, 3, 3.9],
      [3.7, 1.8, 1.5, 4, 5.2],
      [1.45, 1.75, 0.95, 1, 1.2],
      [-1.2, 2.2, 0.8, 5, 2.9],
      [0.5, 2.9, 0.6, 1, 4.4],
      [-2.9, 3.4, 0.9, 6, 0.9],
      [3.2, 3.3, 1.0, 0, 3.1],
      [-4.6, 3.0, 1.6, 2, 1.7],
      [5.0, 2.6, 1.7, 5, 0.2],
    ] as const) {
      const src = kinds[k % kinds.length];
      const m = new THREE.Mesh(src.geometry, stoneMat);
      const h = new THREE.Group();
      src.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      m.position.set(0, 0, 0);
      h.add(m);
      // They lie as they fell, on their long sides.
      m.quaternion.premultiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, turn, 0.3 * turn)),
      );
      box.setFromObject(h, true);
      const c = box.getCenter(new THREE.Vector3());
      m.position.sub(c);
      const s = size / Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      h.scale.setScalar(s);
      const tall = (box.max.y - box.min.y) * s;
      h.position.set(x, WATER_Y - 0.08 + tall * 0.14, z);
      m.castShadow = m.receiveShadow = !lite;
      group.add(h);
      h.updateMatrixWorld(true);
      A.set(x, 0, z).applyMatrix4(group.matrixWorld);
      const l = river.local(A.x, A.z);
      stones.push({ s: l.s, d: l.d, r: size * 0.5 });
    }

  // Stones along the lip, between the streams: a worn, uneven brink and not a cut edge.
  if (stoneMat)
    for (const [x, size, k, turn] of [
      [-0.02, 0.62, 1, 0.8],
      [0.86, 0.5, 5, 2.2],
      [1.62, 0.85, 3, 4.0],
      [-0.86, 0.72, 0, 5.1],
      [-1.75, 0.9, 6, 1.3],
      [2.3, 0.8, 2, 3.0],
    ] as const) {
      const src = kinds[k % kinds.length];
      const m = new THREE.Mesh(src.geometry, stoneMat);
      const h = new THREE.Group();
      src.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      m.position.set(0, 0, 0);
      m.quaternion.premultiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(1.35, turn, 0.2 * turn)),
      );
      h.add(m);
      box.setFromObject(h, true);
      m.position.sub(box.getCenter(new THREE.Vector3()));
      const s = size / Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      h.scale.setScalar(s);
      const y = brink(x);
      h.position.set(x, y + (box.max.y - box.min.y) * s * 0.1, zAt(x, y - 0.1) - size * 0.3);
      m.castShadow = m.receiveShadow = !lite;
      group.add(h);
    }

  const ferns: THREE.Mesh[] = [];
  opts.fern.scene.updateMatrixWorld(true);
  opts.fern.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) ferns.push(o as THREE.Mesh);
  });
  if (ferns.length) {
    const fernMat = (ferns[0].material as THREE.MeshStandardMaterial).clone();
    fernMat.color.setRGB(0.72, 0.85, 0.6);
    fernMat.side = THREE.DoubleSide;
    fernMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
{ // The falling water drags air with it: ferns beside it never stop trembling.
  float a = instanceMatrix[3].x * 5.0 + instanceMatrix[3].y * 3.0; float r = length(transformed.xz) + max(transformed.y, 0.0);
  transformed += vec3(sin(uTime * 2.3 + a + r * 4.0), sin(uTime * 3.7 + a * 1.3 + r * 6.0) * 0.6, cos(uTime * 2.9 + a + r * 3.0)) * 0.035 * r * r; }`,
        );
    };
    fernMat.customProgramCacheKey = () => "fall-fern";
    const spots: THREE.Matrix4[][] = ferns.map(() => []);
    const e = new THREE.Euler();
    const quat = new THREE.Quaternion();
    const count = lite ? 40 : 150;
    for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
      const x = (rand() * 2 - 1) * 6.4;
      const y = 0.5 + rand() * 4.3;
      const k = Math.round((y - Y0) / CELL) * NX + Math.round((x - X0) / CELL);
      if (front[k] < -40 || wetData[k] > 45) continue;
      // They root where there is a ledge or a crack: where the rock steps back above.
      const step = zAt(x, y - 0.05) - zAt(x, y + 0.14);
      if (step < 0.055 && rand() > 0.12) continue;
      const kind = Math.floor(rand() * ferns.length);
      e.set(0.35 + rand() * 0.5, rand() * 6.28, 0, "XYZ");
      spots[kind].push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y - 0.03, zAt(x, y) - 0.05),
          quat.setFromEuler(e),
          new THREE.Vector3().setScalar(0.55 + rand() * 0.75),
        ),
      );
      i++;
    }
    ferns.forEach((f, k) => {
      const g = f.geometry.clone();
      // The pack lays its plants out side by side: bring each to its own root.
      f.matrixWorld.decompose(A, quat, B);
      g.applyMatrix4(M.compose(new THREE.Vector3(), quat, B));
      const inst = new THREE.InstancedMesh(g, fernMat, Math.max(1, spots[k].length));
      spots[k].forEach((m, i) => inst.setMatrixAt(i, m));
      inst.count = spots[k].length;
      inst.receiveShadow = !lite;
      inst.userData.keep = true;
      inst.computeBoundingSphere();
      group.add(inst);
    });
  }
  const plants = lite ? 18 : 42;
  for (let i = 0; i < plants; i++) {
    const side = i % 2 ? 1 : -1;
    // On top of the cliff, leaning out over its edge, and up the slopes to either side.
    const above = i % 3 !== 1;
    const x = above ? side * (1.9 + rand() * 4.6) : side * (5.2 + rand() * 8);
    if (above) v.set(x, brink(x), zAt(x, brink(x) - 0.12) - 0.25 - rand() * 0.5);
    else hill(0.12 + rand() * 0.8, x, v);
    const o = opts.understory(rand(), rand() < 0.4);
    o.position.copy(v).applyMatrix4(group.matrixWorld);
    o.position.y -= 0.12;
    o.rotation.y = rand() * 6.28;
    o.scale.setScalar(above ? 0.9 + rand() * 0.8 : 1.2 + rand() * 1.5);
    o.userData.riverBank = true;
    o.userData.farMirror = true;
    o.userData.keep = true;
    scene.add(o);
  }

  // Where the water comes down into the stream, for the flow map.
  const splashes: Splash[] = [];
  {
    const cells = new Map<string, { s: number; d: number; n: number }>();
    for (const h of lands) {
      A.copy(h.p).applyMatrix4(group.matrixWorld);
      const l = river.local(A.x, A.z);
      const key = `${Math.round(l.s / 0.45)},${Math.round(l.d / 0.45)}`;
      const c = cells.get(key) ?? { s: 0, d: 0, n: 0 };
      cells.set(key, { s: c.s + l.s, d: c.d + l.d, n: c.n + 1 });
    }
    for (const c of cells.values())
      if (c.n > lands.length * 0.012)
        splashes.push({ s: c.s / c.n, d: c.d / c.n, power: Math.min(1, (c.n / lands.length) * 6) });
  }

  const light = new THREE.Color();
  const tmp = new THREE.Color();
  const drops = group.getObjectByName("drops") as THREE.Points | undefined;
  return {
    splashes,
    stones,
    update(
      time: number,
      hemi: THREE.HemisphereLight | undefined,
      sun: THREE.DirectionalLight | undefined,
      px: number,
    ) {
      uniforms.uTime.value = time;
      if (drops) (drops.material as THREE.ShaderMaterial).uniforms.uPx.value = px;
      light.setRGB(0, 0, 0);
      if (hemi) light.add(tmp.copy(hemi.color).multiplyScalar(hemi.intensity * 0.4));
      // Water full of air scatters light of every colour: at dusk it is pale grey, only a little blue.
      const pale = (c: THREE.Color, k: number) => {
        const g = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
        return c.lerp(tmp.setRGB(g, g, g), k);
      };
      uniforms.uLight.value.copy(pale(light, 0.8));
      if (sun)
        uniforms.uSun.value.copy(
          pale(light.copy(sun.color).multiplyScalar(sun.intensity * 0.15), 0.6),
        );
      mistU.uLight.value.copy(uniforms.uLight.value).add(uniforms.uSun.value).multiplyScalar(0.72);
      const fog = scene.fog as THREE.FogExp2 | null;
      if (fog) {
        uniforms.uFog.value.copy(fog.color);
        uniforms.uFogDensity.value = fog.density;
      }
    },
  };
}
const lerp2 = (a: number, b: number, t: number) => a + (b - a) * t;
