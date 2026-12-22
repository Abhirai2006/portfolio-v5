/**
 * The forest's missing storey (V73): the closed canopy of a real lowland rainforest. Crowns 24 to 36 m
 * up touch each other in an uneven sea of green, broken only by the treefall gap the walk starts in, the
 * stream and a few small gaps; tall, straight, mostly unbranched trunks with buttressed feet carry them;
 * the giant kapok stands clear above the rest. From above (01) it is what you look down on; from below
 * (03 to 09) it is why the floor is dim, lit by flecks and shafts of sun (atmosphere.ts draws the light
 * pattern on every surface; the shafts here stand in the same places).
 *
 * All drawn in code. Each crown is a cluster of lobes covered in cards of leaves, with the normals of a
 * whole crown, so it takes the light as one soft mass.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "./physics";
import { fleckAt } from "./atmosphere";
import { thinned } from "./economy";

export type Seg = [THREE.Vector3, THREE.Vector3];

const distToSeg3 = (p: THREE.Vector3, [a, b]: Seg) => {
  const ab = b.clone().sub(a);
  const t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq()), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t));
};
const distToSeg2 = (x: number, z: number, [a, b]: Seg) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = THREE.MathUtils.clamp(
    ((x - a.x) * dx + (z - a.z) * dz) / Math.max(1e-6, dx * dx + dz * dz),
    0,
    1,
  );
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};

/** A spray of leaves, drawn once: twigs with pointed leaves on both sides ("drip tips", as in wet forests). */
function leafSpray(): THREE.Texture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const rand = rng(31);
  const leaf = (x: number, y: number, len: number, a: number) => {
    const w = len * (0.34 + rand() * 0.1);
    const tone = 0.62 + rand() * 0.6;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const grad = g.createLinearGradient(0, -w / 2, 0, w / 2);
    const rgb = (k: number) =>
      `rgb(${Math.round(88 * tone * k)},${Math.round(122 * tone * k)},${Math.round(48 * tone * k)})`;
    grad.addColorStop(0, rgb(1.12));
    grad.addColorStop(0.49, rgb(0.96));
    grad.addColorStop(0.51, rgb(0.78));
    grad.addColorStop(1, rgb(0.9));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, -w * 0.75, len * 0.7, -w * 0.5, len, 0);
    g.bezierCurveTo(len * 0.7, w * 0.5, len * 0.25, w * 0.75, 0, 0);
    g.fill();
    g.strokeStyle = `rgba(170,190,110,0.45)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.94, 0);
    g.stroke();
    g.restore();
  };
  for (let i = 0; i < 11; i++) {
    const a0 = (i / 11) * Math.PI * 2 + rand() * 0.4;
    let x = S / 2 + Math.cos(a0) * 14;
    let y = S / 2 + Math.sin(a0) * 14;
    let a = a0;
    const n = 6 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j++) {
      const nx = x + Math.cos(a) * 25;
      const ny = y + Math.sin(a) * 25;
      if (Math.hypot(nx - S / 2, ny - S / 2) > S * 0.39) break;
      g.strokeStyle = "rgb(70,62,38)";
      g.lineWidth = 2.4 - j * 0.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      x = nx;
      y = ny;
      a += (rand() - 0.5) * 0.35;
      for (const sd of [-1, 1]) leaf(x, y, 40 + rand() * 22, a + sd * (0.75 + rand() * 0.4));
    }
    leaf(x, y, 46, a);
  }
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3] < 8) {
      // The hidden pixels take the leaves' colour, so far-away mips have no dark rims.
      d[i] = 74;
      d[i + 1] = 102;
      d[i + 2] = 42;
    }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), S, S);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * One crown of radius 1: lobes on a low dome, covered with leaf cards round a dark inner mass.
 * `core` is how finely that mass is rounded (0 to 2); the same seed gives the same leaves.
 */
function crownGeometry(
  seed: number,
  cards: number,
  size: number,
  flat: number,
  core = 2,
  repeat = 2,
) {
  const rand = rng(seed);
  const lobes: { c: THREE.Vector3; r: number }[] = [{ c: new THREE.Vector3(0, 0.1, 0), r: 0.6 }];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.6;
    const d = 0.42 + rand() * 0.28;
    lobes.push({
      c: new THREE.Vector3(
        Math.cos(a) * d,
        (0.25 - d * 0.35 + rand() * 0.22) * flat * 1.6,
        Math.sin(a) * d,
      ),
      r: 0.3 + rand() * 0.16,
    });
  }
  // Foliage hangs below the dome too, so a crown seen from the side or from below is a full mass.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand();
    const d = 0.3 + rand() * 0.3;
    lobes.push({
      c: new THREE.Vector3(Math.cos(a) * d, -0.22 - rand() * 0.3, Math.sin(a) * d),
      r: 0.24 + rand() * 0.14,
    });
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const zUp = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const L = lobes[Math.floor(rand() * lobes.length)];
    dir.set(rand() * 2 - 1, rand() * 1.9 - 0.85, rand() * 2 - 1).normalize();
    p.copy(L.c).addScaledVector(dir, L.r * (0.72 + Math.pow(rand(), 1.5) * 0.66));
    // Cards buried in another lobe are wasted: move on.
    if (lobes.some((o) => o !== L && p.distanceTo(o.c) < o.r * 0.7)) {
      if (rand() < 0.85) {
        i--;
        continue;
      }
    }
    const out = p
      .clone()
      .setY(p.y + 0.25)
      .normalize()
      .lerp(dir, 0.55)
      .normalize();
    q.setFromUnitVectors(
      zUp,
      dir
        .clone()
        .add(new THREE.Vector3(rand() - 0.5, rand() * 0.6, rand() - 0.5))
        .normalize(),
    );
    q.multiply(q2.setFromAxisAngle(zUp, rand() * Math.PI * 2));
    const s = size * (0.75 + rand() * 0.5);
    // Deep between the lobes and underneath, little light arrives.
    const depth = THREE.MathUtils.clamp((p.length() - 0.45) / 0.55, 0, 1);
    const ao = (0.42 + 0.58 * depth) * (0.62 + 0.38 * THREE.MathUtils.smoothstep(p.y, -0.5, 0.3));
    const b = pos.length / 3;
    for (const [x, y, uu, vv] of [
      [-0.5, -0.5, 0, 0],
      [0.5, -0.5, 1, 0],
      [0.5, 0.5, 1, 1],
      [-0.5, 0.5, 0, 1],
    ]) {
      v.set(x * s, y * s, 0)
        .applyQuaternion(q)
        .add(p);
      pos.push(v.x, v.y, v.z);
      nor.push(out.x, out.y, out.z);
      uv.push(uu * repeat, vv * repeat);
      col.push(ao, ao, ao);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  leaves.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  leaves.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  leaves.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  leaves.setIndex(idx);
  // Behind the cards each lobe is a solid mass in the shade, drawn with the same leaves.
  const inner = lobes.map((L) => {
    const s = new THREE.IcosahedronGeometry(1, core);
    const pp = s.getAttribute("position");
    const m = pp.count;
    const uvs = new Float32Array(m * 2);
    const cc = new Float32Array(m * 3);
    const nn = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) {
      v.fromBufferAttribute(pp, i).normalize();
      nn.set([v.x, v.y, v.z], i * 3);
      // One turn of the texture per half turn of the lobe; the seam is hidden by the cards.
      uvs.set([-50 + (v.x + v.z * 0.6) * repeat * 0.9, (v.y + v.z * 0.5) * repeat * 0.9], i * 2);
      const lump = 0.64 + 0.15 * Math.sin(v.x * 7 + seed) * Math.sin(v.y * 6 + v.z * 8);
      v.multiplyScalar(L.r * lump).add(L.c);
      pp.setXYZ(i, v.x, v.y, v.z);
      cc.fill(0.24 + 0.2 * THREE.MathUtils.smoothstep(v.y, -0.2, 0.5), i * 3, i * 3 + 3);
    }
    s.setAttribute("normal", new THREE.BufferAttribute(nn, 3));
    s.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    s.setAttribute("color", new THREE.BufferAttribute(cc, 3));
    s.setIndex(Array.from({ length: m }, (_, i) => i));
    return s;
  });
  return mergeGeometries([leaves, ...inner])!;
}

/** A tall trunk of height 1 and radius 1: buttressed foot, long clean bole, a few limbs into the crown. */
function trunkGeometry(seed: number) {
  const rand = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const bend = [rand() * 6.28, 0.9 + rand() * 0.8, rand() * 6.28];
  const fins = 4 + Math.floor(rand() * 2);
  const axis = (t: number) => [
    Math.sin(t * 2.1 + bend[0]) * bend[1] - Math.sin(bend[0]) * bend[1],
    Math.sin(t * 1.7 + bend[2]) * bend[1] - Math.sin(bend[2]) * bend[1],
  ];
  const rows = [0, 0.012, 0.03, 0.055, 0.09, 0.14, 0.25, 0.4, 0.55, 0.7, 0.82, 0.9, 1.0];
  const around = 20;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  rows.forEach((t, j) => {
    const [ax, az] = axis(t);
    // The bole thins out inside the crown, where the limbs have taken its wood.
    const taper = (1 - 0.45 * t) * (1 - 0.9 * THREE.MathUtils.smoothstep(t, 0.78, 1));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const fin = Math.pow(Math.abs(Math.cos((a * fins) / 2 + 0.4)), 5);
      const r = taper * (1 + 2.6 * fin * Math.exp(-t / 0.035) + 0.05 * Math.sin(a * 5 + t * 9));
      pos.push(ax + Math.cos(a) * r, t, az + Math.sin(a) * r);
      uv.push((i / around) * 2, t * 12);
      if (i < around && j < rows.length - 1) {
        const p = j * (around + 1) + i;
        idx.push(p, p + around + 1, p + 1, p + 1, p + around + 1, p + around + 2);
      }
    }
  });
  const bole = new THREE.BufferGeometry();
  bole.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  bole.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  bole.setIndex(idx);
  parts.push(bole);
  for (let i = 0; i < 5; i++) {
    const t0 = 0.76 + rand() * 0.16;
    const a = (i / 5) * Math.PI * 2 + rand();
    const [ax, az] = axis(t0);
    const reach = 7 + rand() * 6;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ax, t0, az),
      new THREE.Vector3(
        ax + Math.cos(a) * reach * 0.45,
        t0 + 0.05,
        az + Math.sin(a) * reach * 0.45,
      ),
      new THREE.Vector3(ax + Math.cos(a) * reach, t0 + 0.16, az + Math.sin(a) * reach),
    );
    // The y axis is stretched about 25 to 1 against the radius, so the limb's ring is drawn in x and z only.
    const L: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    for (let j = 0; j <= 5; j++) {
      const c = curve.getPoint(j / 5);
      const r = 0.42 * (1 - 0.94 * (j / 5));
      for (let k = 0; k <= 6; k++) {
        const b = (k / 6) * Math.PI * 2;
        L.push(
          c.x + Math.cos(b) * r * Math.sin(a) * -1,
          c.y + Math.sin(b) * r * 0.022,
          c.z + Math.cos(b) * r * Math.cos(a),
        );
        U.push(k / 6, j * 0.5);
        if (k < 6 && j < 5) {
          const p = j * 7 + k;
          I.push(p, p + 7, p + 1, p + 1, p + 7, p + 8);
        }
      }
    }
    const limb = new THREE.BufferGeometry();
    limb.setAttribute("position", new THREE.Float32BufferAttribute(L, 3));
    limb.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    limb.setIndex(I);
    parts.push(limb);
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
}

/** The stream's middle line and direction, as river.ts lays it (world x, z), for keeping it open. */
export type Clear = {
  /** Air the camera moves through (3D lines): no leaf within `air` metres. */
  flight: Seg[];
  /** Ground the walk goes over: no trunk close to it. */
  walk: Seg[];
  /** Where the lens looks along the ground from where it stops: no plant between it and its subject. */
  look: Seg[];
  eyes: THREE.Vector3[];
  /** Round spots with no trunk and no crown above (x, z, radius of the trunk ban, crown ban). */
  spots: { x: number; z: number; trunk: number; crown: number }[];
  /** Where a ground point is in the stream's own frame: s along it, d across from its middle. */
  river: (x: number, z: number) => { s: number; d: number };
  /** The hollow fig (chapter 06): its lattice ends in limbs that carry a crown. */
  fig: { x: number; z: number; top: number };
};

export function buildCanopy(
  scene: THREE.Scene,
  opts: {
    lite: boolean;
    bark: { map: THREE.Texture; normal: THREE.Texture };
    clear: Clear;
    giant: THREE.Vector3;
    stand: THREE.Vector3;
    sunDir: THREE.Vector3;
    /** The opening's prepared plants (r in 0..1 picks which). */
    understory: (r: number, shrub: boolean) => THREE.Object3D;
  },
) {
  const { lite, clear, giant, stand, sunDir } = opts;
  const rand = rng(1973);
  const map = leafSpray();
  const leafMat = new THREE.MeshStandardMaterial({
    map,
    vertexColors: true,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.85,
  });
  leafMat.onBeforeCompile = (sh) => {
    // Cards are lit as one crown whichever way they face, and thin leaves glow a little when lit from behind.
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;\nfloat faceDirection = 1.0;",
    );
    // A rough mass of leaves has no glossy rim, and leaves between the eye and the sun let light through.
    sh.fragmentShader = sh.fragmentShader
      // (The solid mass inside a crown carries uv near −50: leaves are drawn on it too, dark
      // between them, and it is cut out along its outline only, so no smooth ball shows.)
      .replace(
        "#include <alphatest_fragment>",
        `if (diffuseColor.a < alphaTest) {
  if (vMapUv.x > -20.0 || abs(dot(normalize(vNormal), normalize(vViewPosition))) < 0.8) discard;
  diffuseColor.rgb *= 0.45;
}
diffuseColor.a = 1.0;`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        "#include <lights_physical_fragment>\nmaterial.specularColor *= 0.25;\nmaterial.specularF90 = 0.12;",
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.8, 1.0, 0.3) * directionalLights[0].color
    * canopyLight(vFogWorld) * 0.09 * pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 2.0);
#endif`,
      );
  };

  // ── Where the trees stand ────────────────────────────────────────────────────────────────────
  const toGiant = giant.clone().sub(stand).setY(0);
  const gapLen = toGiant.length();
  toGiant.normalize();
  /** Metres from the middle of the stream. Downstream of the walk the trees lean right over it. */
  const streamD = (x: number, z: number, lean = 0) => {
    const { s, d } = clear.river(x, z);
    return s < -34 ? 99 : Math.abs(d) + (s > 9 ? lean : 0);
  };
  /** The treefall gap between the start and the giant: open sky, and a clear view to its trunk. */
  const inGap = (x: number, z: number, r: number) => {
    const rx = x - stand.x;
    const rz = z - stand.z;
    const f = rx * toGiant.x + rz * toGiant.z;
    const s = Math.abs(rx * -toGiant.z + rz * toGiant.x);
    if (f < -10 || f > gapLen - 6) return false;
    // Widest in the middle, closing towards the giant.
    const w = f < 58 ? 10 + 9 * Math.sin((Math.min(58, Math.max(0, f + 6)) / 64) * Math.PI) + 2 : 9;
    return s < w + r * 0.55;
  };
  type Tree = { x: number; z: number; h: number; r: number };
  const trees: Tree[] = [];
  const pitch = 9.6;
  const R = lite ? 170 : 235;
  const cx = 0;
  const cz = -78;
  for (let i = -Math.ceil(R / pitch); i <= R / pitch; i++)
    for (let j = -Math.ceil(R / pitch); j <= R / pitch; j++) {
      const x = cx + (i + (j % 2 ? 0.5 : 0) + (rand() - 0.5) * 0.62) * pitch;
      const z = cz + (j * 0.88 + (rand() - 0.5) * 0.62) * pitch;
      const h0 = rand();
      const r0 = rand();
      if (Math.hypot(x - cx, z - cz) > R) continue;
      const r = 5 + r0 * 3.4;
      // Mostly an even roof, some trees well under it, a few standing out of it.
      const h = 25 + 8 * h0 + (h0 > 0.95 ? 7 : 0) - (h0 < 0.16 ? 5 : 0);
      if (inGap(x, z, r)) continue;
      if (Math.hypot(x - giant.x, z - giant.z) < 10.5) continue;
      if (streamD(x, z, r * 0.35 - 0.7) < 4.5 + r * 0.35) continue;
      if (
        clear.spots.some((s) => Math.hypot(x - s.x, z - s.z) < Math.max(s.trunk, s.crown + r * 0.6))
      )
        continue;
      if (clear.walk.some((s) => distToSeg2(x, z, s) < 2.4)) continue;
      if (clear.look.some((s) => distToSeg2(x, z, s) < 1.4)) continue;
      const c = new THREE.Vector3(x, h, z);
      if (clear.flight.some((s) => distToSeg3(c, s) < r * 1.12 + 1.6 || distToSeg2(x, z, s) < 2.2))
        continue;
      trees.push({ x, z, h, r });
    }

  // The storey below: smaller trees filling the space under the roof, so a forest edge is a wall of
  // leaves and not a row of poles. Further off the roof itself hides it.
  const under: Tree[] = [];
  const boughs: Tree[] = [];
  for (const t of trees) {
    if (Math.hypot(t.x - cx, t.z - cz) > (lite ? 75 : 112)) continue;
    for (let k = 0; k < (lite ? 1 : 2); k++) {
      const a = rand() * Math.PI * 2;
      const x = t.x + Math.cos(a) * 4.6;
      const z = t.z + Math.sin(a) * 4.6;
      const r = 2.6 + rand() * 2.2;
      const h = k === 0 ? 12 + rand() * 9 : 6.5 + rand() * 6;
      if (inGap(x, z, r) || Math.hypot(x - giant.x, z - giant.z) < 9 + r) continue;
      if (streamD(x, z, r * 0.5 - 1.2) < 4 + r * 0.5) continue;
      if (clear.spots.some((s) => Math.hypot(x - s.x, z - s.z) < s.crown + r)) continue;
      const c = new THREE.Vector3(x, h, z);
      if (clear.flight.some((s) => distToSeg3(c, s) < r * 1.2 + 2)) continue;
      // Over the walk they stay well above the lens, and off its first metres from the viper.
      if (clear.walk.some((s) => distToSeg2(x, z, s) < r + 1.2) && h < 11) continue;
      under.push({ x, z, h, r });
      // A side bough or two, lower: no small tree is one round ball on a pole.
      for (let b = 0; b < (lite ? 1 : 2); b++) {
        const a2 = rand() * Math.PI * 2;
        const r2 = r * (0.5 + rand() * 0.3);
        const d2 = r * (0.5 + rand() * 0.45);
        boughs.push({
          x: x + Math.cos(a2) * d2,
          z: z + Math.sin(a2) * d2,
          h: h - r * (0.35 + rand() * 0.8),
          r: r2,
        });
      }
    }
  }

  // ── Crowns: full ones near the camera's flight, simpler ones beyond ──────────────────────────
  const eyeLine = clear.flight;
  const nearTo = (t: Tree) => Math.min(...eyeLine.map((s) => distToSeg2(t.x, t.z, s)));
  const [near, nearOff] = [2, 0].map((core) =>
    [0, 1, 2].map((k) => crownGeometry(500 + k, lite ? 320 : 760, 0.3, 0.55 + k * 0.12, core)),
  );
  const far = [0, 1].map((k) => crownGeometry(600 + k, lite ? 60 : 105, 0.52, 0.6 + k * 0.1, 1));
  const farOff = [0, 1].map((k) => crownGeometry(600 + k, lite ? 60 : 105, 0.52, 0.6 + k * 0.1, 0));
  const list: { geo: THREE.BufferGeometry; of: Tree[] }[] = [
    ...near.map((geo) => ({ geo, of: [] as Tree[] })),
    ...far.map((geo) => ({ geo, of: [] as Tree[] })),
  ];
  const ring: Tree[] = [];
  for (const t of trees) {
    const close = nearTo(t) < (lite ? 26 : 40);
    if (!close && Math.hypot(t.x - cx, t.z - cz) > 118) ring.push(t);
    else list[close ? Math.floor(rand() * 3) : 3 + Math.floor(rand() * 2)].of.push(t);
  }
  // The fig's own crown: masses of leaves round the ends of its limbs, open in the middle.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const d = 4.1 + rand() * 0.7;
    const { x, z, top } = clear.fig;
    list[i % 3].of.push({
      x: x + Math.cos(a) * d,
      z: z + Math.sin(a) * d,
      h: top + 5.6 + rand() * 1.6,
      r: 3 + rand() * 0.6,
    });
  }
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  const tip = new THREE.Euler();
  const crownSet = (
    geo: THREE.BufferGeometry,
    of: Tree[],
    flowers: boolean,
    farGeo?: THREE.BufferGeometry,
  ) => {
    if (!of.length) return null;
    const inst = new THREE.InstancedMesh(geo, leafMat, of.length);
    of.forEach((t, i) => {
      // Turned, tipped a little and drawn out to one side: light comes unevenly, so no crown is round.
      q.setFromEuler(tip.set((rand() - 0.5) * 0.36, rand() * 6.283, (rand() - 0.5) * 0.36));
      const e = 0.86 + rand() * 0.3;
      inst.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(t.x, t.h, t.z),
          q,
          new THREE.Vector3(t.r * e, t.r * (0.66 + rand() * 0.4), t.r / e),
        ),
      );
      // Hundreds of species share a canopy: every crown its own green, now and then one in new red leaf,
      // very rarely one in yellow flower.
      const k = rand();
      if (flowers && k > 0.988) tint.setRGB(2.6, 1.75, 0.35);
      else if (flowers && k > 0.955) tint.setRGB(1.55, 0.88, 0.62);
      else tint.setRGB(0.66 + rand() * 0.55, 0.78 + rand() * 0.42, 0.6 + rand() * 0.5);
      inst.setColorAt(i, tint);
    });
    inst.receiveShadow = false;
    inst.computeBoundingSphere();
    inst.userData.keep = true;
    // Split into patches once the walk is cleared (economy.ts).
    if (farGeo) Object.assign(inst.userData, { patch: 26, farGeo });
    scene.add(inst);
    return inst;
  };
  list.forEach((l, i) => crownSet(l.geo, l.of, true, i < 3 ? nearOff[i] : farOff[i - 3]));
  // The far roof is only ever seen from above it: under the trees the nearer ones hide it.
  const horizon = crownSet(crownGeometry(660, lite ? 36 : 62, 0.66, 0.6, 0), ring, true);
  if (horizon) horizon.userData.ownVisibility = true;
  /** The same crown twice: as it is seen from near, and with a plainer inner mass for far off. */
  const pair = (seed: number, cards: number, size: number, flat: number, repeat = 2) =>
    [1, 0].map((core) => crownGeometry(seed, cards, size, flat, core, repeat));
  const [underNear, underFar] = pair(650, lite ? 90 : 170, 0.44, 0.9);
  crownSet(underNear, under, false, underFar);
  const [boughNear, boughFar] = pair(651, lite ? 60 : 110, 0.5, 0.9);
  crownSet(boughNear, boughs, false, boughFar);

  // ── Undergrowth: shrubs and saplings, thick beyond the walk, so no bare floor shows between trunks ──
  const shrubs: Tree[] = [];
  const S = lite ? 420 : 1350;
  for (let i = 0, tries = 0; i < S && tries < S * 12; tries++) {
    const a = rand() * Math.PI * 2;
    const d = Math.pow(rand(), 0.8) * 100;
    const x = cx + Math.cos(a) * d;
    const z = cz + 6 + Math.sin(a) * d;
    const r = 0.8 + rand() * 1.7;
    if (streamD(x, z, r * 0.8) < 5.2 + r) continue;
    if (Math.hypot(x - giant.x, z - giant.z) < 9.5) continue;
    if (Math.hypot(x - stand.x, z - stand.z) < 11) continue;
    if (clear.walk.some((s) => distToSeg2(x, z, s) < 3 + r * 1.3)) continue;
    if (clear.look.some((s) => distToSeg2(x, z, s) < 0.6 + r)) continue;
    if (clear.spots.some((s) => Math.hypot(x - s.x, z - s.z) < s.trunk + 1.6 + r)) continue;
    // In the gap they stay low, so the giant is seen from root to crown.
    const low = inGap(x, z, 0);
    shrubs.push({ x, z, h: low ? r * 0.45 : 0.4 + r * (0.4 + rand() * 1.1), r });
    i++;
  }
  const [shrubNear, shrubFar] = pair(700, lite ? 90 : 170, 0.36, 1.0, 1);
  crownSet(shrubNear, shrubs, false, shrubFar);

  // ── Close to the walk, real scanned plants (the opening's own), instanced: palms, ferns, aroids ──────
  {
    const kinds = lite ? 5 : 9;
    const per = lite ? 12 : 26;
    for (let k = 0; k < kinds; k++) {
      const proto = opts.understory((k + 0.5) / kinds, k % 3 === 2);
      proto.updateMatrixWorld(true);
      // How far a plant of this kind leans out from its foot: it must not reach into the lens.
      const size = new THREE.Box3().setFromObject(proto).getSize(new THREE.Vector3());
      const reach = Math.max(size.x, size.z) * 0.5;
      const at: THREE.Matrix4[] = [];
      for (let tries = 0; at.length < per && tries < per * 30; tries++) {
        const seg = clear.walk[Math.floor(rand() * clear.walk.length)];
        const t = rand();
        const x = seg[0].x + (seg[1].x - seg[0].x) * t + (rand() * 2 - 1) * 8.5;
        const z = seg[0].z + (seg[1].z - seg[0].z) * t + (rand() * 2 - 1) * 8.5;
        const scale = 1 + rand() * 1.1;
        if (clear.walk.some((s) => distToSeg2(x, z, s) < 0.8 + reach * scale)) continue;
        if (clear.look.some((s) => distToSeg2(x, z, s) < 0.5 + reach * scale)) continue;
        if (clear.eyes.some((e) => Math.hypot(x - e.x, z - e.z) < 1.5 + reach * scale)) continue;
        if (streamD(x, z) < 5 || Math.hypot(x - giant.x, z - giant.z) < 7) continue;
        if (clear.spots.some((s) => Math.hypot(x - s.x, z - s.z) < s.trunk * 0.6 + 0.5)) continue;
        q.setFromAxisAngle(up, rand() * 6.283);
        at.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, 0, z),
            q,
            new THREE.Vector3().setScalar(scale),
          ),
        );
      }
      proto.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const inst = new THREE.InstancedMesh(thinned(mesh.geometry, 0.2), mesh.material, at.length);
        at.forEach((w, i) => inst.setMatrixAt(i, m.multiplyMatrices(w, mesh.matrixWorld)));
        inst.computeBoundingSphere();
        inst.userData.keep = true;
        inst.userData.patch = 34;
        scene.add(inst);
      });
    }
  }

  // ── Trunks: only where they can be seen from below or in the gaps ────────────────────────────
  const barkMap = opts.bark.map;
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkMap,
    normalMap: opts.bark.normal,
    roughness: 0.95,
    envMapIntensity: 0.7,
  });
  const boles = [...trees, ...under].filter(
    (t) => Math.hypot(t.x - 8, t.z + 78) < (lite ? 62 : 92),
  );
  const kinds = [trunkGeometry(41), trunkGeometry(42), trunkGeometry(43)];
  kinds.forEach((geo, k) => {
    const of = boles.filter((_, i) => i % 3 === k);
    if (!of.length) return;
    const inst = new THREE.InstancedMesh(geo, barkMat, of.length);
    of.forEach((t, i) => {
      q.setFromAxisAngle(up, rand() * 6.283);
      const rad = t.h > 22 ? 0.2 + rand() * 0.24 + (t.h - 24) * 0.008 : 0.05 + t.h * 0.004;
      inst.setMatrixAt(
        i,
        m.compose(new THREE.Vector3(t.x, -0.15, t.z), q, new THREE.Vector3(rad, t.h, rad)),
      );
      const g = 0.75 + rand() * 0.7;
      tint.setRGB(g, g * (0.96 + rand() * 0.06), g * (0.86 + rand() * 0.12));
      inst.setColorAt(i, tint);
    });
    inst.computeBoundingSphere();
    inst.userData.keep = true;
    inst.userData.patch = 26;
    scene.add(inst);
  });

  // ── Shafts of sun: where the light pattern on the floor has a wide fleck, a beam stands above it ─────
  const shaftU = { uStrength: { value: 0 } };
  const L = 26;
  const geo = new THREE.PlaneGeometry(1, L, 1, 1);
  geo.translate(0, L / 2, 0);
  const cross = mergeGeometries([
    geo,
    geo.clone().rotateY(Math.PI / 3),
    geo.clone().rotateY((2 * Math.PI) / 3),
  ])!;
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: shaftU,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying float vD; varying float vK; void main(){ vUv = uv; vK = instanceMatrix[3].x * 7.0;
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uStrength; varying vec2 vUv; varying float vD; varying float vK;
      void main(){ float x = (vUv.x - 0.5) * 2.0; float a = exp(-x * x * 5.0) - 0.0067;
        // Leaves high up break each beam into a bundle of finer rays.
        a *= 0.62 + 0.38 * sin(x * 9.0 + vK) * sin(x * 17.0 + vK * 2.7);
        a *= smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.3, 1.0, vUv.y));
        a *= smoothstep(3.0, 13.0, vD) * exp(-vD * 0.014);
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.74) * a * uStrength, 1.0); }`,
  });
  const found: { x: number; z: number; w: number }[] = [];
  for (let i = 0; i < 9000 && found.length < (lite ? 16 : 34); i++) {
    const x = 12 + (rand() * 2 - 1) * 42;
    const z = -96 + (rand() * 2 - 1) * 34;
    if (fleckAt(x, z) < 0.9 || fleckAt(x + 0.35, z) < 0.7 || fleckAt(x, z + 0.35) < 0.7) continue;
    if (found.some((f) => Math.hypot(f.x - x, f.z - z) < 3.2)) continue;
    if (clear.walk.some((s) => distToSeg2(x, z, s) < 1.2)) continue;
    if (Math.hypot(x - giant.x, z - giant.z) < 7) continue;
    found.push({ x, z, w: 1.8 + rand() * 2.4 });
  }
  const shafts = new THREE.InstancedMesh(cross, shaftMat, Math.max(1, found.length));
  q.setFromUnitVectors(up, sunDir);
  found.forEach((f, i) =>
    shafts.setMatrixAt(
      i,
      m.compose(new THREE.Vector3(f.x, 0, f.z), q, new THREE.Vector3(f.w, 1, f.w)),
    ),
  );
  shafts.frustumCulled = false;
  shafts.renderOrder = 4;
  shafts.userData.keep = true;
  shafts.userData.ownVisibility = true;
  scene.add(shafts);

  return {
    setHeight(y: number) {
      if (horizon) horizon.visible = y > 5;
    },
    /** How strong the shafts of sun are (0 at night and above the trees). */
    setShafts(v: number) {
      shaftU.uStrength.value = v;
      shafts.visible = v > 0.001;
    },
    trees: trees.length,
  };
}
