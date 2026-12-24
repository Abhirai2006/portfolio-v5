/** The upper places (V85): warm rock, Base Camp at dusk, the ice, the ridge, the South Col, the summit. */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { parts } from "@/lib/parts";
import { air, AIR_GLSL } from "./thinair";
import { buildPlot, fbm, noise, soilMaterial, ss, type Shape } from "./plot";
import { hangFlags, strewStones } from "./props";
import { compass, type Kit, type Scene } from "./lower";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export type UpperKit = Kit & {
  high: Record<"spider" | "raven" | "iceA" | "iceB", GLTF>;
};
const flatten = (s: Shape): Shape => {
  const y0 = s(0, 0, 0).y;
  return (x, z, r) => {
    const q = s(x, z, r);
    return { ...q, y: q.y - y0 * ss(1, 0, r / 40) };
  };
};
/** A light model with its colours on its points: unpacked, standing on the ground. */
function painted(file: GLTF) {
  const [p] = parts(file);
  p.geo.setAttribute("aCol", p.geo.attributes.color);
  p.geo.deleteAttribute("color");
  return p.geo;
}

/**
 * 5: a jumping spider on sun-warmed stone. The Himalayan jumping spider has been found up to 6,700 m;
 * this model (by "Spider", CC BY) is of the same family, so the page only says "a jumping spider". It is
 * a few millimetres long: here a metre stands for about a centimetre and a half.
 */
export function warmRock(k: UpperKit, bearing: number): Scene & { leap: () => void } {
  const { ahead, right } = compass(bearing);
  const plot = buildPlot({
    land: k.land,
    R: 40,
    fine: 0.004,
    lite: k.lite,
    shape: flatten((x, z, r) => {
      const a = x * ahead.x + z * ahead.z;
      const s = x * right.x + z * right.z;
      // A slab that ends a little way behind the spider, and the hillside falling away beyond it.
      const edge = 0.75 + 0.3 * fbm(s * 0.8 + 4, 2, 3);
      const off = Math.max(ss(edge, edge + 5, a), ss(2.6, 11, r));
      const crack =
        Math.exp(-Math.pow((a + 0.22 * s + 0.16 + 0.05 * noise(s * 5, 3)) / 0.018, 2)) * 0.035;
      return {
        y:
          (k.land(x, z) + (fbm(x * 0.2, z * 0.2, 3) - 0.45) * 4) * off +
          (fbm(x * 1.4, z * 1.4, 4) - 0.45) * 0.22 +
          (fbm(x * 9, z * 9, 4) - 0.45) * 0.035 +
          (noise(x * 60, z * 60) - 0.5) * 0.004 -
          crack,
        snow: 0,
        plants: 0,
        tone: 0.62,
      };
    }),
    tint: new THREE.Color(0.235, 0.19, 0.145),
  });
  // Grains of broken rock, and lichen in rust and grey-green.
  strewStones(plot, k.models.stones, {
    n: k.lite ? 90 : 200,
    r: [0.22, 2.2],
    size: [0.012, 0.07],
    seed: 71,
  });
  strewStones(plot, k.models.boulder, {
    n: 5,
    r: [1.1, 3],
    size: [0.2, 0.6],
    seed: 72,
    keep: (x, z) => x * ahead.x + z * ahead.z > 0.2 && Math.abs(x * right.x + z * right.z) > 0.5,
  });

  const geo = painted(k.high.spider);
  const u = { uClock: air.uClock, uUp: { value: 0 }, uReach: { value: 0 }, uLook: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aCol; uniform float uClock, uUp, uReach, uLook; varying vec4 vCol; varying vec3 vBody;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; vCol = aCol; vBody = position; { float out_ = length(position.xz - vec2(0.0, 0.0)); float body = 1.0 - smoothstep(0.055, 0.15, out_); float foot = smoothstep(0.03, 0.005, position.y) * (1.0 - body);
  // The body rises and sinks between feet that hold; in the air the legs trail behind.
  transformed.y += uUp * (body + (1.0 - body) * smoothstep(0.0, 0.09, position.y) * 0.8); float turn = uLook * body; float c = cos(turn), s = sin(turn); transformed.xz = mat2(c, -s, s, c) * transformed.xz;
  transformed.y -= uReach * (1.0 - body) * 0.03; transformed.z -= uReach * (1.0 - body) * 0.05 * (1.0 - foot);
  float palp = smoothstep(0.10, 0.125, position.z) * step(position.y, 0.075) * step(abs(position.x), 0.045); transformed.y += palp * 0.004 * sin(uClock * 9.0 + position.x * 60.0); }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec4 vCol; varying vec3 vBody; float fuzz(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }",
      )
      .replace(
        "#include <color_fragment>",
        `{ float hair = fuzz(vBody * vec3(900.0, 300.0, 900.0)); float far = length(vBody.xz); float band = smoothstep(0.35, 0.6, sin(far * 95.0)) * smoothstep(0.08, 0.12, far);
  vec3 c = vCol.rgb * (0.65 + 0.8 * hair); c = mix(c, vec3(0.36, 0.29, 0.2) * (0.7 + 0.5 * hair), band * 0.55 * vCol.a); float stripe = smoothstep(0.012, 0.004, abs(abs(vBody.x) - 0.018)) * step(0.05, vBody.y); c = mix(c, vec3(0.42, 0.36, 0.27) * (0.7 + 0.6 * hair), stripe * 0.6 * vCol.a); diffuseColor.rgb = mix(vec3(0.004), c, vCol.a); }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(0.06, 0.86, vCol.a);",
      )
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\n{ float e = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.2) * vCol.a; reflectedLight.indirectDiffuse += e * vec3(0.10, 0.09, 0.08); reflectedLight.directDiffuse *= 1.0 + 1.6 * e; }",
      );
  };
  const body = new THREE.Mesh(geo, mat);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  const spider = new THREE.Group();
  spider.add(body);
  plot.group.add(spider);
  const face = Math.atan2(-ahead.x * 0.86 - right.x * 0.42, -ahead.z * 0.86 - right.z * 0.42);
  const from = right.clone().multiplyScalar(0.02);
  const to = right.clone().multiplyScalar(0.13).addScaledVector(ahead, -0.3);
  const n = V(0, 1, 0);
  const lean = new THREE.Quaternion();
  const yaw = new THREE.Quaternion();
  let since = 99;
  return {
    group: plot.group,
    leap() {
      since = 0;
    },
    update(p, dt, t) {
      since += dt;
      if (p < 5.45) since = 99;
      // Crouch, spring, land: the jump is a real parabola, slowed by the scene's clock.
      const T = 0.34;
      const gone = since < 90;
      const crouch = gone ? 0 : 0.012 * smooth((p - 5.42) / 0.12);
      const f = gone ? Math.min(1, Math.max(0, (since - 0.12) / T)) : 0;
      const pre = gone ? Math.min(1, since / 0.12) : 0;
      const x = from.x + (to.x - from.x) * f;
      const z = from.z + (to.z - from.z) * f;
      const settle =
        gone && f >= 1 ? 0.02 * Math.exp(-(since - 0.46) * 9) * Math.cos((since - 0.46) * 30) : 0;
      spider.position.set(x, plot.at(x, z) + 0.001 + 0.62 * f * (1 - f), z);
      const e = 0.05;
      n.set(
        plot.at(x - e, z) - plot.at(x + e, z),
        2 * e,
        plot.at(x, z - e) - plot.at(x, z + e),
      ).normalize();
      lean.setFromUnitVectors(V(0, 1, 0), n);
      yaw.setFromAxisAngle(V(0, 1, 0), face);
      spider.quaternion.copy(lean).multiply(yaw);
      u.uUp.value = 0.003 * Math.sin(t * 2.1) - crouch - 0.018 * pre * (f <= 0 ? 1 : 0) - settle;
      u.uReach.value = Math.sin(Math.PI * f);
      // Quick little turns of the head end, as they do when they judge a distance.
      const tick = Math.floor(t * 0.7);
      const h = Math.sin(tick * 12.9898) * 43758.5453;
      u.uLook.value += ((h - Math.floor(h) - 0.5) * 0.36 - u.uLook.value) * Math.min(1, dt * 14);
    },
  };
}

/** A dome tent: two crossed poles, taut cloth between them, a skirt, a doorway; it can be lit from inside. */
function tent(o: { cloth: THREE.Color; lit: { value: number } | null; lite: boolean }) {
  const g = new THREE.Group();
  const U = o.lite ? 40 : 72;
  const W = o.lite ? 18 : 30;
  const pos: number[] = [];
  const mark: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= W; j++)
    for (let i = 0; i <= U; i++) {
      const a = (i / U) * Math.PI * 2;
      const v = j / W;
      // Over four poles the cloth is drawn tight; between them it sinks in.
      const rib = Math.pow(Math.abs(Math.cos(a * 2)), 0.6);
      const r =
        1.24 *
        Math.pow(Math.cos((v * Math.PI) / 2), 0.72) *
        (1 - 0.075 * (1 - rib) * Math.sin(v * Math.PI * 0.9));
      const y = 1.42 * Math.pow(Math.sin((v * Math.PI) / 2), 0.92);
      const wr =
        0.008 * Math.sin(a * 26 + v * 9) * (1 - rib) + 0.006 * Math.sin(v * 40 + a * 5) * (1 - v);
      pos.push(Math.cos(a) * (r + wr) * 1.08, y, Math.sin(a) * (r + wr));
      mark.push(rib, v, a);
      if (i < U && j < W) {
        const p = j * (U + 1) + i;
        idx.push(p, p + U + 1, p + 1, p + 1, p + U + 1, p + U + 2);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aMark", new THREE.Float32BufferAttribute(mark, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const u = { uLit: o.lit ?? { value: 0 }, uClock: air.uClock };
  const mat = new THREE.MeshStandardMaterial({
    color: o.cloth,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aMark; varying vec3 vMark; varying vec3 vIn; uniform float uClock;",
      )
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = position; vMark = aMark; vIn = position; transformed += normal * 0.012 * (1.0 - aMark.x) * sin(uClock * 5.0 + position.x * 4.0 + position.z * 3.0) * sin(aMark.y * 3.1);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vMark; varying vec3 vIn; uniform float uLit;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float seam = smoothstep(0.93, 0.99, vMark.x) + smoothstep(0.012, 0.004, abs(vMark.y - 0.36)); float band = smoothstep(0.11, 0.09, vMark.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, clamp(seam, 0.0, 1.0) * 0.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.055, 0.06), band);
float door = smoothstep(0.02, 0.0, abs(vMark.y - 0.62 * sqrt(max(0.0, 1.0 - pow((vMark.z - 1.5708) / 0.52, 2.0)))) - 0.004) * step(abs(vMark.z - 1.5708), 0.52);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `{ // The lamp hangs under the top: the cloth is brightest near it, and shadows of what lies inside stand on the walls.
  float near = 1.0 / (0.35 + 1.7 * dot(vIn - vec3(0.1, 0.72, 0.0), vIn - vec3(0.1, 0.72, 0.0))); float gear = smoothstep(0.30, 0.18, vIn.y + 0.10 * sin(vMark.z * 3.0 + 1.0) + 0.06 * sin(vMark.z * 7.0));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * uLit * near * (1.0 - 0.75 * gear) * (1.0 - 0.6 * clamp(seam + door, 0.0, 1.0)); }`,
      );
  };
  mat.customProgramCacheKey = () => "tent";
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  // Guy lines and pegs.
  const lines: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    lines.push(
      Math.cos(a) * 1.1,
      0.62,
      Math.sin(a) * 1.02,
      Math.cos(a) * 2.05,
      0.02,
      Math.sin(a) * 1.95,
    );
  }
  g.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(lines, 3),
      ),
      new THREE.LineBasicMaterial({ color: 0x3a3733 }),
    ),
  );
  return g;
}

/** 6: Base Camp at dusk: tents on the stones of the glacier, one of them lit; a raven has come to look. */
export function baseCamp(k: UpperKit, bearing: number): Scene {
  const { ahead, right } = compass(bearing);
  const plot = buildPlot({
    land: k.land,
    R: 75,
    fine: 0.03,
    lite: k.lite,
    shape: flatten((x, z) => {
      const pad = Math.exp(-Math.pow(Math.hypot(x, z) / 2.1, 4));
      const heap = (fbm(x * 0.13 + 5, z * 0.13, 4) - 0.45) * 5.5 * ss(3, 14, Math.hypot(x, z));
      return {
        y:
          k.land(x, z) * 0.7 +
          heap +
          (fbm(x * 0.9, z * 0.9, 4) - 0.45) * 0.5 * (1 - pad) +
          (noise(x * 6, z * 6) - 0.5) * 0.03,
        snow: 0.85 * ss(0.5, 0.66, fbm(x * 0.21 + 2, z * 0.21 + 5, 3)),
        plants: 0,
        tone: 0.6,
      };
    }),
    tint: new THREE.Color(0.3, 0.295, 0.285),
  });
  strewStones(plot, k.models.stones, {
    n: k.lite ? 320 : 760,
    r: [1.7, 30],
    size: [0.08, 0.7],
    seed: 61,
    snow: 0.5,
  });
  strewStones(plot, k.models.boulder, { n: 30, r: [4.5, 60], size: [0.6, 3], seed: 62, snow: 0.6 });
  const lit = { value: 0 };
  const low = { value: 0 };
  const cloth = [
    new THREE.Color(0.75, 0.36, 0.03),
    new THREE.Color(0.72, 0.33, 0.03),
    new THREE.Color(0.62, 0.1, 0.05),
    new THREE.Color(0.7, 0.34, 0.04),
  ];
  const spots: [number, number, number][] = [
    [0, 0, 0.35],
    [6.5, -5.2, 1.9],
    [10.5, 3.6, 0.9],
    [15, -9.5, 2.6],
    [19, 8, 0.2],
    [24, -3, 1.2],
  ];
  spots.forEach(([d, s, turn], i) => {
    const t = tent({
      cloth: cloth[i % 4],
      lit: i === 0 ? lit : i % 2 ? low : null,
      lite: k.lite || i > 2,
    });
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    let y = 1e9;
    for (let a = 0; a < 8; a++)
      y = Math.min(y, plot.at(x + Math.cos(a) * 1.1, z + Math.sin(a) * 1.1));
    t.position.set(x, Math.min(y, plot.at(x, z)) - 0.02, z);
    t.rotation.y = Math.atan2(-ahead.x, -ahead.z) - Math.PI / 2 + turn;
    plot.group.add(t);
  });
  const lamp = new THREE.PointLight(0xffb066, 0, 9, 2);
  lamp.position.copy(ahead).multiplyScalar(-1.7).setY(0.7);
  plot.group.add(lamp);
  // A line of flags over the camp.
  const pole = (d: number, s: number, h: number) =>
    V(
      ahead.x * d + right.x * s,
      plot.at(ahead.x * d + right.x * s, ahead.z * d + right.z * s) + h,
      ahead.z * d + right.z * s,
    );
  hangFlags(
    plot.group,
    [{ from: pole(13, -13, 4.6), to: pole(13, 12, 4.6), sag: 1.1, n: 70, size: 0.3 }],
    { seed: 66, wind: 0.5 },
  )
    .wind.copy(right)
    .multiplyScalar(-0.45);

  // The raven (Virtual Museums of Małopolska, CC0), on a stone by the tent.
  const geo = painted(k.high.raven);
  // (The museum's bird sits on a branch: only the bird is kept.)
  const u = { uClock: air.uClock, uNod: { value: 0 } };
  const rm = new THREE.MeshStandardMaterial({ roughness: 0.42 });
  rm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aCol; uniform float uNod; varying vec3 vCol; varying vec3 vB;",
      )
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = position; vCol = aCol.rgb; vB = position; { float h = smoothstep(0.42, 0.52, position.y); transformed.xz += h * vec2(sin(uNod), cos(uNod) - 1.0) * 0.05; transformed.y -= h * 0.01 * abs(uNod); }",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCol; varying vec3 vB;")
      .replace(
        "#include <color_fragment>",
        "if (vB.y < 0.235) discard;\ndiffuseColor.rgb = mix(vCol * 0.5, vec3(0.012, 0.013, 0.017), 0.55);",
      )
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\n{ float e = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 4.0); reflectedLight.indirectDiffuse += e * vec3(0.05, 0.06, 0.09); }",
      );
  };
  rm.customProgramCacheKey = () => "raven";
  const raven = new THREE.Mesh(geo, rm);
  raven.castShadow = true;
  const stone = V(0, 0, 0).addScaledVector(ahead, -2.5).addScaledVector(right, 1.5);
  const src = parts(k.models.rocks)[0];
  src.geo.computeBoundingBox();
  const bb = src.geo.boundingBox!;
  const size = 0.85 / (bb.max.x - bb.min.x);
  const rock = new THREE.Mesh(
    src.geo
      .translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)
      .scale(size, size, size),
    src.mat.clone(),
  );
  (rock.material as THREE.MeshStandardMaterial).color.setRGB(0.6, 0.63, 0.7);
  rock.position.set(stone.x, plot.at(stone.x, stone.z) - 0.1, stone.z);
  rock.castShadow = rock.receiveShadow = true;
  plot.group.add(rock);
  rock.updateMatrixWorld(true);
  const hit = new THREE.Raycaster(V(stone.x, 9, stone.z), V(0, -1, 0)).intersectObject(rock)[0];
  const k2 = 0.62 / 0.6;
  raven.scale.setScalar(k2);
  raven.position.set(stone.x, (hit?.point.y ?? rock.position.y + 0.5) - 0.245 * k2, stone.z);
  raven.rotation.y = Math.atan2(-ahead.x - right.x, -ahead.z - right.z) - 0.5;
  plot.group.add(raven);
  return {
    group: plot.group,
    update(p, dt, t) {
      // Someone lights a lamp as evening comes.
      const on = smooth((p - 6.42) / 0.1);
      lit.value = 1.9 * on * (0.97 + 0.03 * Math.sin(t * 5));
      low.value = 0.75 * smooth((p - 6.6) / 0.2);
      lamp.intensity = 2.6 * on;
      const h = Math.sin(Math.floor(t * 0.55) * 91.7) * 43758.5;
      u.uNod.value += ((h - Math.floor(h) - 0.5) * 1.5 - u.uNod.value) * Math.min(1, dt * 7);
    },
  };
}

/** Glacier ice: air pressed out of it, so light goes deep in and only blue comes back. */
function iceMaterial(clear: number) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vIce; varying vec3 vIceN;\n#ifdef PAINTED\nattribute vec4 aCol; varying float vPale;\n#endif",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvIce = position;\n#ifdef PAINTED\nvPale = dot(aCol.rgb, vec3(0.33));\n#endif",
      )
      .replace(
        "#include <defaultnormal_vertex>",
        "#include <defaultnormal_vertex>\n#ifdef USE_INSTANCING\nvIceN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);\n#else\nvIceN = normalize(mat3(modelMatrix) * objectNormal);\n#endif",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vIce; varying vec3 vIceN;
#ifdef PAINTED
varying float vPale;
#endif
float iH(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float iN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(iH(i), iH(i + vec3(1,0,0)), f.x), mix(iH(i + vec3(0,1,0)), iH(i + vec3(1,1,0)), f.x), f.y), mix(mix(iH(i + vec3(0,0,1)), iH(i + vec3(1,0,1)), f.x), mix(iH(i + vec3(0,1,1)), iH(i + vec3(1,1,1)), f.x), f.y), f.z); }
/** Fractures inside the ice: flat sheets at a few angles, each only here and there, frosted unevenly. */
float sheet(vec3 p, vec3 n, float f, float s){ float a = dot(p, n) * f + s + 0.10 * iN(p * 1.7 + s); float id = floor(a); float e = abs(fract(a) - 0.5); float here = smoothstep(0.52, 0.66, iN(p * 0.9 + id * 7.3 + s)); return smoothstep(0.022, 0.004, e) * here * (0.35 + 0.65 * iN(p * 9.0 + s)); }
float crack(vec3 p){ return sheet(p, vec3(0.80, 0.42, 0.43), 0.9, 1.3) + sheet(p, vec3(-0.55, 0.25, 0.80), 0.7, 4.1) + sheet(p, vec3(0.18, 0.93, -0.32), 0.6, 7.7) + 0.6 * sheet(p, vec3(-0.70, 0.62, -0.36), 1.7, 2.9); }
float bubble(vec3 p){ vec3 i = floor(p), f = fract(p) - 0.5; float h = iH(i); vec3 o = (vec3(iH(i + 3.1), iH(i + 7.7), iH(i + 1.3)) - 0.5) * 0.6; float r = 0.05 + 0.16 * h * h; return step(0.55, h) * smoothstep(r, r * 0.6, length(f - o)); }`,
      )
      .replace(
        "#include <color_fragment>",
        `vec3 iceIn = vec3(0.0); float iceDeep; float clearIce;
{ vec3 v = normalize(vRel - cameraPosition); vec3 n = normalize(vIceN); vec3 r = refract(v, n, 0.763); float face = max(dot(-v, n), 0.0);
  float rough = iN(vIce * 2.3) * 0.6 + iN(vIce * 6.1) * 0.4; float years = iN(vec3(vIce.x * 0.5, vIce.y * 7.0 + 0.8 * iN(vIce * 0.9), vIce.z * 0.5)); float runs = iN(vec3(vIce.x * 9.0, vIce.y * 0.8, vIce.z * 9.0)); float white = smoothstep(0.35, 0.85, n.y + (rough - 0.5) * 0.7);
  #ifdef PAINTED
  white = max(white, smoothstep(0.42, 0.75, vPale) * 0.75);
  #endif
  float clear = ${clear.toFixed(2)} * (1.0 - white) * smoothstep(0.75, 0.4, iN(vIce * 0.55 + 3.0));
  // Looks into the ice at three depths: what is deeper is bluer and dimmer.
  float in_ = 0.0; for (int i = 0; i < 4; i++) { float d = 0.05 + 0.16 * float(i) * (1.0 + 0.3 * float(i)); vec3 q = vIce + r * d; float k = exp(-d * 2.4); in_ += (crack(q * 1.3) * 0.75 + bubble(q * 13.0) * 0.6 + bubble(q * 29.0 + 4.0) * 0.35) * k; }
  iceDeep = 1.0 - white;
  // Most of an icefall is firn: white, full of air. It is blue only where it is dense: low down, and in
  // broad bands where fresh faces have broken open.
  float dense = smoothstep(0.38, 0.72, iN(vec3(vIce.x * 0.7, vIce.y * 1.9, vIce.z * 0.7) + 5.0) + 0.28 * smoothstep(0.5, -0.5, vIce.y) - 0.10) * iceDeep;
  vec3 blue = mix(vec3(0.50, 0.69, 0.76), vec3(0.20, 0.42, 0.54), smoothstep(0.3, 0.95, face) * (0.35 + 0.65 * iN(vIce * 1.3)));
  vec3 pale = vec3(0.80, 0.86, 0.89); vec3 c = mix(pale, blue, dense * (0.55 + 0.45 * clear)); c = mix(c, vec3(0.88, 0.91, 0.93), white);
  c *= 0.80 + 0.3 * rough; c = mix(c, c * vec3(0.76, 0.80, 0.83), smoothstep(0.55, 0.75, years) * iceDeep * 0.6); c = mix(c, vec3(0.84, 0.88, 0.90), smoothstep(0.62, 0.85, runs) * 0.45 * iceDeep);
  c += vec3(0.75, 0.9, 1.0) * in_ * (0.08 + 0.5 * clear * dense); diffuseColor.rgb = c; clearIce = dense;
  // Light from behind comes through, blue.
  float through = pow(max(dot(v, uSunTo), 0.0), 3.0) * 0.8 + 0.35 * max(0.0, -dot(n, uSunTo)); iceIn = mix(vec3(0.26, 0.36, 0.40), vec3(0.10, 0.31, 0.42), dense) * through * (0.45 + 0.8 * years) * iceDeep * (0.6 + in_ * 0.8) * inSun(vRel); }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(0.72, 0.14, smoothstep(0.1, 0.6, clearIce));",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "{ vec3 q = vIce * 5.0; float e = 0.12; vec3 g = vec3(iN(q + vec3(e, 0, 0)) - iN(q - vec3(e, 0, 0)), iN(q + vec3(0, e, 0)) - iN(q - vec3(0, e, 0)), iN(q + vec3(0, 0, e)) - iN(q - vec3(0, 0, e))); normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz * 0.55); }",
      )
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += iceIn * 1.1;");
  };
  mat.customProgramCacheKey = () => `ice|${clear}`;
  return mat;
}

/** A block of glacier: what is left between many cuts, tall and leaning. */
function serac(seed: number, detail: number) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const r = rng(seed);
  // Mostly upright faces, as ice breaks along crevasses, and a tilted top.
  const cuts = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * 6.283 * 2.6 + r();
    const y = (r() - 0.42) * 0.55;
    return { n: V(Math.cos(a), y, Math.sin(a)).normalize(), d: 0.6 + r() * 0.36 };
  });
  for (let i = 0; i < 4; i++)
    cuts.push({ n: V((r() - 0.5) * 0.9, 1, (r() - 0.5) * 0.9).normalize(), d: 0.78 + r() * 0.3 });
  const P = g.attributes.position as THREE.BufferAttribute;
  const v = V(0, 0, 0);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    let d = 1.5;
    for (const c of cuts) {
      const k = v.dot(c.n);
      if (k > 0.05) d = Math.min(d, c.d / k);
    }
    const w =
      d *
      (1 +
        0.2 * (fbm(v.x * 2.4 + seed, v.y * 2.4 + v.z * 2, 4) - 0.45) +
        0.03 * (noise(v.x * 17 + seed, v.y * 17 + v.z * 9) - 0.5));
    P.setXYZ(i, v.x * w * 0.8, v.y * w * 1.35 + 0.8, v.z * w * 0.8);
  }
  g.computeVertexNormals();
  return g;
}

/** 7: in the Khumbu Icefall, among leaning blocks of ice with the morning sun behind them. */
export function inTheIce(k: UpperKit, bearing: number): Scene {
  const { ahead, right } = compass(bearing);
  // Where the big blocks stand: [ahead, right, size]. Snow has drifted up against each of them.
  const stand: [number, number, number][] = [
    [0.6, 1.5, 1.55],
    [6.5, -5.2, 3.6],
    [7.5, 6.4, 4.2],
    [4.6, 3.6, 0.9],
    [5.4, -2.9, 1.0],
  ];
  const drifts = (a: number, s: number) => {
    let y = 0;
    for (const [d, o, size] of stand) {
      const q = Math.hypot(a - d, s - o) / size;
      y = Math.max(y, 0.3 * size * (1 - ss(0.35, 1.15 + 0.3 * noise(a * 1.3, s * 1.3), q)));
    }
    return y;
  };
  const plot = buildPlot({
    land: k.land,
    R: 70,
    fine: 0.03,
    lite: k.lite,
    shape: flatten((x, z) => {
      const a = x * ahead.x + z * ahead.z;
      const s = x * right.x + z * right.z;
      // Broken steps with a crevasse across them.
      const step = Math.floor((a + 3 * fbm(s * 0.1, 3, 2)) / 5.5);
      const crack =
        Math.exp(-Math.pow((a - 3.4 - 0.5 * Math.sin(s * 0.5) - 0.3 * noise(s, 1)) / 0.42, 4)) * 7;
      return {
        y:
          k.land(x, z) * 0.5 +
          step * 0.9 * ss(4, 9, a) +
          (fbm(x * 0.25, z * 0.25, 4) - 0.45) * 1.5 +
          (fbm(x * 1.4, z * 1.4, 3) - 0.45) * 0.16 +
          drifts(a, s) -
          crack,
        snow: 1,
        plants: 0,
        tone: 0.75,
      };
    }),
  });
  const mat = iceMaterial(1);
  const put = (
    g: THREE.BufferGeometry,
    m: THREE.Material,
    d: number,
    s: number,
    size: number,
    turn: number,
    lean = 0,
    sink = 0.12,
  ) => {
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    const o = new THREE.Mesh(g, m);
    o.scale.set(size, size, size);
    o.position.set(x, plot.at(x, z) - sink * size, z);
    o.rotation.set(lean * 0.6, turn, lean, "YXZ");
    o.castShadow = o.receiveShadow = true;
    plot.group.add(o);
    return o;
  };
  const detail = k.lite ? 14 : 26;
  const blocks = [11, 23, 37, 41].map((s) => serac(s, detail));
  // The clear block beside us, the walls of the way, and the jumble above.
  put(blocks[0], mat, 0.6, 1.5, 1.55, 0.7, 0.1, 0.34);
  put(blocks[1], mat, 6.5, -5.2, 3.6, 2.1, 0.12, 0.36);
  put(blocks[2], mat, 7.5, 6.4, 4.2, 0.4, -0.13, 0.36);
  const r = rng(77);
  for (let i = 0; i < (k.lite ? 26 : 44); i++) {
    const d = 11 + r() * 44;
    const s = (r() * 2 - 1) * (8 + d * 0.6);
    if (Math.abs(s) < 2.4 + d * 0.05) continue;
    put(blocks[i % 4], mat, d, s, 1.6 + r() * 4.2, r() * 6.28, (r() - 0.5) * 0.5);
  }
  // Real ice, scanned: frozen falls of it.
  const pm = iceMaterial(0.55);
  pm.defines = { ...pm.defines, PAINTED: 1 };
  pm.customProgramCacheKey = () => "ice|painted";
  const a = painted(k.high.iceA);
  const b = painted(k.high.iceB);
  put(a, pm, 4.6, 3.6, 0.9, 1.9, 0, 0.32);
  put(b, pm, 5.4, -2.9, 1.0, 0.4, 0, 0.32);
  // What has broken off lies round their feet, half in the snow.
  const crumbs = k.lite ? 60 : 150;
  const small = serac(53, 5);
  const heap = new THREE.InstancedMesh(small, mat, crumbs);
  const c = rng(78);
  const m = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  for (let i = 0; i < crumbs; i++) {
    const [d0, s0, size] = stand[i % 3];
    const w = c() * 6.283;
    const out = size * (0.75 + 0.9 * c() * c());
    const d = d0 + Math.cos(w) * out;
    const s = s0 + Math.sin(w) * out;
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    const big = 0.03 + 0.2 * Math.pow(c(), 3) * Math.min(1.4, size / 2);
    turn.setFromEuler(new THREE.Euler(c() * 6.283, c() * 6.283, c() * 6.283));
    heap.setMatrixAt(
      i,
      m.compose(V(x, plot.at(x, z) + big * 0.15, z), turn, V(big, big * (0.6 + 0.5 * c()), big)),
    );
  }
  heap.castShadow = heap.receiveShadow = true;
  plot.group.add(heap);
  put(a, pm, 12, -7, 1.6, 4.2, 0, 0.1);
  put(b, pm, 14, 6, 1.8, 2.6, 0, 0.1);
  return { group: plot.group };
}

/** Snow carried by the wind: grains that stream over an edge and fall away behind it. */
function spindrift(
  parent: THREE.Object3D,
  o: {
    n: number;
    box: (r: () => number) => [number, number, number];
    wind: THREE.Vector3;
    life: number;
    size: number;
    /** How thick the finest of it hangs in the air. */
    haze?: number;
  },
) {
  const r = rng(303);
  const pos = new Float32Array(o.n * 3);
  const seed = new Float32Array(o.n * 3);
  for (let i = 0; i < o.n; i++) {
    pos.set(o.box(r), i * 3);
    seed.set([r(), r(), r()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
  const u = {
    ...(air as unknown as Record<string, THREE.IUniform>),
    uWind: { value: o.wind.clone() },
    uPx: { value: 900 },
    uLitBy: { value: new THREE.Color(1, 1, 1) },
    uSkyBy: { value: new THREE.Color(0.3, 0.4, 0.6) },
    uBlow: { value: 1 },
  };
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec3 aSeed; uniform vec3 uWind; uniform float uClock, uPx, uBlow; varying float vA; varying vec3 vRel;
        void main(){ float L = ${o.life.toFixed(1)}; float age = fract(uClock / L * (0.8 + 0.4 * aSeed.y) + aSeed.x); float t = age * L; float puff = 0.55 + 0.45 * sin(uClock * 0.9 + position.x * 0.15 + position.z * 0.21);
          vec3 p = position + uWind * t * (0.7 + 0.6 * aSeed.y) + vec3(sin(t * 3.0 + aSeed.z * 20.0), 0.7 * sin(t * 2.3 + aSeed.x * 30.0), cos(t * 2.7 + aSeed.y * 25.0)) * 0.16 * t; p.y += 0.5 * t * aSeed.z - 0.32 * t * t * 0.3;
          vRel = p; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; bool haze = aSeed.z > 0.72; float px = (haze ? 0.55 + 0.5 * age : ${o.size.toFixed(4)}) * uPx / max(-v.z, 0.1); gl_PointSize = clamp(px, 1.2, haze ? 160.0 : 6.0);
          vA = smoothstep(0.0, 0.08, age) * pow(1.0 - age, 1.4) * puff * uBlow * (haze ? ${(o.haze ?? 0.075).toFixed(3)} : 0.7 * min(1.0, px / 1.2)) * smoothstep(0.4, 1.6, -v.z); }`,
      fragmentShader: `varying float vA; varying vec3 vRel; uniform vec3 uLitBy, uSkyBy; ${AIR_GLSL}
        void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = vA * pow(max(0.0, 1.0 - q), 1.5); if (a < 0.003) discard; vec3 v = normalize(vRel - cameraPosition); float s = max(dot(v, uSunTo), 0.0);
          vec3 c = uLitBy * (0.42 + 1.4 * pow(s, 6.0)) * inSun(vRel) + uSkyBy * 0.8; gl_FragColor = vec4(throughAir(c, cameraPosition, vRel), a); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  parent.add(m);
  return u;
}
export type Drift = ReturnType<typeof spindrift>;

/** 8: just under the summit, the west wind builds a lip of snow out over the east face. */
export function cornice(k: UpperKit, bearing: number): Scene & { drift: Drift } {
  const { ahead, right } = compass(bearing);
  const wave = (a: number) => 0.9 * Math.sin(a * 0.13) + 0.45 * Math.sin(a * 0.31 + 1);
  const crest = (a: number) => a * 0.2 + 0.55 * Math.sin(a * 0.17 + 0.6) - 0.2;
  const plot = buildPlot({
    land: k.land,
    R: 62,
    fine: 0.04,
    lite: k.lite,
    shape: (x, z) => {
      const a = x * ahead.x + z * ahead.z;
      const s = x * right.x + z * right.z - wave(a) - 0.4;
      const west = Math.max(0, -s);
      const east = Math.max(0, s);
      // The windward side is packed and rippled (sastrugi); the lee side drops away.
      const ripple =
        (fbm(a * 0.7 + s * 0.35, s * 2.2, 4) - 0.45) *
        0.3 *
        ss(0.2, 2, west) *
        (1 - ss(20, 40, west));
      return {
        y:
          crest(a) -
          0.16 * west -
          0.022 * west * west * (1 - ss(10, 40, west) * 0.6) -
          1.5 * east -
          0.4 * ss(0, 0.6, east) +
          ripple +
          // Below the lip: slabs and runnels where snow has slid away.
          ss(0.8, 3, east) *
            ((fbm(a * 0.45, s * 0.9 + 3, 4) - 0.45) * 0.9 +
              (fbm(a * 2.6, s * 0.7, 3) - 0.45) * 0.16),
        snow: 1 - 0.8 * ss(0.62, 0.72, fbm(x * 0.12 + 1, z * 0.12 + 8, 3)) * ss(7, 12, west),
        plants: 0,
        tone: 0.82,
      };
    },
    focus: [ahead.x * 8, ahead.z * 8],
  });
  // The lip itself: a profile that runs out level, curls over and is hollow beneath.
  const A = k.lite ? 360 : 860;
  const Q = k.lite ? 34 : 52;
  const pos: number[] = [];
  const soil: number[] = [];
  /** How open each point is to the sky: the hollow under the lip is not. */
  const open: number[] = [];
  const thin: number[] = [];
  /** How far down the broken face each point is, metres: the storms lie there in layers. */
  const layer: number[] = [];
  /** The edge, for the ice that hangs from it. */
  const rim: [number, number, number, number][] = [];
  const idx: number[] = [];
  for (let i = 0; i <= A; i++) {
    // (Closer together near the lens.)
    const a = -9 + 62 * Math.pow(i / A, 1.45);
    // Pieces have broken away here and there, and the edge between them is scalloped.
    const gone = ss(0.5, 0.7, noise(a * 0.42 + 7.3, 2.2)) * ss(1, 4, a);
    const scallop = Math.pow(Math.abs(Math.sin(a * 0.95 + 1.6 * fbm(a * 0.3, 9, 3))), 0.7) - 0.6;
    const big =
      (0.8 + 0.7 * fbm(a * 0.16 + 3, 1, 3) + 0.25 * Math.sin(a * 0.5) + 0.2 * scallop) *
        ss(-9, -4, a) *
        (1 - 0.5 * ss(35, 53, a)) *
        (1 - 0.52 * gone) +
      0.1;
    for (let j = 0; j <= Q; j++) {
      const t = j / Q;
      let s: number;
      let y: number;
      if (t < 0.5) {
        const q = t / 0.5;
        s = -1.1 + q * (1.5 + 1.7 * big);
        y = 0.05 + 0.1 * Math.sin(q * Math.PI) * big - 0.32 * big * q * q * q;
      } else {
        // Round the edge and back under, to the ridge below.
        const q = (t - 0.5) / 0.5;
        const c = Math.PI * 0.5 * Math.min(1, q * 3);
        s =
          0.4 +
          1.7 * big +
          0.14 * big * Math.sin(c * 2) -
          (1.35 + 1.6 * big) * Math.pow(Math.max(0, q - 0.16) / 0.84, 0.75);
        y =
          0.05 -
          0.32 * big -
          0.34 * big * (1 - Math.cos(c)) -
          1.9 * Math.pow(q, 1.5) * (0.4 + big * 0.6);
      }
      thin.push(
        ss(0.44, 0.5, t) *
          (1 - ss(0.5, 0.57, t)) *
          Math.min(1, big * 0.8) *
          (0.35 + 1.1 * ss(0.3, 0.7, fbm(a * 0.8 + 11, 2, 3))),
      );
      // On top the wind has cut the snow into ridges that point the way it blows (sastrugi).
      const cut = 1 - Math.abs(2 * fbm(a * 1.9 + s * 0.5, s * 0.42 + 4, 4) - 0.9);
      const fine = noise(a * 9 + s * 2, s * 2.4) - 0.5;
      const top = ss(0, 0.12, t) * (1 - ss(0.4, 0.49, t));
      const under = ss(0.53, 0.6, t);
      const rough =
        (fbm(a * 1.1, s * 1.7 + j * 0.1, 3) - 0.45) * 0.14 +
        top * (0.2 * (cut * cut - 0.55) + 0.022 * fine);
      const down = Math.max(0, -(y + 0.05 + 0.32 * big));
      // The face under the edge: harder and softer storms, one on another, and clean breaks.
      const strata = (noise(down * 11 + 1.4 * noise(a * 0.7, 3), 4.4 + a * 0.09) - 0.5) * 0.17;
      const chips = (fbm(a * 2.3, down * 3.1, 5) - 0.45) * 0.42;
      const at =
        s +
        wave(a) +
        0.4 +
        under * (strata + chips) +
        ss(0.38, 0.47, t) *
          (1 - ss(0.56, 0.66, t)) *
          ((noise(a * 2.3, 5) - 0.5) * 0.24 + (noise(a * 7.1, 8) - 0.5) * 0.09) *
          big;
      pos.push(ahead.x * a + right.x * at, crest(a) + y + rough, ahead.z * a + right.z * at);
      if (j === Math.round(Q * 0.56)) rim.push([a, at, crest(a) + y + rough, big]);
      layer.push(down);
      soil.push(2, 0, 0.85);
      open.push(t < 0.5 ? 1 : 1 - 0.85 * ss(0.5, 0.68, t) * Math.min(1, 0.35 + big * 0.6));
      if (i < A && j < Q) {
        const p = i * (Q + 1) + j;
        idx.push(p, p + 1, p + Q + 1, p + 1, p + Q + 2, p + Q + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSoil", new THREE.Float32BufferAttribute(soil, 3));
  g.setAttribute("aOpen", new THREE.Float32BufferAttribute(open, 1));
  g.setAttribute("aLayer", new THREE.Float32BufferAttribute(layer, 1));
  g.setAttribute("aThin", new THREE.Float32BufferAttribute(thin, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = soilMaterial(new THREE.Color(0.2, 0.17, 0.14));
  mat.side = THREE.DoubleSide;
  const skin = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, renderer) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aOpen, aThin, aLayer; varying float vOpen, vThin, vLayer;",
      )
      .replace(
        "#include <project_vertex>",
        "vOpen = aOpen; vThin = aThin; vLayer = aLayer;\n#include <project_vertex>",
      );
    // What light gets in under the lip has come through snow, so it is blue.
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vOpen, vThin, vLayer; float lay(float y){ float i = floor(y), f = fract(y); return mix(fract(sin(i * 91.7) * 437.5), fract(sin((i + 1.0) * 91.7) * 437.5), smoothstep(0.35, 0.65, f)); }",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "diffuseColor.rgb *= mix(vec3(0.20, 0.33, 0.52), vec3(1.0), vOpen) * (1.0 - smoothstep(0.02, 0.12, vLayer) * 0.6 * lay(vLayer * 9.0 + 1.6 * sin(vLayer * 5.0)) * (0.45 + 0.55 * lay(vLayer * 31.0 + 4.0)) * smoothstep(0.25, 0.6, lay(vRel.x * 0.9 + vRel.z * 1.3 + 0.5 * vLayer)));\n#include <roughnessmap_fragment>",
      )
      // At its edge the lip is thin, and the low sun behind it shines through.
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += vec3(1.0, 0.70, 0.46) * vThin * 0.17;\n#include <emissivemap_fragment>",
      );
    skin.call(mat, sh, renderer);
  };
  mat.customProgramCacheKey = () => "soil|lip";
  const lip = new THREE.Mesh(g, mat);
  lip.castShadow = lip.receiveShadow = true;
  lip.frustumCulled = false;
  plot.group.add(lip);
  // Ice hangs from the edge where the sun has been at it.
  {
    const r = rng(812);
    const n = k.lite ? 90 : 220;
    const cone = new THREE.ConeGeometry(1, 1, 7, 6).translate(0, -0.5, 0).rotateX(Math.PI);
    cone.translate(0, -1, 0);
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const w = 1 + 0.22 * Math.sin(p.getY(i) * 19);
      p.setXYZ(i, p.getX(i) * w, p.getY(i), p.getZ(i) * w);
    }
    cone.computeVertexNormals();
    const ice = new THREE.InstancedMesh(cone, iceMaterial(0.5), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      // In groups, near the lens first.
      const group = Math.floor(i / 9);
      const c = rng(900 + group);
      const j = Math.min(
        rim.length - 1,
        Math.floor((0.14 + 0.6 * Math.pow(c(), 1.3) + 0.02 * (r() - 0.5)) * rim.length),
      );
      const [a, at, y, big] = rim[j];
      const long = (0.1 + 0.55 * Math.pow(r(), 2.2)) * Math.min(1, big);
      const wide = 0.012 + 0.035 * long;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.06, r() * 6.28, (r() - 0.5) * 0.06));
      ice.setMatrixAt(
        i,
        m.compose(
          V(ahead.x * a + right.x * (at - 0.05), y + 0.05, ahead.z * a + right.z * (at - 0.05)),
          q,
          V(wide, long, wide),
        ),
      );
    }
    ice.castShadow = true;
    plot.group.add(ice);
  }
  strewStones(plot, k.models.boulder, {
    n: 16,
    r: [8, 40],
    size: [0.6, 2.6],
    seed: 81,
    snow: 1,
    keep: (x, z) => x * right.x + z * right.z < -6,
  });
  const drift = spindrift(plot.group, {
    n: k.lite ? 2600 : 7000,
    box: (r) => {
      const a = -6 + r() * 56;
      const s = wave(a) + 0.4 + (r() * 2.4 - 1.4);
      return [ahead.x * a + right.x * s, crest(a) + 0.08 + r() * 0.25, ahead.z * a + right.z * s];
    },
    wind: right.clone().multiplyScalar(4.2).addScaledVector(ahead, 0.7).setY(0.5),
    life: 2.6,
    size: 0.02,
    haze: 0.12,
  });
  return { group: plot.group, drift };
}

/** 9: the South Col before dawn. Climbers' lamps on the true way up: the face, the ridge, the summit. */
export function southCol(
  k: UpperKit,
  bearing: number,
  here: { e: number; n: number },
): Scene & { drift: Drift } {
  const { ahead, right } = compass(bearing);
  const plot = buildPlot({
    land: k.land,
    R: 80,
    fine: 0.04,
    lite: k.lite,
    shape: flatten((x, z) => ({
      y:
        k.land(x, z) * 0.8 +
        (fbm(x * 0.12, z * 0.12, 3) - 0.45) * 1.4 +
        (fbm(x * 0.8 + 3, z * 1.6, 4) - 0.45) * 0.26,
      snow: ss(0.34, 0.55, fbm(x * 0.17 + 5, z * 0.17, 3)),
      plants: 0,
      tone: 0.7,
    })),
  });
  strewStones(plot, k.models.stones, {
    n: k.lite ? 90 : 220,
    r: [2, 30],
    size: [0.12, 0.6],
    seed: 91,
    snow: 0.8,
  });
  strewStones(plot, k.models.boulder, { n: 18, r: [6, 50], size: [0.4, 1.8], seed: 92, snow: 0.8 });
  const glow = { value: 0.5 };
  [
    [3.5, 3.4, 0.4, 0],
    [6.8, 5.6, 1.4, 2],
    [8.5, -7.5, 2.2, 1],
  ].forEach(([d, s, turn, c]) => {
    const t = tent({
      cloth: [
        new THREE.Color(0.75, 0.36, 0.03),
        new THREE.Color(0.7, 0.34, 0.04),
        new THREE.Color(0.62, 0.1, 0.05),
      ][c],
      lit: c === 0 ? glow : null,
      lite: k.lite,
    });
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    t.position.set(x, plot.at(x, z) - 0.06, z);
    t.rotation.y = turn;
    plot.group.add(t);
  });
  // The way: from the col up the triangular face to the Balcony, along the ridge, over the South Summit.
  const way = [
    [470, -1450],
    [430, -1180],
    [440, -980],
    [420, -800],
    [330, -640],
    [210, -500],
    [90, -390],
    [8, -292],
    [20, -160],
    [35, -40],
    [48, 100],
  ].map(([e, n]) => {
    const x = e - here.e;
    const z = here.n - n;
    return V(x, k.land(x, z) + 14, z);
  });
  const path = new THREE.CatmullRomCurve3(way);
  const n = 34;
  const r = rng(909);
  const at = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  const start = Array.from(
    { length: n },
    (_, i) => 0.05 + 0.47 * Math.pow((i + r() * 0.8) / n, 0.9),
  );
  for (let i = 0; i < n; i++) seed[i] = r();
  const lg = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(at, 3);
  pa.setUsage(THREE.DynamicDrawUsage);
  lg.setAttribute("position", pa);
  lg.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const u = { uClock: air.uClock, uWhite: air.uWhite, uPx: { value: 1 }, uOn: { value: 1 } };
  const lamps = new THREE.Points(
    lg,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uClock, uPx, uWhite; varying float vF; varying float vSee; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.0); vSee = exp(-uWhite * min(-v.z, 420.0)); gl_Position = projectionMatrix * v; vF = 0.62 + 0.38 * sin(uClock * (0.7 + aSeed) + aSeed * 40.0) * sin(uClock * 0.43 + aSeed * 11.0); gl_PointSize = (3.5 + 4.0 * vF) * uPx; }`,
      fragmentShader: `varying float vF; varying float vSee; uniform float uOn; void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - q), 3.0); gl_FragColor = vec4(vec3(1.0, 0.9, 0.72) * (a * 1.6 + pow(a, 8.0) * 6.0) * vF * uOn * vSee, 1.0); }`,
    }),
  );
  lamps.frustumCulled = false;
  lamps.renderOrder = 6;
  plot.group.add(lamps);
  const drift = spindrift(plot.group, {
    n: k.lite ? 1200 : 3000,
    box: (q) => {
      const x = (q() * 2 - 1) * 26;
      const z = (q() * 2 - 1) * 26;
      return [x, plot.at(x, z) + 0.05 + q() * 0.3, z];
    },
    wind: V(3.6, 0.1, 0.8),
    life: 3,
    size: 0.009,
  });
  const v = V(0, 0, 0);
  return {
    group: plot.group,
    drift,
    update(p, _dt, t) {
      for (let i = 0; i < n; i++) {
        path.getPoint(Math.min(0.99, start[i] + 0.1 * (p - 9.2) + t * 0.00025), v);
        at.set([v.x, v.y, v.z], i * 3);
      }
      pa.needsUpdate = true;
      u.uOn.value = 1 - 0.55 * smooth((p - 9.7) / 0.4);
    },
  };
}

/** 10: the summit: a small dome of trodden snow, a bundle of prayer flags, and the sun. */
export function summit(k: UpperKit, bearing: number): Scene & { drift: Drift } {
  const { ahead, right } = compass(bearing);
  const plot = buildPlot({
    land: k.land,
    R: 46,
    fine: 0.02,
    lite: k.lite,
    shape: (x, z, r) => ({
      y:
        -0.02 * r * r * (1 - ss(8, 26, r) * 0.7) +
        (fbm(x * 0.5, z * 0.5, 4) - 0.45) * 0.32 +
        (fbm(x * 2.4, z * 2.4, 3) - 0.45) * 0.1 * (1 - ss(6, 14, r)),
      snow: 1,
      plants: 0,
      tone: 0.8,
    }),
  });
  const y = (x: number, z: number) => plot.at(x, z);
  const at = (d: number, s: number, h: number) => {
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    return V(x, y(x, z) + h, z);
  };
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.022, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.5, metalness: 0.6 }),
  );
  pole.position.copy(at(0.6, 1.5, 0.6));
  pole.rotation.z = 0.12;
  pole.castShadow = true;
  plot.group.add(pole);
  const top = pole.position.clone().add(V(-0.08, 0.7, 0));
  const lines = [
    { from: top, to: at(-1.6, 3.1, 0.05), sag: 0.12, n: 9, size: 0.26 },
    { from: top.clone().add(V(0, -0.12, 0)), to: at(3.4, 2.6, 0.05), sag: 0.15, n: 11, size: 0.26 },
    { from: top.clone().add(V(0, -0.2, 0)), to: at(1.9, -0.7, 0.04), sag: 0.1, n: 9, size: 0.26 },
    { from: top.clone().add(V(0, -0.3, 0)), to: at(-0.9, 0.2, 0.04), sag: 0.08, n: 7, size: 0.26 },
    ...Array.from({ length: 6 }, (_, i) => ({
      from: at(0.6 + 0.35 * Math.cos(i * 1.7), 1.5 + 0.4 * Math.sin(i * 1.7), 0.16 + 0.05 * i),
      to: at(0.6 + 1.0 * Math.cos(i * 1.1 + 1), 1.5 + 0.9 * Math.sin(i * 1.1 + 1), 0.05),
      sag: 0.03,
      n: 5,
      size: 0.24,
    })),
  ];
  hangFlags(plot.group, lines, { seed: 101, wind: 0.85, worn: 0.5 })
    .wind.copy(right)
    .multiplyScalar(0.8)
    .addScaledVector(ahead, 0.35)
    .setY(0.04);
  const drift = spindrift(plot.group, {
    n: k.lite ? 1600 : 4200,
    box: (r) => {
      const a = r() * 6.283;
      const d = 2 + r() * 14;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      return [x, y(x, z) + 0.04 + r() * 0.15, z];
    },
    wind: right.clone().multiplyScalar(3).addScaledVector(ahead, 1.4).setY(0.25),
    life: 2.6,
    size: 0.009,
  });
  return { group: plot.group, drift };
}
