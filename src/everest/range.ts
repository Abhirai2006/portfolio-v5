/**
 * The mountains (V85): the real ground drawn in square tiles, small near the lens and large far off, each
 * with the same number of points. What lies on the ground comes from satellite pictures too (Copernicus
 * Sentinel-2): where the snow and the ice are, where plants grow, how light the rock is, and its colour.
 * Below the ten metres a satellite sees, scanned rock and snow give the detail.
 */
import * as THREE from "three";
import { HEIGHT_GLSL, NEAR } from "./heights";
import { air, outside } from "./thinair";

export const skinUniforms = {
  tGround: { value: null as THREE.Texture | null },
  tTint: { value: null as THREE.Texture | null },
  tRock: { value: null as THREE.Texture | null },
  tRockN: { value: null as THREE.Texture | null },
  tGravel: { value: null as THREE.Texture | null },
  tGravelN: { value: null as THREE.Texture | null },
  tSnowN: { value: null as THREE.Texture | null },
};

/**
 * What the ground is made of at a point. `g` is (snow, plants, how light the rock is), `up` the ground's
 * own normal; gives the colour, and turns the normal by the detail of what is there.
 */
export const SKIN_GLSL = /* glsl */ `
uniform sampler2D tGround, tTint, tRock, tRockN, tGravel, tGravelN, tSnowN;
vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
vec3 triN(sampler2D t, vec3 p, vec3 w){ vec3 a = texture2D(t, p.zy).xyz * 2.0 - 1.0, b = texture2D(t, p.xz).xyz * 2.0 - 1.0, c = texture2D(t, p.xy).xyz * 2.0 - 1.0; return vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z; }
float gHash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float gNoise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
float waterHere = 0.0;
/** p: metres (small near us), d: how far off, tint: the rock's colour here. rough: how snow glitters. */
vec3 skin(vec3 p, float d, vec3 g, vec3 tint, inout vec3 up, out float snow){
  vec3 w = pow(abs(up), vec3(4.0)); w /= w.x + w.y + w.z;
  // (Water is written as snow and plants at once.)
  float both = min(g.r, g.g); float water = smoothstep(0.42, 0.6, both); g.g *= 1.0 - smoothstep(0.1, 0.3, both); g.r *= 1.0 - smoothstep(0.06, 0.26, both);
  // Four sizes of the same scan: cracks, ledges, buttresses. Each fades out when it would only shimmer.
  float n0 = smoothstep(14.0, 4.0, d), n1 = smoothstep(420.0, 60.0, d), n2 = smoothstep(5200.0, 700.0, d), n3 = smoothstep(32000.0, 6000.0, d);
  vec3 r2 = tri(tRock, p / 46.0, w), r3 = tri(tRock, p.zyx / 310.0 + 0.37, w);
  float l = dot(mix(vec3(0.33), r2, n2 * 0.8 + 0.2), vec3(0.4, 0.4, 0.2)) * dot(r3, vec3(0.4, 0.4, 0.2)) * 9.5;
  vec3 dn = triN(tRockN, p / 46.0, w) * n2 * 0.9 + triN(tRockN, p.zyx / 310.0 + 0.37, w).zyx * (0.55 + 0.45 * n3) * 1.05;
  if (n1 > 0.0) { vec3 r1 = tri(tRock, p / 6.1 + 0.2, w); l *= mix(1.0, dot(r1, vec3(0.4, 0.4, 0.2)) * 3.1, n1); dn += triN(tRockN, p / 6.1 + 0.2, w) * n1; }
  // On gentle ground the rock is broken into stones and gravel.
  float loose = smoothstep(0.80, 0.93, up.y); vec3 rock = tint * (0.45 + 0.95 * g.b) * clamp(l, 0.25, 1.9);
  if (n1 > 0.0) { vec3 gr = tri(tGravel, p / 2.6, w); vec3 gravel = mix(vec3(dot(gr, vec3(0.33))), gr, 0.35) * tint * 3.2 * (0.6 + 0.6 * g.b); rock = mix(rock, gravel, loose * n1); dn = mix(dn, triN(tGravelN, p / 2.6, w) * 1.3, loose * n1);
    if (n0 > 0.0) dn += mix(triN(tRockN, p / 0.9, w), triN(tGravelN, p / 0.62, w), loose) * n0 * 0.7; }
  // Plants: dark scrub and forest low down, brown grass higher.
  // They root on the ledges and between the stones, not on the faces.
  vec2 at = p.xz + p.y * vec2(0.83, 0.61); float patchy = gNoise(at / 31.0) * 0.3 + gNoise(at / 7.0 + 3.0) * 0.4 + gNoise(at / 1.9 + 7.0) * 0.3 * n2 + 0.15 * (1.0 - n2);
  float ledge = normalize(up + dn * 0.55).y - up.y; float leaf = smoothstep(0.2, 0.85, g.g + (patchy - 0.5) * 0.55 + ledge * 0.9 - smoothstep(0.75, 0.5, up.y) * 0.25);
  vec3 plant = mix(vec3(0.165, 0.132, 0.062), vec3(0.036, 0.05, 0.02), smoothstep(0.35, 0.8, g.g)) * (0.55 + 0.7 * patchy) * mix(1.0, clamp(l, 0.4, 1.5), 0.6); vec3 c = mix(rock, plant, leaf); dn *= 1.0 - 0.4 * leaf;
  // Snow lies where the satellite saw it; its edge follows the ledges and leaves the steepest rock bare.
  vec3 upd = normalize(up + dn * 0.55); snow = smoothstep(0.36, 0.62, g.r + (upd.y - up.y) * 0.9 + (gNoise(p.xz / 5.0) - 0.5) * 0.22 * n1 + (gNoise(p.xz / 19.0 + p.y / 23.0) - 0.5) * 0.34 * n2 + (gNoise(p.xz / 74.0 + p.y / 61.0) - 0.5) * 0.3 * n3 - smoothstep(0.45, 0.2, up.y) * 0.35 * step(g.r, 1.5));
  
  vec3 sn = triN(tSnowN, p / 3.1, w) * 0.35 * n1 + triN(tSnowN, p / 41.0, w) * 0.5 * n2 + triN(tSnowN, p.zyx / 260.0, w).zyx * 0.35;
  vec3 white = mix(vec3(0.62, 0.72, 0.80), vec3(0.86, 0.885, 0.91), smoothstep(0.3, 0.75, g.b)); c = mix(c, white, snow);
  up = normalize(up + mix(dn * 0.95, sn, snow));
  // Glacier lakes: the finest rock flour hangs in them and throws back blue-green light.
  if (water > 0.0) { float t = uClock; vec2 q = p.xz; float far = smoothstep(2500.0, 60.0, d); vec2 rip = vec2(gNoise(q / 2.3 + t * 0.35) - gNoise(q / 2.3 + 40.0 - t * 0.31), gNoise(q.yx / 2.9 + t * 0.29) - gNoise(q.yx / 2.9 + 17.0 - t * 0.33)) * 0.055 * far + (gNoise(q / 90.0 + t * 0.02) - 0.5) * 0.02;
    c = mix(c, vec3(0.008, 0.105, 0.118) * (0.85 + 0.3 * gNoise(q / 140.0)), water); up = normalize(mix(up, vec3(rip.x, 1.0, rip.y), water)); snow *= 1.0 - water; waterHere = water; }
  return c;
}`;

/** (Vertex shaders only need the heights.) */
const heightOnly = HEIGHT_GLSL.replace(/vec2 unslope[\s\S]*$/, "");
const CELLS = { high: 64, lite: 40 };

export class Range {
  readonly mesh: THREE.InstancedMesh;
  private tiles: { e: number; n: number; size: number; y0: number; y1: number }[] = [];
  private data: THREE.InstancedBufferAttribute;
  private seen = new THREE.Frustum();
  private box = new THREE.Box3();
  private view = new THREE.Matrix4();
  private last = new THREE.Matrix4();
  readonly uniforms = {
    ...skinUniforms,
    /** Round the place we stand the ground is drawn by hand (place.ts): how far that reaches. */
    uDuck: { value: 60 },
  };

  constructor(
    scene: THREE.Scene,
    private height: (e: number, n: number) => number,
    lite: boolean,
  ) {
    const c = lite ? CELLS.lite : CELLS.high;
    // A square of points from 0 to 1, with a skirt hanging from its edge to close the seams.
    const pos: number[] = [];
    const idx: number[] = [];
    const m = c + 3;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < m; i++) {
        const x = Math.min(c, Math.max(0, i - 1)) / c;
        const z = Math.min(c, Math.max(0, j - 1)) / c;
        const skirt = i === 0 || j === 0 || i === m - 1 || j === m - 1 ? 1 : 0;
        pos.push(x, skirt, z);
        if (i < m - 1 && j < m - 1) {
          const p = j * m + i;
          idx.push(p, p + m, p + 1, p + 1, p + m, p + m + 1);
        }
      }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(
        pos.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setIndex(idx);
    const cap = 420;
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.data.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aTile", this.data);
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms, air);
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nattribute vec3 aTile; varying vec3 vRel; uniform vec3 uHere; uniform float uDuck;\n${heightOnly}`,
        )
        .replace(
          "#include <begin_vertex>",
          `vec2 at = aTile.xy + vec2(position.x, -position.z) * aTile.z; float h = landHeight(at);
  vec3 transformed = vec3(at.x - uHere.x, h - uHere.y, uHere.z - at.y); float away = length(transformed.xz);
  transformed.y -= position.y * aTile.z * 0.05 + smoothstep(uDuck, uDuck * 0.55, away) * (3.0 + uDuck * 0.12); vRel = transformed;`,
        )
        .replace(
          "#include <project_vertex>",
          "vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;",
        )
        .replace(
          "#include <worldpos_vertex>",
          "vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nfloat snowHere; vec3 upHere; uniform vec3 uPool;\n${SKIN_GLSL}`,
        )
        .replace(
          "#include <color_fragment>",
          `{ vec2 at = ground(vRel); vec2 s = landSlope(at); upHere = normalize(vec3(s.x, 1.0, s.y)); float d = length(vRel - cameraPosition);
  vec2 q = nearQ(at) / vec2(${NEAR.w.toFixed(1)}, ${NEAR.h.toFixed(1)}); float k = isNear(at); float alt = vRel.y + uHere.y;
  vec3 g = texture2D(tGround, q).rgb; vec3 tint = texture2D(tTint, q).rgb;
  // Beyond the pictures: snow from about 5,600 m up, on whatever is not too steep.
  float cold = smoothstep(5300.0, 6100.0, alt + (gNoise(at / 700.0) - 0.5) * 700.0) * smoothstep(0.38, 0.7, upHere.y);
  // The wind strips the ribs and fills the gullies.
  g.r -= clamp(relief(at) / 30.0, -0.6, 0.9) * 0.34 * k;
  // (The picture is from autumn: a little more lies there in the middle of May.)
  g.r += smoothstep(5600.0, 7000.0, alt) * 0.05 * k;
  g = mix(vec3(cold, smoothstep(4300.0, 3600.0, alt), 0.35), g, k); tint = mix(vec3(0.20, 0.175, 0.15), tint * 0.62, k);
  diffuseColor.rgb = skin(vRel, d, g, tint, upHere, snowHere); }`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          "vec3 normal = normalize((viewMatrix * vec4(upHere, 0.0)).xyz); vec3 nonPerturbedNormal = normal;",
        )
        .replace("#include <normal_fragment_maps>", "")
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = mix(1.0, 0.16, waterHere);",
        )
        // What stands behind the lake is seen in it: the far shore low down, then the sky.
        .replace(
          "#include <emissivemap_fragment>",
          `if (waterHere > 0.0) { vec3 v = normalize(vRel - cameraPosition); vec3 r = reflect(v, upHere); float f = 0.02 + 0.98 * pow(1.0 - max(dot(-v, upHere), 0.0), 5.0); vec3 shore = uPool * vec3(0.34, 0.27, 0.2); totalEmissiveRadiance += waterHere * f * mix(shore, uPool, smoothstep(0.14, 0.34, r.y)); }`,
        );
    };
    outside(mat);
    this.mesh = new THREE.InstancedMesh(g, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = false;
    // (Tiles place themselves; the instances' own matrices are not used.)
    const one = new THREE.Matrix4();
    for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  private known = new Map<string, [number, number]>();
  private at = { e: 1e9, n: 1e9, high: 0 };
  /** Choose the tiles for where the lens is: near ones small. In flight, again whenever it has gone far enough. */
  settle(e: number, n: number, high = 0) {
    const far = Math.hypot(e - this.at.e, n - this.at.n);
    if (far < 40 + high * 0.25 && Math.abs(high - this.at.high) < 60 + high * 0.25) return;
    this.at = { e, n, high };
    this.tiles = [];
    const split = (x: number, y: number, size: number) => {
      const cx = x + size / 2;
      const cy = y - size / 2;
      const d = Math.hypot(Math.max(0, Math.hypot(cx - e, cy - n) - size * 0.7), high);
      const inside =
        cx > NEAR.W - 8000 && cx < NEAR.W + 48000 && cy < NEAR.N + 8000 && cy > NEAR.N - 38000;
      const least = inside ? 256 : 10240;
      if (size > least && d < size * (inside ? 2.6 : 1.1)) {
        const h = size / 2;
        split(x, y, h);
        split(x + h, y, h);
        split(x, y - h, h);
        split(x + h, y - h, h);
        return;
      }
      const key = `${x},${y},${size}`;
      let span = this.known.get(key);
      if (!span) {
        span = [1e9, -1e9];
        for (let j = 0; j <= 4; j++)
          for (let i = 0; i <= 4; i++) {
            const h = this.height(x + (size * i) / 4, y - (size * j) / 4);
            span[0] = Math.min(span[0], h);
            span[1] = Math.max(span[1], h);
          }
        this.known.set(key, span);
      }
      const [lo, hi] = span;
      this.tiles.push({ e: x, n: y, size, y0: lo - 500, y1: hi + 600 });
    };
    const S = 65536;
    for (let i = -2; i < 2; i++) for (let j = -1; j < 2; j++) split(i * S, j * S, S);
    this.last.makeScale(0, 0, 0);
  }

  update(camera: THREE.PerspectiveCamera) {
    camera.updateMatrixWorld();
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (this.last.equals(this.view)) return;
    this.last.copy(this.view);
    this.seen.setFromProjectionMatrix(this.view);
    const h = air.uHere.value;
    let k = 0;
    for (const t of this.tiles) {
      this.box.min.set(t.e - h.x, t.y0 - h.y, h.z - t.n);
      this.box.max.set(t.e + t.size - h.x, t.y1 - h.y, h.z - t.n + t.size);
      if (!this.seen.intersectsBox(this.box) || k >= this.data.count) continue;
      this.data.setXYZ(k++, t.e, t.n, t.size);
    }
    this.mesh.count = k;
    this.data.needsUpdate = true;
  }
}
