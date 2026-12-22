/** Things several places share (V85): stones, firs, prayer flags, tents, small flames. */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng } from "@/forest/physics";
import { parts } from "@/reef/garden";
import { thinned } from "@/forest/economy";
import type { Plot } from "./plot";
import { air } from "./thinair";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const piles = new WeakMap<GLTF, { src: ReturnType<typeof parts>; wide: number; tall: number }>();
/** The stones of a scan, moved to stand on the origin (once, however many places use them). */
function stonesOf(file: GLTF) {
  const had = piles.get(file);
  if (had) return had;
  const src = parts(file);
  const box = new THREE.Box3();
  for (const p of src) {
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox!);
  }
  const c = box.getCenter(new THREE.Vector3());
  for (const p of src) p.geo.translate(-c.x, -box.min.y, -c.z);
  const out = {
    src,
    wide: Math.max(box.max.x - box.min.x, box.max.z - box.min.z),
    tall: box.max.y - box.min.y,
  };
  piles.set(file, out);
  return out;
}

/** Many copies of a scanned stone, half sunk, each turned its own way. */
export function strewStones(
  plot: Plot,
  file: GLTF,
  o: {
    n: number;
    r: [number, number];
    size: [number, number];
    seed: number;
    keep?: (x: number, z: number) => boolean;
    tint?: THREE.Color;
    /** Snow lying on top of them, 0..1. */
    snow?: number;
    sink?: number;
  },
) {
  const r = rng(o.seed);
  // Three piles: stones that fill a good part of the frame keep the whole scan, the rest far less of it.
  const list: THREE.Matrix4[][] = [[], [], []];
  const { src, wide, tall } = stonesOf(file);
  for (let i = 0, t = 0; i < o.n && t < o.n * 12; t++) {
    const a = r() * 6.283;
    const d = o.r[0] + (o.r[1] - o.r[0]) * Math.pow(r(), 0.8);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (o.keep && !o.keep(x, z)) continue;
    const s = (o.size[0] + (o.size[1] - o.size[0]) * Math.pow(r(), 2.6)) / wide;
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler((r() - 0.5) * 0.6, r() * 6.283, (r() - 0.5) * 0.6),
    );
    const seen = (s * wide) / Math.max(1.5, d - 5);
    list[seen > 0.3 ? 0 : seen > 0.09 ? 1 : 2].push(
      new THREE.Matrix4().compose(
        V(x, plot.at(x, z) - (o.sink ?? 0.22) * tall * s, z),
        q,
        V(s, s * (0.75 + r() * 0.5), s),
      ),
    );
    i++;
  }
  for (const p of src) {
    const mat = p.mat.clone();
    mat.metalness = 0;
    mat.roughness = 0.95;
    const tint = o.tint ?? new THREE.Color(0.8, 0.82, 0.86);
    const snow = o.snow ?? 0;
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vTop;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvTop = normalize(mat3(instanceMatrix) * normal);",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vTop;")
        .replace(
          "#include <color_fragment>",
          `{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)); diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 0.45) * vec3(${tint
            .toArray()
            .map((v) => v.toFixed(3))
            .join(",")});
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.885, 0.91), smoothstep(0.62, 0.8, normalize(vTop).y + l * 0.5 - 0.1) * ${snow.toFixed(2)}); }`,
        );
    };
    mat.customProgramCacheKey = () => `stone|${tint.getHexString()}|${snow}`;
    const full = p.geo.index!.count / 3;
    list.forEach((of, k) => {
      if (!of.length) return;
      // (What matters is how many triangles are left, not what share of the scan that is.)
      const ratio = Math.min(1, [Math.min(1, 9000 / full), 1300 / full, 260 / full][k]);
      const mesh = new THREE.InstancedMesh(
        ratio < 0.95 ? thinned(p.geo, ratio, [0.02, 0.05, 0.12][k]) : p.geo,
        mat,
        of.length,
      );
      of.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      plot.group.add(mesh);
    });
  }
}

/** Firs: pictures of three real saplings from two sides (Poly Haven), crossed, leaning with the wind. */
export function plantFirs(
  plot: Plot,
  picture: THREE.Texture,
  spots: { x: number; z: number; tall: number }[],
  seed: number,
) {
  const r = rng(seed);
  const uv: number[] = [];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let v = 0; v < 2; v++) {
    const b = pos.length / 3;
    const a = (v * Math.PI) / 2;
    for (const [x, y] of [
      [-0.5, 0],
      [0.5, 0],
      [-0.5, 1],
      [0.5, 1],
    ]) {
      pos.push(Math.cos(a) * x, y, Math.sin(a) * x);
      uv.push((x + 0.5) / 3, (y + 1 - v) / 2);
    }
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // Lit as a round tree is, not as two boards.
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      pos.map((p, i) => (i % 3 === 1 ? 0.55 : p * 1.6)),
      3,
    ),
  );
  const kind = new Float32Array(spots.length * 2);
  const mat = new THREE.MeshStandardMaterial({
    map: picture,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.95,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = air.uClock;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec2 aKind; uniform float uClock;",
      )
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv.x += aKind.x / 3.0;")
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = position; transformed.x += position.y * position.y * 0.02 * (sin(uClock * 0.9 + aKind.y) + 0.5 * sin(uClock * 2.3 + aKind.y * 3.0));",
      );
    // (Both faces of a board look the same way out.)
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;",
    );
  };
  mat.customProgramCacheKey = () => "fir";
  const mesh = new THREE.InstancedMesh(g, mat, spots.length);
  spots.forEach((s, i) => {
    kind.set([Math.floor(r() * 3), r() * 6.283], i * 2);
    mesh.setMatrixAt(
      i,
      new THREE.Matrix4().compose(
        V(s.x, plot.at(s.x, s.z) - 0.1, s.z),
        new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 6.283),
        V(s.tall, s.tall, s.tall),
      ),
    );
  });
  g.setAttribute("aKind", new THREE.InstancedBufferAttribute(kind, 2));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  plot.group.add(mesh);
}

/** The five colours, always in this order: sky, air, fire, water, earth. */
const FLAG = [0x1f4fa8, 0xe9e6dc, 0xb3222a, 0x1f7a44, 0xe0ac22];

/** The block print on a prayer flag: a horse in the middle, lines of text round it, drawn as worn ink. */
function print() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, 256, 256);
  const r = rng(71);
  x.fillStyle = "rgba(20,16,14,0.72)";
  for (let row = 0; row < 15; row++) {
    const y = 20 + row * 15;
    for (let q = 18; q < 236;) {
      const w = 3 + r() * 9;
      const mid = q > 74 && q < 178 && y > 74 && y < 186;
      if (!mid) {
        x.fillRect(q, y, w, 2.2);
        x.fillRect(q + w * 0.3, y + 2, 1.8, 3 + r() * 5);
        if (r() < 0.4) x.fillRect(q + w * 0.7, y + 3, 1.6, 4 + r() * 3);
      }
      q += w + 2.5;
    }
  }
  // The wind horse, with the jewel on its back.
  x.strokeStyle = "rgba(20,16,14,0.78)";
  x.lineWidth = 3.4;
  x.lineCap = "round";
  x.strokeRect(80, 78, 98, 104);
  x.beginPath();
  x.ellipse(126, 134, 26, 12, 0, 0, 7);
  x.moveTo(148, 128);
  x.lineTo(162, 106);
  x.lineTo(170, 114);
  x.moveTo(106, 142);
  x.lineTo(98, 166);
  x.moveTo(116, 145);
  x.lineTo(114, 168);
  x.moveTo(138, 145);
  x.lineTo(146, 166);
  x.moveTo(146, 141);
  x.lineTo(160, 160);
  x.moveTo(101, 132);
  x.quadraticCurveTo(88, 134, 88, 150);
  x.stroke();
  x.beginPath();
  x.arc(125, 112, 7, 0, 7);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
let printed: THREE.Texture | null = null;

/**
 * Lines of prayer flags. Each line hangs between two points; each flag is tied along its top and blows
 * from there. `gust` runs from 0 (still) to 1 (all of them flying): it reaches them one after another.
 */
export function hangFlags(
  parent: THREE.Object3D,
  lines: { from: THREE.Vector3; to: THREE.Vector3; sag: number; n: number; size?: number }[],
  o: { seed: number; worn?: number; wind?: number; from?: THREE.Vector3; reach?: number },
) {
  const r = rng(o.seed);
  const n = lines.reduce((a, l) => a + l.n, 0);
  const g = new THREE.PlaneGeometry(1, 1, 9, 9).translate(0, -0.5, 0);
  const at = new Float32Array(n * 3);
  const along = new Float32Array(n * 3);
  const what = new Float32Array(n * 4);
  const col = new Float32Array(n * 3);
  const ropes: number[] = [];
  const c = new THREE.Color();
  let k = 0;
  let far = 0;
  const start = o.from ?? lines[0].from;
  for (const l of lines) {
    const curve = (t: number) =>
      l.from
        .clone()
        .lerp(l.to, t)
        .add(V(0, -4 * l.sag * t * (1 - t), 0));
    for (let i = 0; i < 40; i++) {
      const a = curve(i / 40);
      const b = curve((i + 1) / 40);
      ropes.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    const long = l.from.distanceTo(l.to);
    const size = l.size ?? 0.3;
    for (let i = 0; i < l.n; i++, k++) {
      const t = (i + 0.5) / l.n;
      const p = curve(t);
      const q = curve(t + 0.01)
        .sub(p)
        .normalize();
      at.set([p.x, p.y, p.z], k * 3);
      along.set([q.x, q.y, q.z], k * 3);
      what.set(
        [Math.min(size, (long / l.n) * 0.92), size * (0.95 + r() * 0.15), r(), p.distanceTo(start)],
        k * 4,
      );
      far = Math.max(far, p.distanceTo(start));
      c.set(FLAG[i % 5]).lerp(new THREE.Color(0.6, 0.57, 0.52), (o.worn ?? 0.25) * (0.5 + r()));
      col.set([c.r, c.g, c.b], k * 3);
    }
  }
  const ig = new THREE.InstancedBufferGeometry();
  ig.index = g.index;
  ig.attributes = { ...g.attributes };
  ig.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 3));
  ig.setAttribute("aAlong", new THREE.InstancedBufferAttribute(along, 3));
  ig.setAttribute("aWhat", new THREE.InstancedBufferAttribute(what, 4));
  ig.setAttribute("aDye", new THREE.InstancedBufferAttribute(col, 3));
  ig.instanceCount = n;
  const u = {
    uClock: air.uClock,
    uGust: { value: 1 },
    uFar: { value: o.reach ?? far },
    uWind: {
      value: V(1, 0.05, 0.25)
        .normalize()
        .multiplyScalar(o.wind ?? 1),
    },
  };
  printed ??= print();
  const mat = new THREE.MeshStandardMaterial({
    map: printed,
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  const PLACE = /* glsl */ `
vec3 hang(vec2 q){ // q.x -0.5..0.5 along the rope, q.y 0 (tied) .. -1
  float down = -q.y; float s = uClock; float reached = smoothstep(0.0, 0.16, uGust * 1.16 - aWhat.w / uFar); float puff = reached * (0.72 + 0.28 * sin(s * 1.1 + aWhat.w * 0.5) * sin(s * 0.37 + aWhat.z * 6.0));
  vec3 w = uWind; float lift = clamp(length(w) * puff, 0.0, 1.0) * (0.75 + 0.3 * aWhat.z); vec3 blow = normalize(vec3(w.x, 0.12 + 0.1 * sin(s * 2.0 + aWhat.z * 9.0), w.z));
  vec3 fall = normalize(mix(vec3(0.0, -1.0, 0.0) + 0.05 * blow * sin(s + aWhat.z * 6.0), blow, lift * 0.93)); vec3 across = normalize(cross(aAlong, fall));
  float wave = sin(down * 7.5 - s * 13.0 + aWhat.z * 30.0 + q.x * 2.2) * 0.11 + sin(down * 13.0 - s * 21.0 + q.x * 7.0 + aWhat.z * 11.0) * 0.045; float quiet = 0.03 * sin(q.x * 9.0 + aWhat.z * 20.0);
  return aAt + aAlong * q.x * aWhat.x * (1.0 - 0.12 * down * lift) + fall * down * aWhat.y + across * aWhat.y * down * (wave * lift + quiet); }`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute vec3 aAt, aAlong, aDye; attribute vec4 aWhat; uniform float uClock, uGust, uFar; uniform vec3 uWind; varying vec3 vDye;\n${PLACE}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        "vec3 fp = hang(position.xy); vec3 fx = hang(position.xy + vec2(0.02, 0.0)) - fp; vec3 fy = hang(position.xy + vec2(0.0, 0.02)) - fp; vec3 objectNormal = normalize(cross(fx, fy)); vDye = aDye;",
      )
      .replace("#include <begin_vertex>", "vec3 transformed = fp;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDye;")
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vDye;")
      // Thin cotton: the sun behind it shines through.
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{ float back = max(0.0, -dot(normal, directionalLights[0].direction)); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * back * 0.2 * mountainSun; }\n#endif",
      );
  };
  mat.customProgramCacheKey = () => "flags";
  const mesh = new THREE.Mesh(ig, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
  });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute vec3 aAt, aAlong; attribute vec4 aWhat; uniform float uClock, uGust, uFar; uniform vec3 uWind;\n${PLACE}`,
      )
      .replace("#include <begin_vertex>", "vec3 transformed = hang(position.xy);");
  };
  mesh.customDepthMaterial = depth;
  parent.add(mesh);
  const rope = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(ropes, 3)),
    new THREE.LineBasicMaterial({ color: 0x4a4038 }),
  );
  parent.add(rope);
  return {
    gust: (v: number) => {
      u.uGust.value = v;
    },
    wind: u.uWind.value,
  };
}

/** Small flames, each flickering its own way: soft sprites that glow. */
export function flames(parent: THREE.Object3D, at: THREE.Vector3[], tall: number) {
  const g = new THREE.InstancedBufferGeometry();
  const p = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  g.index = p.index;
  g.attributes = { ...p.attributes };
  g.setAttribute(
    "aAt",
    new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap((v) => v.toArray())), 3),
  );
  const r = rng(5);
  g.setAttribute(
    "aSeed",
    new THREE.InstancedBufferAttribute(new Float32Array(at.map(() => r())), 1),
  );
  g.instanceCount = at.length;
  const u = { uClock: air.uClock, uWhite: air.uWhite, uTall: { value: tall }, uOn: { value: 1 } };
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aAt; attribute float aSeed; uniform float uClock, uTall, uWhite; varying vec2 vQ; varying float vF; varying float vSee;
        void main(){ vQ = position.xy; float s = uClock * 7.0 + aSeed * 50.0; vF = 0.82 + 0.12 * sin(s) + 0.08 * sin(s * 2.7 + 1.0); vec4 v = modelViewMatrix * vec4(aAt, 1.0); vSee = exp(uWhite * v.z); vec2 q = position.xy * vec2(1.3, 3.0) - vec2(0.0, 0.7); q.x += max(q.y, 0.0) * max(q.y, 0.0) * 0.07 * sin(s * 0.6); v.xy += q * uTall * vec2(1.0, vF); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vQ; varying float vF; varying float vSee; uniform float uOn;
        void main(){ vec2 q = vec2(vQ.x * 2.6, vQ.y * 3.0 - 0.7); float w = 0.30 * sqrt(max(0.0, q.y)) * smoothstep(1.05, 0.1, q.y); float body = w > 0.004 ? (1.0 - smoothstep(w * 0.35, w, abs(q.x))) * step(0.0, q.y) : 0.0; float halo = exp(-length((q - vec2(0.0, 0.35)) * vec2(1.4, 1.0)) * 3.2); halo *= smoothstep(1.3, 0.7, abs(q.x)) * smoothstep(2.3, 1.4, q.y) * smoothstep(-0.7, -0.25, q.y);
          vec3 c = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.5), smoothstep(0.8, 0.15, q.y)) * body * 6.0 * vF + vec3(1.0, 0.45, 0.12) * halo * 0.55 * vF; gl_FragColor = vec4(c * uOn * vSee, 1.0); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  parent.add(m);
  return u.uOn;
}

/** Dry mountain grass and low cushions of leaves: bunches of thin blades that lean in the wind. */
export function growGrass(
  plot: Plot,
  o: {
    n: number;
    r: [number, number];
    tall: [number, number];
    seed: number;
    dye: number[];
    keep?: (x: number, z: number) => boolean;
  },
) {
  const r = rng(o.seed);
  const pos: number[] = [];
  const idx: number[] = [];
  const blades = 11;
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.283;
    const out = 0.05 + r() * 0.16;
    const lean = 0.25 + r() * 0.75;
    const w = 0.018 + r() * 0.014;
    const h = 0.6 + r() * 0.4;
    const k = pos.length / 3;
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const d = out + lean * t * t * 0.55;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const q = w * (1 - t * 0.92);
      pos.push(
        x - Math.sin(a) * q,
        h * t * (1 - 0.18 * lean * t),
        z + Math.cos(a) * q,
        x + Math.sin(a) * q,
        h * t * (1 - 0.18 * lean * t),
        z - Math.cos(a) * q,
      );
      if (i < 3)
        idx.push(
          k + i * 2,
          k + i * 2 + 1,
          k + i * 2 + 2,
          k + i * 2 + 1,
          k + i * 2 + 3,
          k + i * 2 + 2,
        );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // (Blades are lit as the ground is: from above.)
  g.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(idx);
  const list: THREE.Matrix4[] = [];
  const dyes: THREE.Color[] = [];
  for (let i = 0, t = 0; i < o.n && t < o.n * 8; t++) {
    const a = r() * 6.283;
    const d = o.r[0] + (o.r[1] - o.r[0]) * Math.pow(r(), 0.72);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (o.keep && !o.keep(x, z)) continue;
    const s = plot.soil(x, z, d);
    if (s.plants < 0.2 + r() * 0.5 || s.snow > 0.4) continue;
    const h = o.tall[0] + (o.tall[1] - o.tall[0]) * r() * r();
    list.push(
      new THREE.Matrix4().compose(
        V(x, s.y - 0.01, z),
        new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 6.283),
        V(h * (0.9 + r() * 0.8), h, h * (0.9 + r() * 0.8)),
      ),
    );
    dyes.push(
      new THREE.Color(o.dye[Math.floor(r() * o.dye.length)]).multiplyScalar(0.7 + r() * 0.6),
    );
    i++;
  }
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = air.uClock;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uClock; varying float vTall;")
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = position; vTall = position.y; { vec3 at = instanceMatrix[3].xyz; float w = sin(uClock * 1.6 + at.x * 0.5 + at.z * 0.3) + 0.5 * sin(uClock * 4.3 + at.x * 1.7); transformed.xz += position.y * position.y * 0.10 * vec2(w, 0.5 * w); }",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTall;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= 0.35 + 0.85 * vTall;",
      )
      .replace(
        "#include <normal_fragment_begin>",
        "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;",
      );
  };
  mat.customProgramCacheKey = () => "grass";
  const mesh = new THREE.InstancedMesh(g, mat, list.length);
  list.forEach((m, i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, dyes[i]);
  });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  plot.group.add(mesh);
}
