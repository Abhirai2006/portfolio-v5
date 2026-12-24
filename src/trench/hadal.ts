/**
 * The trench itself (V98).
 *   snailfish   on the last fall: the Mariana snailfish lives here from 6,198 to 8,076 m, and one was caught at
 *               7,966 m. The fish is modelled here after the published description (Gerringer et al., Zootaxa
 *               2017): pale pink, soft, no scales, skin clear enough to show the liver
 *   builders    09: xenophyophores, single cells as big as a hand can hold, that build their houses from the
 *               mud around them; filmed at 10,641 m in the Sirena Deep (Scripps, 2011)
 *   bottom      the finale: the floor of the Challenger Deep, 10,935 m. Amphipods, and a plastic bag: one
 *               was photographed in this trench at 10,898 m
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, smooth } from "@/forest/physics";
import { fbm, noise } from "@/lib/noise";
import { parts } from "@/lib/parts";
import { glass, inDepth, shape, V } from "./animals";
import { PASS, stand } from "./dive";
import { buildFloor, type Skin } from "./floor";
import { sea } from "./sea";
import { headAlong, shoalOf, SWIM_GLSL } from "./swim";

/**
 * One unit long, head at +x. `aPart`: 0 body, 1 fins, 2 eye. A big soft head, a body that thins to a thread of a
 * tail, one long fin above and one below that run into it, and a fan of a fin under each cheek.
 */
function snailfish() {
  const curve = (k: [number, number][]) => (s: number) => {
    for (let i = 1; i < k.length; i++)
      if (s <= k[i][0]) {
        const u = (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        const e = u * u * (3 - 2 * u);
        return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * e;
      }
    return k[k.length - 1][1];
  };
  const top = curve([
    [0, 0.02],
    [0.03, 0.058],
    [0.1, 0.098],
    [0.2, 0.108],
    [0.34, 0.09],
    [0.55, 0.055],
    [0.8, 0.02],
    [1, 0.004],
  ]);
  const low = curve([
    [0, 0.022],
    [0.03, 0.05],
    [0.1, 0.088],
    [0.22, 0.112],
    [0.34, 0.088],
    [0.5, 0.045],
    [0.8, 0.016],
    [1, 0.004],
  ]);
  const wide = curve([
    [0, 0.026],
    [0.03, 0.066],
    [0.1, 0.103],
    [0.2, 0.1],
    [0.34, 0.066],
    [0.55, 0.033],
    [0.8, 0.012],
    [1, 0.003],
  ]);
  const pos: number[] = [];
  const idx: number[] = [];
  const R = 36;
  const N = 60;
  for (let i = 0; i <= N; i++) {
    const s = Math.pow(i / N, 1.35);
    for (let j = 0; j < R; j++) {
      const a = (j / R) * Math.PI * 2;
      const y = Math.cos(a);
      const z = Math.sin(a);
      pos.push(0.5 - s, y * (y > 0 ? top(s) : low(s)), z * wide(s));
      if (i < N) {
        const p = i * R + j;
        const q = i * R + ((j + 1) % R);
        idx.push(p, q, p + R, q, q + R, p + R);
      }
    }
  }
  const tag = (g: THREE.BufferGeometry, part: number) => {
    const n = g.getAttribute("position").count;
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
    g.deleteAttribute("uv");
    return g.index ? g.toNonIndexed() : g;
  };
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  /** A strip between two lines, finely divided so that it bends with the body. */
  const strip = (
    from: (u: number) => THREE.Vector3,
    to: (u: number) => THREE.Vector3,
    n: number,
    m: number,
  ) => {
    const p: number[] = [];
    const q: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = from(i / n);
      const b = to(i / n);
      for (let j = 0; j <= m; j++) {
        p.push(
          ...a
            .clone()
            .lerp(b, j / m)
            .toArray(),
        );
        if (i < n && j < m) {
          const k = i * (m + 1) + j;
          q.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(q);
    g.computeVertexNormals();
    return tag(g, 1);
  };
  const edge = (s: number) =>
    0.036 * smooth((s - 0.24) / 0.16) * (1 - 0.75 * smooth((s - 0.7) / 0.3));
  const back = strip(
    (u) => V(0.5 - (0.24 + 0.76 * u), top(0.24 + 0.76 * u) * 0.9, 0),
    (u) =>
      V(
        0.5 - (0.26 + 0.76 * u),
        top(0.24 + 0.76 * u) + edge(0.24 + 0.76 * u) * (1 + 0.1 * Math.sin(u * 70)),
        0,
      ),
    60,
    4,
  );
  const belly = strip(
    (u) => V(0.5 - (0.36 + 0.64 * u), -low(0.36 + 0.64 * u) * 0.9, 0),
    (u) =>
      V(
        0.5 - (0.38 + 0.64 * u),
        -low(0.36 + 0.64 * u) - edge(0.36 + 0.64 * u) * (1 + 0.1 * Math.sin(u * 60)),
        0,
      ),
    50,
    4,
  );
  const fan = (z: number) =>
    strip(
      (u) => V(0.31 - 0.02 * u, -0.055 + 0.055 * u, z * 0.094),
      (u) => {
        const a = -2.35 + 1.75 * u;
        const l = 0.13 * (0.75 + 0.25 * Math.sin(u * Math.PI)) * (1 + 0.05 * Math.cos(u * 60));
        return V(
          0.29 + Math.cos(a) * l * 0.9 - 0.05,
          -0.045 + Math.sin(a) * l * 0.62,
          z * (0.094 + 0.075 * Math.sin(u * 2.4 + 0.5)),
        );
      },
      26,
      8,
    );
  const eye = (z: number) =>
    tag(new THREE.SphereGeometry(0.0105, 16, 12).translate(0.418, 0.036, z), 2);
  return mergeGeometries([tag(body, 0), back, belly, fan(1), fan(-1), eye(0.079), eye(-0.079)])!;
}

export function buildSnailfish(scene: THREE.Scene) {
  const place = new THREE.Group();
  place.position.set(PASS.x, PASS.y, PASS.z);
  place.rotation.y = PASS.yaw;
  scene.add(place);
  const L = 0.27;
  const geo = snailfish().scale(L, L, L);
  const make = (fins: boolean) => {
    const mat = new THREE.MeshPhysicalMaterial({
      roughness: 0.3,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      side: THREE.DoubleSide,
      transparent: fins,
      depthWrite: !fins,
    });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\nattribute float aSwim, aPart; varying vec3 vBody; varying float vPart; ${SWIM_GLSL}`,
        )
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>\nvec3 bent = position; swim(bent, objectNormal, ${L.toFixed(3)}, 0.1, aSwim); if (aPart > 0.5 && position.x > ${(0.12 * L).toFixed(4)}) bent.z += sign(position.z) * ${(0.02 * L).toFixed(4)} * sin(aSwim * 0.7 + position.x * 60.0) * smoothstep(${(0.095 * L).toFixed(4)}, ${(0.17 * L).toFixed(4)}, abs(position.z));`,
        )
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = bent; vBody = position / ${L.toFixed(3)}; vPart = aPart;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vBody; varying float vPart; float bump(float x, float c, float w){ float d = (x - c) / w; return exp(-d * d); }",
        )
        .replace(
          "#include <color_fragment>",
          fins
            ? // Clear film held out by fine rays.
              "if (vPart < 0.5 || vPart > 1.5) discard; { float chest = step(0.1, vBody.x); float ray = chest > 0.5 ? pow(0.5 + 0.5 * sin(atan(vBody.y + 0.045, vBody.x - 0.33) * 46.0), 4.0) : pow(0.5 + 0.5 * sin((vBody.x + abs(vBody.y) * 0.8) * 240.0), 4.0); diffuseColor = vec4(mix(vec3(0.9, 0.66, 0.64), vec3(1.0, 0.86, 0.84), ray), 0.30 + 0.42 * ray); }"
            : `if (vPart > 0.5 && vPart < 1.5) discard; { float s = 0.5 - vBody.x; float y = vBody.y;
  vec3 c = mix(vec3(0.93, 0.70, 0.68), vec3(0.97, 0.84, 0.83), smoothstep(0.3, 0.8, s));
  // Muscle in bands under clear skin, the liver and the eggs behind the breast fins, blood at the gill.
  float band = 0.5 + 0.5 * sin((s + abs(y) * 0.55) * 150.0); c *= 1.0 - 0.09 * band * smoothstep(0.28, 0.4, s);
  c = mix(c, vec3(0.80, 0.33, 0.20), 0.62 * bump(s, 0.285, 0.055) * bump(y, -0.055, 0.035)); c = mix(c, vec3(0.95, 0.72, 0.40), 0.55 * bump(s, 0.37, 0.05) * bump(y, -0.05, 0.028));
  c = mix(c, vec3(0.80, 0.30, 0.30), 0.42 * bump(s, 0.185, 0.018) * bump(y, 0.0, 0.06)); c = mix(c, vec3(0.78, 0.42, 0.42), 0.5 * bump(s, 0.022, 0.012) * bump(y, -0.012, 0.012));
  diffuseColor.rgb = vPart > 1.5 ? vec3(0.006) : c; }`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          // Light goes some way into the soft flesh: thin parts glow.
          "if (vPart < 1.5) { float s = 0.5 - vBody.x; float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.7); totalEmissiveRadiance += vec3(0.50, 0.20, 0.18) * (0.02 + 0.13 * rim + 0.06 * smoothstep(0.4, 0.95, s)); }",
        );
    };
    mat.customProgramCacheKey = () => `snailfish${fins}`;
    return mat;
  };
  const fish = [
    { x: 0.26, y: 0.03, z: -1.05, turn: 2.7, size: 1, v: 1 },
    { x: -0.32, y: 0.34, z: -1.7, turn: 3.45, size: 0.86, v: 0.9 },
    { x: 0.95, y: -0.3, z: -2.0, turn: 2.2, size: 0.92, v: 1.1 },
    { x: -0.7, y: -0.42, z: -2.3, turn: 3.1, size: 0.8, v: 1 },
  ];
  const shoals = [false, true].map((fins) => {
    const s = shoalOf(place, geo, make(fins), fish.length);
    s.mesh.renderOrder = fins ? 5 : 0;
    return s;
  });
  const dir = V(0, 0, 0);
  const at = V(0, 0, 0);
  return {
    update(p: number, dt: number, t: number) {
      place.visible = p > 9.02 && p < 9.62;
      if (!place.visible) return;
      const go = (p - 9.285) * 1.2 + (t % 1000) * 0.012;
      fish.forEach((f, i) => {
        const a = f.turn + 0.18 * Math.sin(t * 0.24 + i * 2);
        dir.set(Math.cos(a), 0.05 * Math.sin(t * 0.3 + i), Math.sin(a) * 0.5).normalize();
        const s = go * f.v - 0.1 * i;
        at.set(f.x + dir.x * s, f.y + 0.02 * Math.sin(t * 0.6 + i), f.z + dir.z * s);
        for (const h of shoals)
          h.put(i, dir, at, f.size, dt * 5.2 * f.v, 0.1 * Math.sin(t * 0.3 + i));
      });
      for (const h of shoals) h.done();
    },
  };
}

/** One xenophyophore: a ball of folded plates, thin at the rims, like a morel or a ruffled leaf. */
function folded(seed: number, detail: number) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const g = mergeVertices(raw, 1e-5);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const deep = new Float32Array(p.count);
  const v = V(0, 0, 0);
  const n3 = (x: number, y: number, z: number) =>
    (noise(x + seed, y + z * 0.7) +
      noise(y + seed * 2, z + x * 0.7) +
      noise(z + seed * 3, x + y * 0.7)) /
    3;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const w = 0.55 * (n3(v.x * 2, v.y * 2, v.z * 2) - 0.5);
    const a = n3(v.x * 3.4 + w, v.y * 3.4 + w, v.z * 3.4 - w);
    const b = n3(v.x * 6.4 + 9, v.y * 6.4 - w * 2, v.z * 6.4 + 4);
    // Ridges where the noise crosses its middle: a net of thin walls with hollows between.
    const wall =
      Math.exp(-Math.pow((a - 0.5) / 0.045, 2)) + 0.7 * Math.exp(-Math.pow((b - 0.5) / 0.05, 2));
    const h = Math.min(1, wall);
    deep[i] = h;
    const R = 0.58 + 0.42 * h + 0.16 * w;
    v.multiplyScalar(R * (1 + 0.06 * (noise(i * 0.37, seed) - 0.5)));
    v.y = v.y * 0.78 + 0.45;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute("aWall", new THREE.BufferAttribute(deep, 1));
  g.computeVertexNormals();
  return g;
}

/** Amphipods: a real one, scanned (mverheye, CC BY), pale and small as those of the trench. */
function amphipods(parent: THREE.Object3D, file: GLTF, n: number, long: number) {
  const g = parts(file)[0].geo;
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const c = b.getCenter(V(0, 0, 0));
  g.translate(-c.x, -c.y, -c.z).rotateZ(-Math.PI / 2);
  g.computeBoundingBox();
  const k = long / (g.boundingBox!.max.x - g.boundingBox!.min.x);
  g.scale(k, k, k);
  const mat = new THREE.MeshStandardMaterial({ color: 0xe6c9b4, roughness: 0.42 });
  shape(
    mat,
    "amphipod",
    { uClock: sea.uSeaTime },
    "uniform float uClock;",
    `{ float low = smoothstep(0.0, ${(-long * 0.2).toFixed(4)}, position.y); transformed.x += ${(long * 0.06).toFixed(4)} * low * sin(uClock * 19.0 + position.x * ${(40 / long / 5).toFixed(1)}); }`,
  );
  const m = new THREE.InstancedMesh(g, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

export function buildBuilders(
  scene: THREE.Scene,
  f: { amphipod: GLTF },
  skin: Skin,
  lite: boolean,
) {
  const place = stand(10 - 1);
  scene.add(place);
  const at = (x: number, z: number) =>
    -0.34 -
    0.1 * (z + 0.9) +
    (fbm(x * 0.9 + 1, z * 0.9, 3) - 0.45) * 0.26 +
    (fbm(x * 6, z * 6, 3) - 0.45) * 0.02 +
    (noise(x * 46, z * 46) - 0.5) * 0.0032;
  buildFloor(place, skin, {
    R: 9,
    focus: [0.12, -0.75],
    fine: 0.004,
    lite,
    height: at,
    seed: 5,
    edge: (x) => 0.7 + 0.3 * Math.sin(x * 0.9 + 2) + 0.8 * (fbm(x * 0.7 + 8, 5, 3) - 0.45),
    mud: new THREE.Color(0.4, 0.31, 0.215),
  });
  const kinds = [folded(3, lite ? 26 : 46), folded(11, lite ? 20 : 30), folded(29, lite ? 20 : 30)];
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aWall; varying float vWall; varying vec3 vFold;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWall = aWall; vFold = position;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vWall; varying vec3 vFold; float grit(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }",
      )
      .replace(
        "#include <color_fragment>",
        // Mud, shell and sponge splinters glued together grain by grain: paler at the thin rims.
        "{ float g1 = grit(vFold * 60.0), g2 = grit(vFold * 24.0 + 7.0); vec3 c = mix(vec3(0.17, 0.125, 0.085), vec3(0.62, 0.53, 0.41), smoothstep(0.05, 0.9, vWall)); c *= 0.72 + 0.36 * g1 + 0.2 * g2; c = mix(c, vec3(0.86, 0.83, 0.76), step(0.965, g1) * 0.7); diffuseColor.rgb = c; }",
      )
      .replace(
        "#include <aomap_fragment>",
        "#include <aomap_fragment>\nreflectedLight.directDiffuse *= 0.35 + 0.65 * smoothstep(0.0, 0.7, vWall); reflectedLight.indirectDiffuse *= 0.3 + 0.7 * vWall;",
      );
  };
  mat.customProgramCacheKey = () => "xeno";
  const spots = [
    [0.13, -0.72, 0.052, 0],
    [-0.05, -0.92, 0.036, 1],
    [0.31, -0.98, 0.046, 2],
    [-0.27, -1.15, 0.05, 0],
    [0.02, -1.36, 0.042, 2],
    [0.52, -1.45, 0.055, 1],
    [-0.55, -1.7, 0.048, 1],
    [0.24, -1.85, 0.05, 0],
    [0.85, -2.1, 0.06, 2],
    [-0.2, -2.3, 0.055, 1],
    [-0.95, -2.5, 0.05, 0],
    [0.45, -2.8, 0.06, 2],
  ];
  spots.forEach(([x, z, s, k], i) => {
    const m = new THREE.Mesh(kinds[k], mat);
    m.position.set(x, at(x, z) - s * 0.12, z);
    m.scale.setScalar(s);
    m.rotation.set(0.12 * Math.sin(i * 3), i * 2.1, 0.12 * Math.cos(i * 5));
    m.castShadow = m.receiveShadow = true;
    place.add(m);
  });
  const N = 5;
  const small = amphipods(place, f.amphipod, N, 0.034);
  const pos = V(0, 0, 0);
  const dir = V(0, 0, 0);
  return {
    update(p: number, t: number) {
      place.visible = p > 9.36 && p < 10.58;
      if (!place.visible) return;
      for (let i = 0; i < N; i++) {
        const u = t * (0.16 + 0.03 * i) + i * 2.2;
        pos.set(
          0.12 + Math.sin(u) * (0.34 + i * 0.09),
          0,
          -1.02 - i * 0.16 + Math.cos(u * 0.8) * 0.2,
        );
        dir.set(Math.cos(u), 0.12 * Math.cos(u * 2.3), -0.8 * Math.sin(u * 0.8)).normalize();
        pos.y = at(pos.x, pos.z) + 0.05 + 0.03 * i + 0.03 * Math.sin(u * 2.3);
        small.setMatrixAt(i, headAlong(dir, pos, 1));
      }
      small.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A shopping bag: thin clear film, creased every which way, two handles, half sunk and stirring a little. */
function bag() {
  const crease = (x: number, y: number) => 1 - Math.abs(noise(x, y) * 2 - 1);
  const film = (g: THREE.BufferGeometry, k: number) => {
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = x * 9 + z * 5;
      const b = y * 9 - z * 4;
      const h =
        crease(a * 1.1, b * 1.1) * 0.05 +
        crease(a * 2.7 + 7, b * 2.4) * 0.026 +
        crease(a * 6.1, b * 5.3 + 3) * 0.011;
      const l = Math.hypot(x, z) || 1;
      p.setXYZ(
        i,
        x + (x / l) * (h - 0.045) * k,
        y + 0.02 * noise(a * 2, b * 2 + 9),
        z + (z / l) * (h - 0.045) * k,
      );
    }
    g.computeVertexNormals();
    return g;
  };
  const sack = film(
    new THREE.SphereGeometry(0.17, 110, 80, 0, Math.PI * 2, 0.0, 2.2).scale(1, 0.95, 0.42),
    1,
  );
  const handle = (s: number) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        V(s * 0.12, -0.09, 0.02),
        V(s * 0.15, -0.17, 0.03),
        V(s * 0.09, -0.22, 0.05),
        V(s * 0.04, -0.16, 0.03),
        V(s * 0.05, -0.09, 0.02),
      ]),
      40,
      0.011,
      8,
    ).scale(1, 1, 0.4);
  const mat = glass({
    thick: 0.09,
    rim: 0.8,
    tint: [0.86, 0.93, 0.96],
    uniforms: { uClock: sea.uSeaTime },
    bend: "{ float k = smoothstep(-0.1, 0.14, p.y); p.x += 0.012 * k * sin(uClock * 0.5 + p.y * 9.0); p.z += 0.008 * k * sin(uClock * 0.37 + p.x * 12.0); }",
  });
  const g = new THREE.Group();
  for (const q of [sack, handle(1), handle(-1)]) {
    const m = new THREE.Mesh(q, mat);
    m.renderOrder = 5;
    m.frustumCulled = false;
    g.add(inDepth(m));
  }
  return g;
}

export function buildBottom(scene: THREE.Scene, f: { amphipod: GLTF }, skin: Skin, lite: boolean) {
  const place = stand(10);
  scene.add(place);
  const at = (x: number, z: number) =>
    -0.62 +
    (fbm(x * 0.22 + 1, z * 0.22, 3) - 0.45) * 0.36 +
    (fbm(x * 2.1, z * 2.1, 3) - 0.45) * 0.05 +
    (noise(x * 22, z * 22) - 0.5) * 0.007 -
    // Tracks and small pits, left by whatever feeds here.
    0.02 * Math.exp(-Math.pow((x - 0.25 * Math.sin(z * 1.3) - 0.35) / 0.03, 2)) -
    0.03 * smooth((noise(x * 2.7 + 40, z * 2.7) - 0.86) / 0.08);
  buildFloor(place, skin, {
    R: 26,
    focus: [0, -1.9],
    fine: 0.009,
    lite,
    height: at,
    mud: new THREE.Color(0.47, 0.375, 0.265),
  });
  const plastic = bag();
  plastic.position.set(0.8, at(0.8, -2.1) + 0.085, -2.1);
  plastic.rotation.set(0.35, 0.5, 1.9);
  place.add(plastic);
  const N = lite ? 26 : 60;
  const crowd = amphipods(place, f.amphipod, N, 0.045);
  const r = rng(10935);
  const them = Array.from({ length: N }, () => ({
    x: (r() - 0.5) * 5.5,
    z: -1.3 - r() * 5,
    h: 0.02 + Math.pow(r(), 2.2) * 0.7,
    R: 0.12 + r() * 0.5,
    v: 0.25 + r() * 0.35,
    ph: r() * 6.283,
    s: 0.6 + r() * 0.8,
  }));
  const pos = V(0, 0, 0);
  const dir = V(0, 0, 0);
  return {
    update(p: number, t: number) {
      place.visible = p > 9.98;
      if (!place.visible) return;
      them.forEach((k, i) => {
        const u = t * k.v + k.ph;
        pos.set(k.x + Math.cos(u) * k.R, 0, k.z + Math.sin(u) * k.R * 0.8);
        pos.y = at(pos.x, pos.z) + k.h + 0.05 * Math.sin(u * 2.7);
        dir.set(-Math.sin(u), 0.27 * Math.cos(u * 2.7), Math.cos(u) * 0.8).normalize();
        crowd.setMatrixAt(i, headAlong(dir, pos, k.s));
      });
      crowd.instanceMatrix.needsUpdate = true;
    },
  };
}
