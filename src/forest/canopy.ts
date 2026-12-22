/**
 * The forest's missing storey (V73): the closed canopy of a real lowland rainforest. Crowns 24 to 36 m
 * up touch each other in an uneven sea of green, broken only by the treefall gap the walk starts in, the
 * stream and a few small gaps; tall, straight, mostly unbranched trunks with buttressed feet carry them;
 * the giant kapok stands clear above the rest. From above (01) it is what you look down on; from below
 * (03 to 09) it is why the floor is dim, lit by flecks and shafts of sun (atmosphere.ts draws the light
 * pattern on every surface, and lib/air.ts the same pattern in the air).
 *
 * All drawn in code. Each crown is a cluster of lobes covered in cards of leaves, with the normals of a
 * whole crown, so it takes the light as one soft mass.
 */
import * as THREE from "three";
import { windTime } from "./wind";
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

/**
 * Four leafy branch ends, drawn once (V79): a twig with side twigs, pointed leaves on both sides of
 * them ("drip tips", as in wet forests), no two alike. Each grows from the start of its quarter
 * (v = 0) outwards, so a card can point its twig away from the tree.
 */
function leafSpray(): THREE.Texture {
  const S = 1024;
  const Q = S / 2;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  const rand = rng(31);
  const leaf = (x: number, y: number, len: number, a: number, shade: number) => {
    const w = len * (0.36 + rand() * 0.1);
    const tone = shade * (0.8 + rand() * 0.4);
    // Young leaves at the ends are yellower.
    const warm = rand() < 0.16 ? 1.25 : 1;
    const rgb = (k: number) =>
      `rgb(${Math.round(80 * tone * k * warm)},${Math.round(118 * tone * k)},${Math.round(46 * tone * k)})`;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const grad = g.createLinearGradient(0, -w / 2, 0, w / 2);
    grad.addColorStop(0, rgb(1.14));
    grad.addColorStop(0.48, rgb(0.98));
    grad.addColorStop(0.52, rgb(0.76));
    grad.addColorStop(1, rgb(0.9));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.22, -w * 0.78, len * 0.66, -w * 0.52, len, 0);
    g.bezierCurveTo(len * 0.66, w * 0.52, len * 0.22, w * 0.78, 0, 0);
    g.fill();
    g.strokeStyle = "rgba(168,188,112,0.4)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.92, 0);
    g.stroke();
    g.restore();
  };
  /** One twig: leaves along it, the lower ones darker, with shorter twigs on both sides. */
  const twig = (x: number, y: number, a: number, len: number, order: number, shade: number) => {
    const step = order ? 19 : 23;
    const n = Math.max(2, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const nx = x + Math.cos(a) * step;
      const ny = y + Math.sin(a) * step;
      g.strokeStyle = "rgb(74,64,42)";
      g.lineWidth = Math.max(1.4, (order ? 2.6 : 4.4) * (1 - k / n));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      x = nx;
      y = ny;
      a += (rand() - 0.5) * 0.26;
      const tone = shade * (0.8 + (0.3 * k) / n);
      for (const e of [1, -1]) {
        if (order === 0 && k > 1 && k < n - 2 && (k + (e > 0 ? 0 : 1)) % 3 === 0)
          twig(
            x,
            y,
            a + e * (0.6 + rand() * 0.4),
            (len - k * step) * (0.4 + rand() * 0.25) + 24,
            1,
            tone,
          );
        if ((order ? k > 0 : k > n * 0.6) && rand() < 0.86)
          leaf(x, y, 30 + rand() * 16, a + e * (0.7 + rand() * 0.5), tone);
      }
    }
    leaf(x, y, 42, a, shade * 1.12);
  };
  for (let qy = 0; qy < 2; qy++)
    for (let qx = 0; qx < 2; qx++) {
      g.save();
      g.beginPath();
      g.rect(qx * Q + 4, qy * Q + 4, Q - 8, Q - 8);
      g.clip();
      twig(qx * Q + Q * (0.44 + rand() * 0.12), qy * Q + 6, Math.PI / 2, Q * 0.84, 0, 0.95);
      g.restore();
    }
  const d = g.getImageData(0, 0, S, S).data;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3] < 8) {
      // The hidden pixels take the leaves' colour, so far-away mips have no dark rims.
      d[i] = 68;
      d[i + 1] = 98;
      d[i + 2] = 40;
    }
  // Smaller copies keep as much leaf as the full one (plain averaging would thin far crowns to lace).
  const cut = 0.38 * 255;
  const share = (a: Uint8Array, k: number) => {
    let n = 0;
    for (let i = 3; i < a.length; i += 4) if (a[i] * k >= cut) n++;
    return n / (a.length / 4);
  };
  type Mip = { data: Uint8Array; width: number; height: number };
  const mips: Mip[] = [{ data: new Uint8Array(d.buffer.slice(0)), width: S, height: S }];
  const full = share(mips[0].data, 1);
  let src = mips[0].data;
  for (let w = S / 2; w >= 1; w /= 2) {
    const out = new Uint8Array(w * w * 4);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++)
        for (let ch = 0; ch < 4; ch++) {
          const at = (ox: number, oy: number) => src[((y * 2 + oy) * w * 2 + x * 2 + ox) * 4 + ch];
          out[(y * w + x) * 4 + ch] = (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1) + 2) >> 2;
        }
    let lo = 1;
    let hi = 6;
    for (let k = 0; k < 9; k++) {
      const mid = (lo + hi) / 2;
      if (share(out, mid) < full) lo = mid;
      else hi = mid;
    }
    const kept = out.slice();
    for (let i = 3; i < kept.length; i += 4) kept[i] = Math.min(255, kept[i] * hi);
    mips.push({ data: kept, width: w, height: w });
    src = out;
  }
  const t = new THREE.DataTexture(mips[0].data, S, S);
  t.mipmaps = mips as unknown as THREE.DataTexture["mipmaps"];
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * One crown of radius 1: lobes on a low dome, covered with leaf cards round a dark inner mass.
 * `core` is how finely that mass is rounded (0 to 2); the same seed gives the same leaves. A card holds
 * one branch end, or for trees further off (`many`) all four, so leaves keep a believable size.
 */
function crownGeometry(
  seed: number,
  cards: number,
  size: number,
  flat: number,
  core = 2,
  many = false,
) {
  const repeat = 1.6;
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
  const grow = new THREE.Vector3();
  const side = new THREE.Vector3();
  const turn = new THREE.Matrix4();
  const base = new THREE.Vector2();
  for (let i = 0; i < cards; i++) {
    const L = lobes[Math.floor(rand() * lobes.length)];
    dir.set(rand() * 2 - 1, rand() * 1.9 - 0.85, rand() * 2 - 1).normalize();
    p.copy(L.c).addScaledVector(dir, L.r * (0.72 + Math.pow(rand(), 1.4) * 0.46));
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
    if (rand() < 0.5) {
      // Facing out, turned any way: the leafy face of the crown.
      q.setFromUnitVectors(
        zUp,
        dir
          .clone()
          .add(new THREE.Vector3(rand() - 0.5, rand() * 0.6, rand() - 0.5))
          .normalize(),
      );
      q.multiply(q2.setFromAxisAngle(zUp, rand() * Math.PI * 2));
      base.set(0.5, 0.5);
    } else {
      // Reaching out, its tip drooping a little: what breaks the outline into branches.
      grow
        .copy(dir)
        .add(v.set((rand() - 0.5) * 0.7, (rand() - 0.7) * 0.6, (rand() - 0.5) * 0.7))
        .normalize();
      side
        .set(rand() - 0.5, rand() - 0.5, rand() - 0.5)
        .cross(grow)
        .normalize();
      q.setFromRotationMatrix(turn.makeBasis(side, grow, v.crossVectors(side, grow)));
      base.set(0.5, 0.42);
    }
    const s = size * (0.75 + rand() * 0.5);
    // Deep between the lobes and underneath, little light arrives.
    const depth = THREE.MathUtils.clamp((p.length() - 0.45) / 0.55, 0, 1);
    const ao = (0.42 + 0.58 * depth) * (0.62 + 0.38 * THREE.MathUtils.smoothstep(p.y, -0.5, 0.3));
    const b = pos.length / 3;
    const cell = Math.floor(rand() * 4);
    const own = 0.82 + rand() * 0.36;
    for (const [uu, vv] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      v.set((uu - base.x) * s, (vv - base.y) * s, 0)
        .applyQuaternion(q)
        .add(p);
      pos.push(v.x, v.y, v.z);
      nor.push(out.x, out.y, out.z);
      if (many) uv.push(uu, vv);
      else uv.push((uu + (cell % 2)) / 2, (vv + (cell >> 1)) / 2);
      col.push(ao * own * 1.03, ao * own, ao * own * 0.94);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  leaves.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  leaves.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  leaves.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  leaves.setIndex(idx);
  // Behind the cards each lobe has a second layer of leaves in the shade, so a crown is deep, not hollow.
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
      const lump = 0.6 + 0.12 * Math.sin(v.x * 7 + seed) * Math.sin(v.y * 6 + v.z * 8);
      v.multiplyScalar(L.r * lump).add(L.c);
      pp.setXYZ(i, v.x, v.y, v.z);
      cc.fill(0.4 + 0.34 * THREE.MathUtils.smoothstep(v.y, -0.2, 0.5), i * 3, i * 3 + 3);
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
function trunkGeometry(seed: number, limbs = 5, spread = 1) {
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
  /** Where the limbs end (radii across, 0..1 up), and the top: the places a crown hangs on. */
  const ends = [new THREE.Vector3(...[axis(1)[0], 0.985, axis(1)[1]])];
  for (let i = 0; i < limbs; i++) {
    const t0 = 0.76 + rand() * 0.16;
    const a = (i / limbs) * Math.PI * 2 * (limbs > 5 ? 2.38 : 1) + rand();
    const [ax, az] = axis(t0);
    const reach = (7 + rand() * 6) * spread;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ax, t0, az),
      new THREE.Vector3(
        ax + Math.cos(a) * reach * 0.45,
        t0 + 0.05,
        az + Math.sin(a) * reach * 0.45,
      ),
      new THREE.Vector3(ax + Math.cos(a) * reach, t0 + 0.16, az + Math.sin(a) * reach),
    );
    ends.push(curve.getPoint(0.96));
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
  g.userData.ends = ends;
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
    // Every crown and shrub sways: gusts cross the forest, and the leaves on its outside shiver.
    sh.uniforms.uTime = windTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  vec3 at = instanceMatrix[3].xyz; float up = 0.55 + 0.45 * position.y;
  float gust = 0.6 + 0.4 * sin(uTime * 0.23 + at.x * 0.02 + at.z * 0.03);
  float sway = sin(uTime * 0.8 + at.x * 0.11 + at.z * 0.07) + 0.5 * sin(uTime * 1.43 - at.x * 0.17 + at.z * 0.2);
  transformed.xz += vec2(sway, sway * 0.4) * 0.022 * gust * up;
  float ph = dot(position, vec3(11.0, 7.0, 13.0)) + at.x;
  transformed += vec3(sin(uTime * 3.7 + ph), sin(uTime * 4.9 + ph * 1.7), cos(uTime * 3.1 + ph)) * 0.006 * gust * dot(position, position);
}
#endif`,
      );
    // Cards are lit as one crown whichever way they face, and thin leaves glow a little when lit from behind.
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;\nfloat faceDirection = 1.0;",
    );
    // A rough mass of leaves has no glossy rim, and leaves between the eye and the sun let light through.
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <alphatest_fragment>",
        "if (diffuseColor.a < alphaTest) discard;\ndiffuseColor.a = 1.0;",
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
      // Over the walk they stay well above the lens, and off its first metres from the snake.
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

  // The tall ones (V79): a few giants stand clear of the roof beyond the gap. They are what is seen
  // behind the kapok from the ground, and they are still there from the top of the climb.
  const tall: (Tree & { kind: number; turned: number })[] = [];
  const tallKinds = [trunkGeometry(51, 9, 1.35), trunkGeometry(52, 10, 1.3)];
  const tufts: Tree[] = [];
  const spin = (a: number) =>
    new THREE.Vector2(
      toGiant.x * Math.cos(a) - toGiant.z * Math.sin(a),
      toGiant.x * Math.sin(a) + toGiant.z * Math.cos(a),
    );
  // Beside the kapok and over the roof's edge first (angle off the view, metres off), then anywhere.
  const wanted = [
    [-0.2, 118],
    [0.17, 108],
    [0.31, 92],
    [-0.36, 84],
    [0.62, 58],
    [-0.66, 52],
    [0.95, 46],
    [-1.0, 60],
  ];
  for (let tries = 0; tall.length < (lite ? 15 : 22) && tries < 900; tries++) {
    const hint = wanted[tries >> 3];
    const w = spin(hint ? hint[0] + (rand() - 0.5) * 0.08 : (rand() - 0.5) * 2.6);
    const f = hint ? hint[1] + (rand() - 0.5) * 16 : 46 + Math.pow(rand(), 0.8) * 120;
    const x = stand.x + w.x * f;
    const z = stand.z + w.y * f;
    const h = (hint ? 46 : 38) + rand() * 9;
    if (inGap(x, z, 9) || Math.hypot(x - giant.x, z - giant.z) < 27) continue;
    if (tall.some((t) => Math.hypot(t.x - x, t.z - z) < 17)) continue;
    if (streamD(x, z) < 8) continue;
    if (clear.spots.some((s) => Math.hypot(x - s.x, z - s.z) < Math.max(s.trunk, s.crown + 6)))
      continue;
    if (clear.walk.some((s) => distToSeg2(x, z, s) < 4)) continue;
    if (clear.look.some((s) => distToSeg2(x, z, s) < 4)) continue;
    if (clear.flight.some((s) => distToSeg2(x, z, s) < 17)) continue;
    // An open, spreading crown: clumps of leaves at the ends of long limbs.
    const kind = tall.length % tallKinds.length;
    const rad = 0.52 + rand() * 0.16;
    const turned = rand() * 6.283;
    tall.push({ x, z, h, r: rad, kind, turned });
    for (const e of tallKinds[kind].userData.ends as THREE.Vector3[]) {
      const c = Math.cos(turned);
      const n = Math.sin(turned);
      const ex = (e.x * c + e.z * n) * rad;
      const ez = (e.z * c - e.x * n) * rad;
      const at = { x: x + ex, z: z + ez, h: e.y * h, r: 2.5 + rand() * 1.1 };
      tufts.push(at);
      // …and a smaller one part of the way in, under it.
      if (rand() < 0.6)
        tufts.push({ x: x + ex * 0.6, z: z + ez * 0.6, h: at.h - 1.7, r: at.r * 0.66 });
    }
  }

  // ── Crowns: full ones near the camera's flight, simpler ones beyond ──────────────────────────
  const eyeLine = clear.flight;
  const nearTo = (t: Tree) => Math.min(...eyeLine.map((s) => distToSeg2(t.x, t.z, s)));
  const [near, nearOff] = [2, 0].map((core) =>
    [0, 1, 2].map((k) => crownGeometry(500 + k, lite ? 320 : 760, 0.3, 0.55 + k * 0.12, core)),
  );
  const far = [0, 1].map((k) =>
    crownGeometry(600 + k, lite ? 60 : 105, 0.56, 0.6 + k * 0.1, 1, true),
  );
  const farOff = [0, 1].map((k) =>
    crownGeometry(600 + k, lite ? 60 : 105, 0.56, 0.6 + k * 0.1, 0, true),
  );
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
  const horizon = crownSet(crownGeometry(660, lite ? 36 : 62, 0.7, 0.6, 0, true), ring, true);
  if (horizon) horizon.userData.ownVisibility = true;
  /** The same crown twice: as it is seen from near, and with a plainer inner mass for far off. */
  const pair = (seed: number, cards: number, size: number, flat: number, many = false) =>
    [1, 0].map((core) => crownGeometry(seed, cards, size, flat, core, many));
  const [underNear, underFar] = pair(650, lite ? 90 : 170, 0.44, 0.9);
  crownSet(underNear, under, false, underFar);
  const [boughNear, boughFar] = pair(651, lite ? 60 : 110, 0.5, 0.9);
  crownSet(boughNear, boughs, false, boughFar);

  crownSet(crownGeometry(652, lite ? 90 : 150, 0.62, 0.8, 1, true), tufts, false);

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
  const [shrubNear, shrubFar] = pair(700, lite ? 90 : 170, 0.4, 1.0);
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
        inst.receiveShadow = !lite;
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
  const boles = [
    ...[...trees, ...under].filter((t) => Math.hypot(t.x - 8, t.z + 78) < (lite ? 62 : 92)),
  ];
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
  tallKinds.forEach((geo, k) => {
    const of = tall.filter((t) => t.kind === k);
    if (!of.length) return;
    const inst = new THREE.InstancedMesh(geo, barkMat, of.length);
    of.forEach((t, i) => {
      q.setFromAxisAngle(up, t.turned);
      inst.setMatrixAt(
        i,
        m.compose(new THREE.Vector3(t.x, -0.15, t.z), q, new THREE.Vector3(t.r, t.h, t.r)),
      );
      inst.setColorAt(i, tint.setScalar(1.1 + rand() * 0.5));
    });
    inst.computeBoundingSphere();
    inst.userData.keep = true;
    scene.add(inst);
  });

  return {
    setHeight(y: number) {
      if (horizon) horizon.visible = y > 5;
    },
    trees: trees.length,
  };
}
