/** The shop (V95): its front with the signs and windows, the room behind, the shelves, the wall of boxes. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/forest/physics";
import { SHELF, SHOP } from "./layout";
import { night } from "./street";

const std = (color: number, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...more });
const glow = (color: number, k: number) => {
  const m = new THREE.MeshBasicMaterial({ color });
  m.color.multiplyScalar(k);
  return m;
};

/** Boxes sorted by material and joined, so a room of hundreds of pieces is a dozen draws. */
export class Joiner {
  private sets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  box(m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    this.add(m, g.translate(x, y, z));
  }
  add(m: THREE.Material, g: THREE.BufferGeometry) {
    const set = this.sets.get(m) ?? [];
    this.sets.set(m, set);
    set.push(g.index ? g.toNonIndexed() : g);
  }
  build(parent: THREE.Object3D, cast = true) {
    for (const [m, gs] of this.sets) {
      const mesh = new THREE.Mesh(mergeGeometries(gs), m);
      mesh.castShadow = cast && !(m instanceof THREE.MeshBasicMaterial);
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
}

/** A tiled or boarded surface, worked out from the point's own place: no picture to load. */
export function patterned(
  color: number,
  roughness: number,
  kind: "tile" | "brick" | "vinyl" | "wood",
  size: [number, number],
) {
  const m = std(color, roughness);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCell = { value: new THREE.Vector2(...size) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt; varying vec3 vFace;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normalize(mat3(modelMatrix) * normal);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vAt; varying vec3 vFace; uniform vec2 uCell;
float pH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float pN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pH(i), pH(i + vec2(1,0)), f.x), mix(pH(i + vec2(0,1)), pH(i + vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec3 aF = abs(vFace); vec2 pq = aF.y > 0.6 ? vAt.xz : aF.x > 0.6 ? vAt.zy : vAt.xy;
float pRough = 0.0;
{ vec2 c = pq / uCell; ${kind === "brick" ? "c.x += 0.5 * mod(floor(c.y), 2.0);" : ""}
  vec2 f = abs(fract(c) - 0.5); vec2 px = fwidth(c) * 1.2 + ${kind === "vinyl" ? "0.004" : "0.012"};
  float gap = 1.0 - (1.0 - smoothstep(0.5 - px.x, 0.5, f.x)) * (1.0 - smoothstep(0.5 - px.y, 0.5, f.y));
  float each = pH(floor(c) + 2.3);
  ${kind === "vinyl" ? "diffuseColor.rgb *= mix(0.62, 1.12, mod(floor(c.x) + floor(c.y), 2.0));" : ""}
  ${kind === "wood" ? "diffuseColor.rgb *= 0.75 + 0.35 * pN(vec2(pq.x * 3.0 + each * 40.0, pq.y * 90.0));" : ""}
  diffuseColor.rgb *= (0.86 + 0.28 * each) * (1.0 - 0.62 * gap) * (0.9 + 0.2 * pN(pq * 6.0));
  pRough = 0.35 * gap + 0.14 * (pN(pq * 14.0) - 0.5); }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + pRough, 0.05, 1.0);",
      );
  };
  m.customProgramCacheKey = () => "shop-" + kind;
  return m;
}

/** Lettering out of the sheet of signs (white shapes), lit in a colour. */
export function lettering(
  sheet: THREE.Texture,
  rect: [number, number, number, number],
  w: number,
  color: number,
  gain: number,
  flicker = 0,
) {
  const [x, y, rw, rh] = rect;
  const g = new THREE.PlaneGeometry(w, (w * rh) / rw);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + uv.getX(i) * rw) / 2048, 1 - (y + (1 - uv.getY(i)) * rh) / 1024);
  const m = new THREE.ShaderMaterial({
    uniforms: {
      tSheet: { value: sheet },
      uCol: { value: new THREE.Color(color) },
      uGain: { value: gain },
      uFlick: { value: flicker },
      ...night,
    },
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tSheet; uniform vec3 uCol; uniform float uGain, uFlick, uClock; varying vec2 vU;
      void main(){
        float a = texture2D(tSheet, vU).r; float s = floor(uClock * 14.0);
        float bad = uFlick * step(0.86, fract(sin(floor(uClock * 0.23) * 91.7) * 437.5)) * step(0.55, fract(sin(s * 12.9) * 4375.5));
        // The heart of a tube is nearly white; its edge keeps the colour.
        vec3 c = mix(uCol, vec3(1.0), smoothstep(0.75, 1.0, a) * 0.16);
        gl_FragColor = vec4(c * uGain * (1.0 - 0.75 * bad), smoothstep(0.35, 0.65, a));
      }`,
  });
  return new THREE.Mesh(g, m);
}

export const SIGNS = {
  goods: [1536, 512, 512, 256],
  hello: [1024, 768, 1024, 128],
  plush: [1024, 896, 1024, 128],
  sign: [0, 0, 2048, 384],
  sub: [0, 384, 2048, 128],
  noren: [0, 512, 1024, 256],
  open: [1024, 512, 512, 192],
  tall: [0, 768, 1024, 256],
} satisfies Record<string, [number, number, number, number]>;

/** Each box or book shows its own cell of the sheet on its front; its sides take the colour of the edge. */
const coverCell: THREE.Material["onBeforeCompile"] = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 aCell;")
    .replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\n{ vec2 u = normal.z > 0.5 ? uv * 0.985 + 0.0075 : vec2(0.03, 0.5 + 0.4 * (uv.y - 0.5)); vMapUv = aCell + u * vec2(0.1, 1.0 / 6.0); }",
    );
};

export function buildRoom(
  scene: THREE.Scene,
  o: {
    signs: THREE.Texture;
    /** The sheet of the sixty box fronts, ten across. */
    covers: THREE.Texture;
    /** The sheet of the books' covers, ten across, and how many there are. */
    books: THREE.Texture;
    bookCount: number;
    count: number;
    lite: boolean;
  },
) {
  const j = new Joiner();
  const W = SHOP.window;
  const wall = patterned(0x2a2f38, 0.42, "tile", [0.1, 0.1]);
  const upper = patterned(0x5a5550, 0.8, "brick", [0.23, 0.075]);
  const frame = std(0x121316, 0.38, { metalness: 0.7 });
  const floor = patterned(0x8d8a80, 0.28, "vinyl", [0.45, 0.45]);
  const plaster = std(0xcfc6b6, 0.9);
  const navy = std(0x18222f, 0.85);
  const teal = std(0x1d5560, 0.9);
  const plum = std(0x55304f, 0.9);
  const wood = patterned(0x7a4d2c, 0.5, "wood", [1.2, 0.14]);
  const shelfGlass = std(0x9fc4bd, 0.12, { transparent: true, opacity: 0.34 });
  const strip = glow(0xfff0d8, 3.2);
  const tube = glow(0xf4f7ff, 2.6);
  const H = SHOP.half;

  // ── The front ────────────────────────────────────────────────────────────────────────────────────
  for (const s of [-1, 1]) {
    const mid = (s * (W.from + W.to)) / 2;
    const wide = W.to - W.from;
    j.box(wall, wide + 0.02, W.sill, 0.16, mid, W.sill / 2, -0.02);
    j.box(frame, wide + 0.1, 0.05, 0.22, mid, W.sill + 0.02, 0.02);
    j.box(frame, wide + 0.1, 0.05, 0.1, mid, W.top, 0);
    for (const x of [W.from, W.to])
      j.box(frame, 0.05, W.top - W.sill, 0.1, s * x, (W.top + W.sill) / 2, 0);
    // Inside the window: a pale stage, its back wall, a strip of light along the top.
    j.box(plaster, wide, 0.03, W.deep, mid, W.sill + 0.015, -W.deep / 2);
    const cloth = s < 0 ? teal : plum;
    j.box(cloth, wide, W.top - W.sill, 0.03, mid, (W.top + W.sill) / 2, -W.deep);
    j.box(navy, 0.03, W.top - W.sill, W.deep, s * W.to, (W.top + W.sill) / 2, -W.deep / 2);
    j.box(navy, 0.03, W.top - W.sill, W.deep, s * W.from, (W.top + W.sill) / 2, -W.deep / 2);
    j.box(plaster, wide, 0.03, W.deep, mid, W.top + 0.06, -W.deep / 2);
    j.box(strip, wide - 0.2, 0.02, 0.05, mid, W.top + 0.035, -0.12);
    j.box(wall, 0.62, 3.4, 0.2, s * (W.to + 0.36), 1.7, -0.02);
  }
  // The board the name is on, and the light under it.
  j.box(frame, 6.6, 0.98, 0.18, 0, 2.86, 0.02);
  j.box(std(0x0c0d12, 0.5), 6.4, 0.84, 0.02, 0, 2.86, 0.115);
  j.box(frame, 6.9, 0.05, 0.62, 0, 2.36, 0.26);
  // The board over the doors.
  j.box(frame, SHOP.door * 2 + 0.2, 0.2, 0.1, 0, 2.31, -0.06);
  // Over the shop: brick, windows with someone at home, a pipe, a cable box.
  j.box(upper, 15, 4, 0.2, 0, 5.36, -0.02);
  const lit = glow(0xffc98a, 0.75);
  const dark = std(0x0b0f16, 0.15, { metalness: 0.2 });
  for (const [x, on] of [
    [-4.6, 0],
    [-2.2, 1],
    [0.6, 0],
    [2.1, 1],
    [5.4, 0],
  ]) {
    j.box(frame, 1.16, 1.06, 0.06, x, 4.55, 0.1);
    j.box(on ? lit : dark, 1.04, 0.94, 0.02, x, 4.55, 0.135);
    j.box(frame, 0.04, 0.94, 0.03, x, 4.55, 0.15);
    j.box(frame, 1.3, 0.04, 0.2, x, 4.0, 0.18);
  }
  j.box(frame, 0.07, 5.4, 0.07, -3.95, 2.7, 0.14);
  // The neighbours: a shut roller door on one side, tiles on the other.
  const shutter = std(0x54585c, 0.5, { metalness: 0.5 });
  for (let i = 0; i < 26; i++)
    j.box(shutter, 2.7, 0.088, 0.05 + 0.02 * (i % 2), -5.4, 0.05 + i * 0.092, 0);
  j.box(upper, 3.2, 1.1, 0.2, -5.5, 2.95, -0.02);
  j.box(wall, 4.6, 3.5, 0.2, 5.98, 1.75, -0.05);

  // ── The room ─────────────────────────────────────────────────────────────────────────────────────
  const L = -SHOP.back;
  j.box(floor, H * 2, 0.02, L, 0, -0.01, -L / 2);
  j.box(plaster, H * 2, 0.04, L, 0, SHOP.ceiling + 0.02, -L / 2);
  // (The side walls begin behind the show windows, which are wider than the room.)
  const inner = L - W.deep - 0.02;
  for (const s of [-1, 1])
    j.box(navy, 0.06, SHOP.ceiling, inner, s * (H + 0.03), SHOP.ceiling / 2, -L + inner / 2);
  j.box(navy, H * 2, SHOP.ceiling, 0.06, 0, SHOP.ceiling / 2, SHOP.back - 0.03);
  for (let i = 0; i < 10; i++)
    j.box(
      tube,
      0.08,
      0.03,
      1.3,
      i % 2 ? 1.9 : -1.35,
      SHOP.ceiling - 0.02,
      -1.6 - Math.floor(i / 2) * 1.95,
    );
  // Shelves along the left wall: glass on black steel, a strip of light under each.
  const from = SHELF.from;
  const to = SHELF.to;
  const mid = (from + to) / 2;
  const span = from - to;
  const back = SHELF.front - SHELF.deep;
  const cx = (SHELF.front + back) / 2;
  for (const y of SHELF.y) {
    j.box(shelfGlass, SHELF.deep, 0.012, span, cx, y - 0.006, mid);
    j.box(frame, 0.012, 0.022, span, SHELF.front, y - 0.008, mid);
  }
  for (const y of [...SHELF.y.slice(1), 2.12])
    j.box(strip, 0.02, 0.012, span - 0.06, SHELF.front - 0.03, y - 0.026, mid);
  j.box(frame, SHELF.deep + 0.02, 0.05, span, cx, 2.14, mid);
  for (const z of [from, (from + to) / 2, to]) {
    j.box(frame, 0.022, 2.14, 0.022, SHELF.front, 1.07, z);
    j.box(frame, 0.022, 2.14, 0.022, back, 1.07, z);
  }
  j.box(wood, SHELF.deep + 0.02, 0.64, span, cx, 0.33, mid);
  // The back of the shelves, washed by the strip over each one.
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(span, 1.5).rotateY(Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uTop: { value: new THREE.Vector3(SHELF.y[1], SHELF.y[2], 2.12) } },
      vertexShader:
        "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; varying vec3 vW;
        void main(){
          float top = vW.y < uTop.x ? uTop.x : vW.y < uTop.y ? uTop.y : uTop.z;
          float d = max(top - 0.03 - vW.y, 0.0);
          float w = 0.16 + 0.95 * exp(-d * 4.2) + 0.10 * exp(-(0.46 - d) * 14.0);
          vec3 c = mix(vec3(0.030, 0.105, 0.130), vec3(0.120, 0.050, 0.100), smoothstep(-4.4, -5.1, vW.z));
          gl_FragColor = vec4(c * w * vec3(1.45, 1.3, 1.1), 1.0);
        }`,
    }),
  );
  wash.position.set(back + 0.012, 1.4, mid);
  scene.add(wash);
  // The far wall: ledges for the boxes, with light over each row.
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const y = 0.46 + r * 0.315;
    j.box(wood, 3.1, 0.018, 0.12, 0, y - 0.009, SHOP.back + 0.06);
    j.box(strip, 3.0, 0.008, 0.012, 0, y - 0.022, SHOP.back + 0.115);
  }
  j.box(wood, 3.1, 0.018, 0.12, 0, 0.46 + rows * 0.315 - 0.009, SHOP.back + 0.06);
  j.box(strip, 3.0, 0.008, 0.012, 0, 0.46 + rows * 0.315 - 0.022, SHOP.back + 0.115);
  for (const x of [-1.56, 1.56]) j.box(wood, 0.03, 2.1, 0.13, x, 1.05, SHOP.back + 0.065);
  // The right wall: books, floor to ceiling.
  const rackX = H - 0.16;
  for (let r = 0; r < 8; r++) j.box(wood, 0.3, 0.02, 3.4, rackX, 0.2 + r * 0.29, -4.35);
  for (let i = 0; i < 4; i++) j.box(wood, 0.3, 2.3, 0.025, rackX, 1.15, -2.65 - i * 1.133);
  // The till.
  j.box(wood, 0.62, 0.92, 0.95, 2.72, 0.46, -2.0);
  j.box(plaster, 0.7, 0.03, 1.03, 2.72, 0.935, -2.0);
  j.build(scene);

  // ── Books ────────────────────────────────────────────────────────────────────────────────────────
  {
    const r = rng(31);
    const cols = [
      0xc8372d, 0xe9a23b, 0x16233f, 0x0f4c4a, 0xf2e3c6, 0x8a3a6b, 0x3f5f8a, 0xf3c64f, 0xefe9dc,
      0x5b7a34, 0x1b1c22, 0xef8f86,
    ];
    const n = o.lite ? 700 : 1500;
    const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(0xffffff, 0.55), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const col = new THREE.Color();
    const thick = o.lite ? 0.036 : 0.0165;
    let i = 0;
    for (let row = 0; row < 7 && i < n; row++) {
      // (Three rows at the height of the eye show their covers instead.)
      if (row >= 3 && row <= 5) continue;
      let z = -2.7;
      let run = 0;
      let c = cols[0];
      while (z > -6.02 && i < n) {
        if (run-- <= 0) {
          run = 5 + Math.floor(r() * 22); // a series together, in its own colour
          c = cols[Math.floor(r() * cols.length)];
        }
        const h = 0.186 + 0.01 * r();
        if (Math.abs(((z + 2.65) / 1.133) % 1) > 0.02 && r() > 0.012)
          books.setMatrixAt(
            i,
            m.compose(
              new THREE.Vector3(rackX - 0.02 - 0.012 * r(), 0.21 + row * 0.29 + h / 2, z),
              q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), r() < 0.02 ? 0.09 : 0),
              new THREE.Vector3(0.2, h, thick * (0.9 + 0.1 * r())),
            ),
          );
        else books.setMatrixAt(i, m.makeScale(0, 0, 0));
        books.setColorAt(i, col.set(c).multiplyScalar(0.8 + 0.25 * r()));
        i++;
        z -= thick;
      }
    }
    books.count = i;
    books.receiveShadow = true;
    scene.add(books);
  }

  // Face out: manga and manhwa, leaning back on their rows.
  // Seven to a bay, three bays to a row; what is left over is spread out on the lowest of the rows.
  const FACE = 21;
  const front = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.142, 0.208, 0.016),
    std(0xd2d2d2, 0.55),
    o.bookCount,
  );
  {
    const cellOf = new Float32Array(o.bookCount * 2);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.13, -Math.PI / 2, 0, "YXZ"));
    for (let i = 0; i < o.bookCount; i++) {
      cellOf.set([(i % 10) / 10, 1 - (Math.floor(i / 10) + 1) / 6], i * 2);
      const row = Math.floor(i / FACE);
      const bay = Math.ceil(Math.min(FACE, o.bookCount - row * FACE) / 3);
      const k = i % FACE;
      const z = -2.65 - 1.133 * Math.floor(k / bay) - 0.0125 - (1.108 / bay) * ((k % bay) + 0.5);
      front.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(rackX - 0.09, 0.21 + (5 - row) * 0.29 + 0.104, z),
          q,
          new THREE.Vector3(1, 1, 1),
        ),
      );
    }
    front.geometry.setAttribute("aCell", new THREE.InstancedBufferAttribute(cellOf, 2));
    const mat = front.material as THREE.MeshStandardMaterial;
    mat.map = o.books;
    mat.onBeforeCompile = coverCell;
    mat.customProgramCacheKey = () => "shop-boxes";
    front.castShadow = front.receiveShadow = true;
    front.computeBoundingSphere();
    scene.add(front);
    // A strip of light over each of the three rows.
    for (let row = 3; row <= 5; row++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 3.34), strip);
      l.position.set(rackX - 0.145, 0.2 + (row + 1) * 0.29 - 0.016, -4.35);
      scene.add(l);
    }
  }

  // ── The sixty boxes ──────────────────────────────────────────────────────────────────────────────
  const COLS = 12;
  const boxes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.172, 0.258, 0.034),
    std(0xffffff, 0.32),
    o.count,
  );
  const cell = new Float32Array(o.count * 2);
  for (let i = 0; i < o.count; i++)
    cell.set([(i % 10) / 10, 1 - (Math.floor(i / 10) + 1) / 6], i * 2);
  boxes.geometry.setAttribute("aCell", new THREE.InstancedBufferAttribute(cell, 2));
  {
    const mat = boxes.material as THREE.MeshStandardMaterial;
    mat.map = o.covers;
    mat.onBeforeCompile = coverCell;
    mat.customProgramCacheKey = () => "shop-boxes";
  }
  const home = Array.from({ length: o.count }, (_, i) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    return new THREE.Vector3(
      (c - (COLS - 1) / 2) * 0.25,
      0.46 + (rows - 1 - r) * 0.315 + 0.13,
      SHOP.back + 0.09,
    );
  });
  const out = new Float32Array(o.count);
  const mm = new THREE.Matrix4();
  const e = new THREE.Euler();
  const qq = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  boxes.castShadow = boxes.receiveShadow = true;
  scene.add(boxes);
  const layBoxes = (dt: number, hot: number) => {
    for (let i = 0; i < o.count; i++) {
      out[i] += ((i === hot ? 1 : 0) - out[i]) * (1 - Math.exp(-dt * 9));
      pos.copy(home[i]);
      pos.z += 0.17 * out[i];
      pos.y += 0.02 * out[i];
      boxes.setMatrixAt(
        i,
        mm.compose(pos, qq.setFromEuler(e.set(-0.07 * (1 - out[i]), 0, 0)), one),
      );
    }
    boxes.instanceMatrix.needsUpdate = true;
  };
  layBoxes(1, -1);
  boxes.computeBoundingSphere();

  // ── Signs ────────────────────────────────────────────────────────────────────────────────────────
  const put = (m: THREE.Mesh, x: number, y: number, z: number, order = 6) => {
    m.position.set(x, y, z);
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  put(lettering(o.signs, SIGNS.sign, 3.9, 0x1fb4f5, 2.1), -0.02, 2.95, 0.17);
  put(lettering(o.signs, SIGNS.sub, 2.9, 0xff9d3c, 1.9), 0, 2.545, 0.17);
  // The tall sign stands out from the wall over the street.
  const tall = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.35, 0.2), std(0x18090f, 0.5));
  tall.add(box);
  const rim = glow(0xff3d7f, 2.2);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.3, 0.02), rim);
    a.position.set(s * 0.285, 0, 0.11);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.02, 0.02), rim);
    b.position.set(0, s * 1.15, 0.11);
    tall.add(a, b);
  }
  const word = lettering(o.signs, SIGNS.tall, 2.15, 0xff2f74, 2.2, 1);
  word.rotation.z = -Math.PI / 2;
  word.position.z = 0.115;
  word.renderOrder = 6;
  tall.add(word);
  tall.position.set(3.62, 3.05, 0.45);
  tall.rotation.y = -0.12;
  scene.add(tall);

  // ── The doors, and the cloth over them ───────────────────────────────────────────────────────────
  const pane = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...night, uWet: { value: 1 } },
    vertexShader:
      "varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; uniform float uClock, uWet;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN); float side = step(0.0, V.z);
        float f = 0.03 + 0.97 * pow(1.0 - abs(dot(N, V)), 5.0);
        // The other side of the street, far out of focus.
        vec3 R = reflect(-V, N); vec2 q = R.xy / max(abs(R.z), 0.1) * 3.0; vec3 c = vec3(0.010, 0.014, 0.026);
        for (int i = 0; i < 9; i++) { float k = float(i); vec2 at = vec2(h(vec2(k, 1.0)) * 9.0 - 4.5, h(vec2(k, 5.0)) * 2.6 - 0.2); float r = 0.16 + 0.24 * h(vec2(k, 8.0));
          vec3 b = mix(vec3(1.0, 0.62, 0.30), mix(vec3(0.3, 0.7, 1.0), vec3(1.0, 0.3, 0.5), step(0.6, h(vec2(k, 3.0)))), step(0.45, h(vec2(k, 2.0))));
          c += b * smoothstep(r, r * 0.8, length(q - at)) * 0.5; }
        c *= side;
        // Drops on the outside.
        vec2 g = vW.xy * 46.0; vec2 cell = floor(g); vec2 o = fract(g) - 0.5 - (vec2(h(cell), h(cell + 4.0)) - 0.5) * 0.6;
        float s = 0.07 + 0.16 * h(cell + 2.0); float d = length(o); float drop = step(0.93, h(cell + 7.0)) * smoothstep(s, s * 0.6, d) * uWet * side;
        vec3 wet = vec3(0.75, 0.82, 0.95) * (0.04 + 0.26 * smoothstep(0.1, -0.12, o.y) * smoothstep(s, 0.0, length(o - vec2(0.0, -s * 0.4))));
        gl_FragColor = vec4(c * f * 2.4 + wet * drop, f * 0.35 + drop * 0.25);
      }`,
  });
  for (const s of [-1, 1]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(W.to - W.from, W.top - W.sill), pane);
    g.position.set((s * (W.from + W.to)) / 2, (W.top + W.sill) / 2, 0.02);
    g.renderOrder = 9;
    scene.add(g);
  }
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group();
    const w = SHOP.door;
    const edge = new Joiner();
    for (const x of [0.02, w - 0.02]) edge.box(frame, 0.04, 2.2, 0.035, x - w / 2, 1.1, 0);
    for (const y of [0.05, 2.18]) edge.box(frame, w, 0.08, 0.035, 0, y, 0);
    edge.build(d);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.1), pane);
    g.position.set(0, 1.1, 0);
    g.renderOrder = 9;
    d.add(g);
    d.position.set((s * w) / 2, 0, -0.07);
    scene.add(d);
    return { d, s, w };
  });
  const open = lettering(o.signs, SIGNS.open, 0.42, 0xffe2a8, 1.5);
  open.position.set(0.02, 0.42, 0.012);
  open.renderOrder = 10;
  doors[1].d.add(open);

  // Noren: three cloths, one letter each, stirred by the air of the door.
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x1c2f5c,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  clothMat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = night.uClock;
    sh.uniforms.tSheet = { value: o.signs };
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uClock; attribute vec2 aLetter; varying vec2 vLetter;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLetter = aLetter; { float k = clamp(-position.y / 0.42, 0.0, 1.0); transformed.z += k * (0.020 * sin(uClock * 1.7 + position.x * 5.0) + 0.012 * sin(uClock * 2.9 + position.x * 11.0)) + 0.010 * sin(position.x * 38.0) * k; }",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D tSheet; varying vec2 vLetter;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.88, 0.78), smoothstep(0.4, 0.6, texture2D(tSheet, vLetter).r));",
      );
  };
  const cloths: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const w = 0.47;
    const g = new THREE.PlaneGeometry(w, 0.42, 18, 10).translate((i - 1) * (w + 0.012), -0.21, 0);
    const uv = g.getAttribute("uv");
    const a = new Float32Array(uv.count * 2);
    for (let k = 0; k < uv.count; k++)
      a.set(
        [(i * 341 + 40 + uv.getX(k) * 261) / 2048, 1 - (512 + (1 - uv.getY(k)) * 256) / 1024],
        k * 2,
      );
    g.setAttribute("aLetter", new THREE.BufferAttribute(a, 2));
    cloths.push(g);
  }
  const noren = new THREE.Mesh(mergeGeometries(cloths), clothMat);
  noren.position.set(0, 2.3, 0.13);
  scene.add(noren);

  return {
    boxes,
    front,
    home,
    tall,
    /** open: 0..1 */
    update(dt: number, opening: number, hot: number) {
      for (const { d, s, w } of doors) d.position.x = s * (w / 2 + opening * (w - 0.03));
      layBoxes(dt, hot);
    },
  };
}
