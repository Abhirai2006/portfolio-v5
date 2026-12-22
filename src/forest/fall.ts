/**
 * The waterfall (V76): the forest stream comes down over a broken rock ledge a few metres high, as
 * streams do in the rainforest round Presidente Figueiredo, north of Manaus, known for its waterfalls.
 * It stands upstream, seen when the walk turns back to the water (09).
 *
 *   ledge    one surface: a flat top, two uneven rock steps, and sides that slope away into the forest
 *            floor; its rock is a real scan ("Rock Face", Poly Haven, CC0), wet and dark by the water,
 *            mossy and littered where it lies flat
 *   water    a sheet that leaps clear of each step and drops straight. Each point knows how long the water takes to reach it, so
 *            the streaks speed up and stretch as they fall, like real falling water
 *   foot     foam that drifts off downstream, boulders, and a little spray in the air
 */
import * as THREE from "three";
import { rng } from "./physics";

type River = {
  at: (s: number, d: number, y?: number, out?: THREE.Vector3) => THREE.Vector3;
};

const TOP = 4.1;
const WATER_Y = -0.12;
/** The steps, from the foot up: [metres back from the foot, height as a part of TOP]. */
const STEPS: [number, number][] = [
  [-1.5, -0.12],
  [-0.5, -0.1],
  [0, 0.0],
  [0.22, 0.24],
  [0.42, 0.4],
  [0.62, 0.47],
  [1.75, 0.5],
  [1.95, 0.62],
  [2.1, 0.84],
  [2.35, 0.96],
  [3.3, 1.0],
  [9, 1.03],
  [16, 0.5],
  [22, -0.1],
];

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

export function buildFall(
  scene: THREE.Scene,
  river: River,
  opts: {
    s: number;
    rock: { diff: THREE.Texture; nor: THREE.Texture };
    litter: THREE.Texture | null;
    boulders: THREE.Object3D[];
    understory: (r: number, shrub: boolean) => THREE.Object3D;
    lite: boolean;
  },
) {
  const { lite } = opts;
  const rand = rng(4242);
  for (const t of [opts.rock.diff, opts.rock.nor]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }

  /** The bare step profile at k (0 foot .. STEPS.length−1), smooth between its points. */
  const step = (k: number): [number, number] => {
    const i = Math.min(STEPS.length - 2, Math.max(0, Math.floor(k)));
    const t = k - i;
    return [
      STEPS[i][0] + (STEPS[i + 1][0] - STEPS[i][0]) * t,
      STEPS[i][1] + (STEPS[i + 1][1] - STEPS[i][1]) * t,
    ];
  };
  /** A point of the ledge: k up the profile, d across the stream. `skin` lifts the water off the rock. */
  const ledge = (k: number, d: number, skin: number, out = new THREE.Vector3()) => {
    const [bs, hs] = step(k);
    // Full height across the stream, sinking into the forest floor to both sides.
    const off = Math.abs(d + 1.6 * (noise(k * 0.12, 7) - 0.5));
    const side = 1 - smooth(6, 19, off);
    // Away from the water the steps are long buried: soil and litter lie on them in one uneven slope.
    const bare = 1 - smooth(4.6, 7.4, off + (noise(d * 0.8, k * 0.5) - 0.5) * 2.2);
    const up = Math.min(1, Math.max(0, (k - 1.6) / 8.2));
    const h0 =
      hs + (Math.max(hs > 1 || k > 10 ? hs : -0.1, up * up * (3 - 2 * up)) - hs) * (1 - bare);
    const b0 = bs + (k < 10 ? (-1.2 + up * 5.2 - bs) * (1 - bare) : 0);
    const face = smooth(1.4, 2.4, k) * (1 - smooth(9.6, 10.8, k)) * (0.12 + 0.88 * bare);
    // Beds of rock break back unevenly: blocks between joints, each bed set a little in or out.
    const bed = Math.floor((h0 * TOP) / 0.52 + 1.4 * noise(d * 0.42, 3));
    const joint = noise(d * 0.95 + bed * 5.3, bed * 1.7);
    const block =
      (Math.round(joint * 3) / 3) * 0.62 +
      (joint - 0.5) * 0.4 +
      (noise(d * 3.1, k * 3.3) - 0.5) * 0.16;
    const wander = (noise(d * 0.22, 11) - 0.5) * 2.4 + (noise(d * 0.6, 19) - 0.5) * 0.8;
    const back = b0 * (1 + (1 - side) * 1.6) + wander * smooth(0.5, 2.5, k) - block * face * 0.9;
    const y =
      h0 * TOP * side +
      (noise(d * 0.55, 31 + k * 0.4) - 0.5) * 0.8 * smooth(2.2, 6, k) * side +
      (noise(d * 1.9, k * 1.4) - 0.5) * 0.2 * face +
      (noise(d * 0.9 + 3, k * 0.9) - 0.5) * 0.5 * (1 - bare) * side -
      0.3 * (1 - side) * (1 - smooth(0, 0.35, side));
    river.at(opts.s - back + skin, d, 0, out);
    return out.setY(y + skin * 0.55);
  };

  // ── The ledge ─────────────────────────────────────────────────────────────────────────────────
  const K = STEPS.length - 1;
  const rows = lite ? 90 : 170;
  const cols = lite ? 110 : 220;
  const pos: number[] = [];
  const idx: number[] = [];
  const wet: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    // Most rows go to the steps, few to the long top and back.
    const t = i / rows;
    const k = t < 0.86 ? (t / 0.86) * 10.2 : 10.2 + ((t - 0.86) / 0.14) * (K - 10.2);
    for (let j = 0; j <= cols; j++) {
      const w = (j / cols) * 2 - 1;
      const d = Math.sign(w) * Math.pow(Math.abs(w), 1.25) * 21;
      ledge(k, d, 0, v);
      pos.push(v.x, v.y, v.z);
      wet.push(1 - smooth(3.2, 6.8, Math.abs(d)));
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  lg.setAttribute("aWet", new THREE.Float32BufferAttribute(wet, 1));
  lg.setIndex(idx);
  lg.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  rockMat.onBeforeCompile = (sh) => {
    sh.uniforms.tR = { value: opts.rock.diff };
    sh.uniforms.tN = { value: opts.rock.nor };
    sh.uniforms.tL = { value: opts.litter ?? opts.rock.diff };
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aWet; varying float vWet; varying vec3 vGn;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWet = aWet; vGn = normal;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D tR, tN, tL; varying float vWet; varying vec3 vGn; vec3 rN; vec3 rW; float rMoss; float rWet;
float rh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rh(i), rh(i + vec2(1.0, 0.0)), f.x), mix(rh(i + vec2(0.0, 1.0)), rh(i + vec2(1.0, 1.0)), f.x), f.y); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{ rN = normalize(vGn); if (rN.y < 0.0) rN = -rN; vec3 P = vFogWorld;
  rW = pow(abs(rN), vec3(3.0)); rW /= rW.x + rW.y + rW.z;
  vec3 rock = texture2D(tR, P.zy * 0.34).rgb * rW.x + texture2D(tR, P.xz * 0.34).rgb * rW.y + texture2D(tR, P.xy * 0.34).rgb * rW.z;
  float n = rn(P.xz * 0.9 + P.y) * 0.6 + rn(P.xz * 3.7 - P.y * 2.0) * 0.4;
  // Sandstone, greyed by lichen; green where moss holds on; the litter of the forest where it lies flat.
  vec3 col = mix(rock, vec3(dot(rock, vec3(0.333))), 0.45) * vec3(0.95, 0.95, 0.88);
  rMoss = smoothstep(0.35, 0.75, rN.y * 0.7 + n * 0.55) * (1.0 - vWet * 0.55);
  col = mix(col, vec3(0.055, 0.085, 0.022) * (0.6 + 1.1 * n), rMoss * 0.85);
  float flat_ = smoothstep(0.62, 0.92, rN.y + (n - 0.5) * 0.35) * (1.0 - smoothstep(0.35, 0.7, vWet));
  col = mix(col, texture2D(tL, P.xz * 0.45).rgb * vec3(0.42, 0.40, 0.36), flat_);
  rWet = vWet * (1.0 - flat_);
  col *= mix(1.0, 0.42, rWet);
  diffuseColor.rgb = col; }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.92, 0.22, rWet * (1.0 - rMoss * 0.7));",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{ vec3 a = texture2D(tN, vFogWorld.zy * 0.34).xyz * 2.0 - 1.0; vec3 b = texture2D(tN, vFogWorld.xz * 0.34).xyz * 2.0 - 1.0; vec3 c = texture2D(tN, vFogWorld.xy * 0.34).xyz * 2.0 - 1.0;
  vec3 dd = vec3(0.0, a.y, a.x) * rW.x + vec3(b.x, 0.0, b.y) * rW.y + vec3(c.x, c.y, 0.0) * rW.z;
  normal = normalize((viewMatrix * vec4(normalize(rN + dd * 0.9), 0.0)).xyz); }`,
      );
  };
  const rock = new THREE.Mesh(lg, rockMat);
  rock.receiveShadow = true;
  rock.userData.keep = true;
  rock.userData.water = true;
  scene.add(rock);

  // ── The water on it ───────────────────────────────────────────────────────────────────────────
  const uniforms = {
    uTime: { value: 0 },
    uLight: { value: new THREE.Color(1, 1, 1) },
    uFog: { value: new THREE.Color() },
    uFogDensity: { value: 0 },
  };
  const wr = lite ? 70 : 130;
  const wc = lite ? 60 : 110;
  const WIDE = 5.2;
  const wp: number[] = [];
  const wt: number[] = [];
  const wi: number[] = [];
  const prev = new THREE.Vector3();
  const time: number[][] = [];
  const kTop = 11;
  // Falling water does not follow every notch of the rock: it leaps from edge to edge. The sheet is the
  // ledge's own face, smoothed across and down, and held a hand's breadth off it.
  const kAt = (i: number) => kTop - (i / wr) * (kTop - 1.7);
  let face: THREE.Vector3[][] = [];
  for (let j = 0; j <= wc; j++)
    face.push(
      Array.from({ length: wr + 1 }, (_, i) =>
        ledge(kAt(i), ((j / wc) * 2 - 1) * WIDE, 0, new THREE.Vector3()),
      ),
    );
  for (let pass = 0; pass < (lite ? 4 : 9); pass++)
    face = face.map((col, j) =>
      col.map((p, i) => {
        const l = face[Math.max(0, j - 1)][i];
        const r = face[Math.min(wc, j + 1)][i];
        const u = col[Math.max(0, i - 1)];
        const w = col[Math.min(wr, i + 1)];
        return new THREE.Vector3()
          .addScaledVector(p, 0.4)
          .addScaledVector(l, 0.2)
          .addScaledVector(r, 0.2)
          .addScaledVector(u, 0.1)
          .addScaledVector(w, 0.1);
      }),
    );
  const outward = river
    .at(opts.s + 1, 0, 0)
    .sub(river.at(opts.s, 0, 0))
    .normalize();
  // Once over an edge water does not come back in under it: it drops straight, down to the next step.
  // Nor does it move sideways: each thread keeps to its own line downstream.
  const line0 = new THREE.Vector3();
  face = face.map((col, j) => {
    const d = ((j / wc) * 2 - 1) * WIDE;
    river.at(opts.s, d, 0, line0);
    let out = -Infinity;
    return col.map((p) => {
      out = Math.max(out, (p.x - line0.x) * outward.x + (p.z - line0.z) * outward.z);
      return new THREE.Vector3(line0.x + outward.x * out, p.y, line0.z + outward.z * out);
    });
  });
  // Neighbouring threads fall side by side, so the sheet is even across.
  for (let pass = 0; pass < 5; pass++)
    face = face.map((col, j) =>
      col.map((p, i) =>
        new THREE.Vector3()
          .addScaledVector(p, 0.5)
          .addScaledVector(face[Math.max(0, j - 1)][i], 0.25)
          .addScaledVector(face[Math.min(wc, j + 1)][i], 0.25),
      ),
    );
  for (let j = 0; j <= wc; j++) {
    // The water keeps its speed from the brink: v² grows with the drop, and rock takes some back.
    let vel = 0.7;
    let t = 0;
    const col: number[] = [];
    for (let i = 0; i <= wr; i++) {
      const k = kAt(i);
      // It springs clear of the rock below each brink.
      const spring =
        0.05 +
        0.16 * Math.exp(-(((k - 8.2) / 0.9) ** 2)) +
        0.2 * Math.exp(-(((k - 3.6) / 0.9) ** 2));
      v.copy(face[j][i]).addScaledVector(outward, spring + 0.1);
      v.y += spring * 0.4 + 0.05;
      if (i > 0) {
        const len = v.distanceTo(prev);
        const drop = Math.max(0, prev.y - v.y);
        vel =
          Math.sqrt(Math.max(0.35, vel * vel + 2 * 9.81 * drop * 0.6)) *
          (drop / Math.max(1e-4, len) < 0.3 ? 0.9 : 1);
        t += len / vel;
      }
      prev.copy(v);
      col.push(v.x, v.y, v.z, t, vel);
    }
    time.push(col);
  }
  // Neighbours fall in step: a sudden change of timing from one thread to the next would show as a seam.
  for (let pass = 0; pass < 14; pass++) {
    const was = time.map((col) => col.slice());
    time.forEach((col, j) => {
      for (let i = 3; i < col.length; i += i % 5 === 3 ? 1 : 4)
        col[i] =
          was[j][i] * 0.5 + was[Math.max(0, j - 1)][i] * 0.25 + was[Math.min(wc, j + 1)][i] * 0.25;
    });
  }
  for (let j = 0; j <= wc; j++) {
    const d = ((j / wc) * 2 - 1) * WIDE;
    for (let i = 0; i <= wr; i++) {
      const c = time[j];
      wp.push(c[i * 5], c[i * 5 + 1], c[i * 5 + 2]);
      wt.push(d, c[i * 5 + 3], c[i * 5 + 4], i / wr);
      if (i < wr && j < wc) {
        const a = j * (wr + 1) + i;
        wi.push(a, a + wr + 1, a + 1, a + 1, a + wr + 1, a + wr + 2);
      }
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
  wg.setAttribute("aFlow", new THREE.Float32BufferAttribute(wt, 4));
  wg.setIndex(wi);
  wg.computeVertexNormals();
  const NOISE = `
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }`;
  const sheetMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aFlow; varying vec4 vF; varying vec3 vP; varying vec3 vN;
      void main(){ vF = aFlow; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uLight; uniform vec3 uFog; uniform float uFogDensity;
      varying vec4 vF; varying vec3 vP; varying vec3 vN; ${NOISE}
      void main(){
        float d = vF.x; float t = vF.y - uTime; float fast = smoothstep(1.6, 4.5, vF.z);
        // Threads of water: each keeps its place across the ledge and falls straight; long and smooth at
        // the brink, torn finer as they speed up. (No warping of one noise by another: it reads as marble.)
        float x = d + n(vec2(d * 2.6 + 60.0, 1.0)) * 0.34 + (n(vec2(d * 0.8, vF.y * 1.1)) - 0.5) * 0.07;
        float a = n(vec2(x * 6.0, t * 1.1));
        float b = mix(n(vec2(x * 15.0 + 9.0, t * 2.1 + 3.0)), 0.5, smoothstep(0.3, 0.9, fwidth(x) * 15.0));
        // (Seen edge-on or far off, threads finer than a pixel blend into an even grey.)
        float fw = fwidth(x);
        float c = mix(n(vec2(x * 37.0 + 3.0, t * 4.2)), 0.5, smoothstep(0.3, 0.9, fw * 37.0));
        float e = mix(n(vec2(x * 88.0, t * 8.0)), 0.5, smoothstep(0.3, 0.9, fw * 88.0));
        float thread = a * 0.30 + b * 0.28 + c * 0.24 + e * 0.18;
        // Gusts of more and less water slide down the face.
        float pulse = n(vec2(x * 2.3 + 20.0, t * 2.8)) * 0.6 + n(vec2(x * 5.0, t * 6.0)) * 0.4;
        // Where the ledge is high the stream is thin or parts; in its low places it runs full.
        float full = n(vec2(d * 0.72 + 40.0, 2.0)) * 0.7 + n(vec2(d * 2.3 + 7.0, floor(vF.w * 2.0) + 0.5)) * 0.42;
        full *= 1.0 - smoothstep(2.6, 4.2, abs(d) + (n(vec2(vF.w * 6.0, d)) - 0.5) * 1.2);
        float cover = smoothstep(0.62 - full * 0.62, 1.02 - full * 0.62, thread + pulse * 0.16);
        float fine = c * 0.5 + e * 0.5;
        float white = fast * (0.30 + 0.70 * smoothstep(0.30, 0.78, thread + pulse * 0.14 + full * 0.10)) * (0.62 + 0.55 * fine);
        white += 0.35 * smoothstep(0.55, 0.85, b * 0.5 + e * 0.5) * smoothstep(0.9, 2.2, vF.z) * (1.0 - fast);
        vec3 V = normalize(cameraPosition - vP);
        float fres = pow(1.0 - abs(dot(normalize(vN), V)), 4.0);
        // Dark clear water where it slides, white where air gets into it.
        vec3 col = mix(vec3(0.045, 0.04, 0.028), vec3(0.80, 0.84, 0.84), clamp(white, 0.0, 1.0)) * uLight + uLight * fres * 0.10;
        float alpha = cover * mix(0.35, 0.94, clamp(white + fres * 0.4, 0.0, 1.0));
        alpha *= 1.0 - smoothstep(3.6, 4.4, abs(d));
        alpha *= smoothstep(0.0, 0.05, vF.w) * (1.0 - smoothstep(0.97, 1.0, vF.w));
        float dist = length(cameraPosition - vP);
        col = mix(col, uFog, 1.0 - exp(-uFogDensity * uFogDensity * dist * dist));
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const sheet = new THREE.Mesh(wg, sheetMat);
  sheet.frustumCulled = false;
  sheet.renderOrder = 3; // over the stream's own surface (lib/water.ts, 2)
  sheet.userData.water = true;
  scene.add(sheet);

  // ── The foot: foam that thins as the stream carries it away ─────────────────────────────────────
  const fpos: number[] = [];
  const fuv: number[] = [];
  const fi: number[] = [];
  const FL = 9;
  for (let i = 0; i <= 24; i++)
    for (let j = 0; j <= 24; j++) {
      const s = -0.9 + (i / 24) * FL;
      const d = ((j / 24) * 2 - 1) * 4.4;
      river.at(opts.s + s + (noise(d * 0.22, 11) - 0.5) * -2.4, d, WATER_Y + 0.012, v);
      fpos.push(v.x, v.y, v.z);
      fuv.push(s, d);
      if (i < 24 && j < 24) {
        const a = i * 25 + j;
        fi.push(a, a + 1, a + 25, a + 1, a + 26, a + 25);
      }
    }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute("position", new THREE.Float32BufferAttribute(fpos, 3));
  fg.setAttribute("uv", new THREE.Float32BufferAttribute(fuv, 2));
  fg.setIndex(fi);
  const foam = new THREE.Mesh(
    fg,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vS; varying vec3 vP; void main(){ vS = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uLight; uniform vec3 uFog; uniform float uFogDensity; varying vec2 vS; varying vec3 vP; ${NOISE}
        void main(){
          float s = vS.x; float d = vS.y;
          vec2 q = vec2(s - uTime * 0.55, d);
          vec2 w = vec2(n(q * 1.1 + uTime * 0.12), n(q * 1.1 + 17.0 - uTime * 0.1)) * 1.1;
          float f = n(q * 2.3 + w) * 0.5 + n(q * 6.1 + w * 2.0) * 0.3 + n(q * 15.0 + w * 3.0) * 0.2;
          float near = exp(-max(s, 0.0) * 0.55) * (1.0 - smoothstep(2.6, 4.3, abs(d)));
          // Boiling white at the foot, then lace, then a few lines of bubbles.
          float a = smoothstep(0.86 - near * 0.62, 1.02 - near * 0.5, f + near * 0.12) * smoothstep(-0.9, -0.3, s) * (1.0 - smoothstep(6.0, 8.0, s));
          vec3 col = vec3(0.78, 0.81, 0.79) * uLight;
          float dist = length(cameraPosition - vP); col = mix(col, uFog, 1.0 - exp(-uFogDensity * uFogDensity * dist * dist));
          if (a < 0.01) discard; gl_FragColor = vec4(col, a * 0.85); }`,
    }),
  );
  foam.frustumCulled = false;
  foam.renderOrder = 3;
  foam.userData.water = true;
  scene.add(foam);

  // ── Spray: soft puffs that rise off the foot, spread and thin out ──────────────────────────────
  const N = lite ? 26 : 60;
  const sp = new Float32Array(N * 3);
  const sa = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const d = (rand() * 2 - 1) * 3.2;
    const upper = rand() < 0.25;
    ledge(upper ? 6.2 : 1.6, d, 0.3, v);
    sp.set([v.x, v.y + 0.1, v.z], i * 3);
    sa.set([rand() * 10, 0.7 + rand() * 0.8], i * 2);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  sg.setAttribute("aS", new THREE.BufferAttribute(sa, 2));
  const drift = river
    .at(opts.s + 1, 0, 0)
    .sub(river.at(opts.s, 0, 0))
    .normalize();
  const spray = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uPx: { value: 600 }, uDrift: { value: drift } },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float uTime; uniform float uPx; uniform vec3 uDrift; attribute vec2 aS; varying float vA;
        void main(){ float life = fract(uTime * 0.16 * aS.y + aS.x);
          vec3 p = position + uDrift * life * 1.9 + vec3(sin(aS.x * 9.0) * 0.5 * life, life * 0.9 * aS.y, cos(aS.x * 7.0) * 0.5 * life);
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = min(420.0, uPx * (0.7 + life * 1.7) / max(1.0, -mv.z));
          vA = smoothstep(0.0, 0.15, life) * pow(1.0 - life, 1.6); }`,
      fragmentShader: `uniform vec3 uLight; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 15.0) - 0.03; if (a < 0.0) discard;
          gl_FragColor = vec4(vec3(0.72, 0.77, 0.77) * uLight, a * vA * 0.17); }`,
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 4;
  spray.userData.water = true;
  scene.add(spray);

  // ── Boulders fallen from the ledge, and plants along its top and sides ─────────────────────────
  const wetStone = (o: THREE.Object3D) =>
    o.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mat.color.setRGB(0.36, 0.38, 0.3); // wet, lichened
      mat.roughness = 0.6;
      mesh.material = mat;
    });
  const box = new THREE.Box3();
  if (opts.boulders.length)
    for (const [s, d, size, yaw] of [
      [0.5, -3.7, 1.7, 0.4],
      [1.5, -4.4, 1.0, 2.0],
      [0.7, 3.6, 1.5, 3.9],
      [2.3, 4.3, 0.9, 5.2],
      [0.9, 1.1, 0.75, 1.2],
      [3.4, -3.6, 0.7, 2.9],
      [1.4, -1.6, 0.6, 4.4],
    ]) {
      const o = opts.boulders[Math.floor(rand() * opts.boulders.length)].clone(true);
      wetStone(o);
      box.setFromObject(o);
      const holder = new THREE.Group();
      const c = box.getCenter(new THREE.Vector3());
      o.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
      holder.add(o);
      const k = size / Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      holder.scale.setScalar(k);
      holder.rotation.y = yaw;
      river.at(opts.s + s, d, 0, holder.position);
      holder.position.y = -0.3 - 0.12 * size;
      holder.userData.riverBank = true;
      holder.userData.keep = true;
      scene.add(holder);
    }
  const n = lite ? 16 : 42;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const onTop = i % 3 === 0;
    const d = onTop ? side * (1.5 + rand() * 9) : side * (5.4 + rand() * 9);
    const k = onTop
      ? 9.9 + rand() * 0.9
      : [2.0, 5.7, 6, 9.6, 10][Math.floor(rand() * 5)] + rand() * 0.25;
    if (onTop && Math.abs(d) < 5) continue;
    const o = opts.understory(rand(), rand() < 0.35);
    ledge(k, d, 0, o.position);
    o.position.y -= 0.04;
    o.rotation.y = rand() * 6.28;
    o.scale.setScalar(1.3 + rand() * 1.5);
    o.userData.riverBank = true;
    o.userData.keep = true;
    scene.add(o);
  }

  const light = new THREE.Color();
  const tmp = new THREE.Color();
  return {
    update(
      time: number,
      hemi: THREE.HemisphereLight | undefined,
      sun: THREE.DirectionalLight | undefined,
      px: number,
    ) {
      uniforms.uTime.value = time;
      (spray.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
      (spray.material as THREE.ShaderMaterial).uniforms.uPx.value = px;
      light.setRGB(0, 0, 0);
      if (hemi) light.add(tmp.copy(hemi.color).multiplyScalar(hemi.intensity * 0.32));
      if (sun) light.add(tmp.copy(sun.color).multiplyScalar(sun.intensity * 0.16));
      // Foam and spray scatter light of every colour: at dusk they are pale grey, only a little blue.
      const grey = light.r * 0.3 + light.g * 0.59 + light.b * 0.11;
      uniforms.uLight.value.copy(light.lerp(tmp.setRGB(grey, grey, grey), 0.65));
      const fog = scene.fog as THREE.FogExp2 | null;
      if (fog) {
        uniforms.uFog.value.copy(fog.color);
        uniforms.uFogDensity.value = fog.density;
      }
    },
  };
}
