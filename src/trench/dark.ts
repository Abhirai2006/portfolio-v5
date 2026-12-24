/**
 * The twilight zone (V98).
 *   lanterns   03: lanternfish, among the commonest backboned animals on Earth, with rows of small lights
 *              along the belly. The fish is modelled here: a blunt head, a very large eye, a slim tail
 *   string     04: a siphonophore. It looks like one animal and is a colony of many, each with one job.
 *              The near one is Nanomia, scanned alive by MBARI (CC BY); behind it a long one hangs, lit
 *   whale      a sperm whale, hunting, on the way from 04 to 05: they dive this deep and deeper
 *   glass      05: Cystisoma, an amphipod as clear as glass, scanned by MBARI (CC BY)
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, smooth } from "@/forest/physics";
import { parts } from "@/lib/parts";
import { eachMat, glass, hold, inDepth, play, V } from "./animals";
import { stand } from "./dive";
import { SWIM_GLSL, shoalOf } from "./swim";
import { sea } from "./sea";

/** A lanternfish one unit long, head at +x. `aPart`: 0 skin, 1 fin, 2 eye. */
function lanternfish() {
  const curve = (k: [number, number][]) => (s: number) => {
    for (let i = 1; i < k.length; i++)
      if (s <= k[i][0]) {
        const u = (s - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        const e = u * u * (3 - 2 * u);
        return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * e;
      }
    return k[k.length - 1][1];
  };
  // (Half heights above and below the middle line, and half widths, from the nose to the tail's root.)
  const top = curve([
    [0, 0.012],
    [0.05, 0.062],
    [0.14, 0.098],
    [0.3, 0.112],
    [0.55, 0.086],
    [0.78, 0.045],
    [0.86, 0.034],
  ]);
  const low = curve([
    [0, 0.02],
    [0.06, 0.07],
    [0.16, 0.1],
    [0.32, 0.112],
    [0.55, 0.085],
    [0.78, 0.04],
    [0.86, 0.034],
  ]);
  const wide = curve([
    [0, 0.014],
    [0.05, 0.045],
    [0.14, 0.066],
    [0.3, 0.062],
    [0.55, 0.04],
    [0.78, 0.018],
    [0.86, 0.012],
  ]);
  const pos: number[] = [];
  const idx: number[] = [];
  const R = 26;
  const N = 34;
  for (let i = 0; i <= N; i++) {
    const s = 0.86 * Math.pow(i / N, 1.25);
    for (let j = 0; j < R; j++) {
      const a = (j / R) * Math.PI * 2;
      const y = Math.cos(a);
      const z = Math.sin(a);
      pos.push(
        0.5 - s,
        y * (y > 0 ? top(s) : low(s)),
        Math.sign(z) * Math.pow(Math.abs(z), 0.9) * wide(s),
      );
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
    return g;
  };
  const skin = new THREE.BufferGeometry();
  skin.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  skin.setIndex(idx);
  skin.computeVertexNormals();
  const fin = (pts: [number, number][], z = 0, tilt = 0) => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const g = new THREE.ShapeGeometry(s, 4);
    if (tilt) g.rotateX(tilt);
    g.translate(0, 0, z);
    return tag(g, 1);
  };
  const eye = (z: number) =>
    tag(new THREE.SphereGeometry(0.037, 18, 14).scale(1, 1, 0.55).translate(0.408, 0.022, z), 2);
  const list = [
    tag(skin, 0),
    // The tail, forked; the back fin; the fin under the tail; the two at the breast.
    fin([
      [-0.35, 0.03],
      [-0.42, 0.085],
      [-0.5, 0.115],
      [-0.455, 0.035],
      [-0.44, 0],
      [-0.455, -0.035],
      [-0.5, -0.115],
      [-0.42, -0.085],
      [-0.35, -0.03],
    ]),
    fin([
      [0.13, 0.1],
      [0.06, 0.2],
      [-0.02, 0.165],
      [-0.09, 0.085],
    ]),
    fin([
      [-0.02, -0.09],
      [-0.07, -0.165],
      [-0.16, -0.12],
      [-0.25, -0.045],
    ]),
    fin([
      [-0.24, 0.042],
      [-0.3, 0.075],
      [-0.3, 0.035],
    ]),
    fin(
      [
        [0.25, -0.03],
        [0.1, -0.05],
        [0.06, -0.085],
        [0.2, -0.06],
      ],
      0.062,
      0.5,
    ),
    fin(
      [
        [0.25, -0.03],
        [0.1, -0.05],
        [0.06, -0.085],
        [0.2, -0.06],
      ],
      -0.062,
      -0.5,
    ),
    eye(0.052),
    eye(-0.052),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const g = mergeGeometries(list)!;
  return g;
}

export function buildLanterns(scene: THREE.Scene, lite: boolean) {
  const place = stand(3);
  scene.add(place);
  const L = 0.13;
  const geo = lanternfish().scale(L, L, L);
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.34,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = sea.uSeaTime;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute float aSwim, aPart; varying vec3 vBody; varying float vPart; varying float vId; varying float vFar; ${SWIM_GLSL}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>\nvec3 bent = position; swim(bent, objectNormal, ${L.toFixed(3)}, 0.07, aSwim);`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = bent; vBody = position / ${L.toFixed(3)}; vPart = aPart; vId = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].y * 3.17); vFar = length((modelViewMatrix * instanceMatrix[3]).xyz);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vBody; varying float vPart, vId, vFar; uniform float uClock;
float dots(vec2 p, float n, float y, float r){ vec2 q = vec2((fract(p.x * n) - 0.5) / n, p.y - y); return smoothstep(r, r * 0.35, length(q)); }`,
      )
      .replace(
        "#include <color_fragment>",
        `{ float up = smoothstep(-0.05, 0.075, vBody.y); vec3 skin = mix(vec3(0.42, 0.50, 0.56), vec3(0.035, 0.05, 0.075), up);
  // Large scales, each with a bright edge; the back is nearly black, the flank a mirror.
  vec2 sc = vec2(vBody.x * 34.0, vBody.y * 34.0); sc.x += 0.5 * mod(floor(sc.y), 2.0); float edge = length(fract(sc) - vec2(0.35, 0.5)); skin *= 0.72 + 0.6 * smoothstep(0.25, 0.62, edge);
  skin = mix(skin, vec3(0.10, 0.075, 0.07), smoothstep(0.30, 0.40, vBody.x) * 0.7);
  vec3 eye = mix(vec3(0.30, 0.55, 0.62), vec3(0.004), smoothstep(0.026, 0.021, length(vBody.xy - vec2(0.412, 0.022))));
  diffuseColor.rgb = vPart < 0.5 ? skin : vPart < 1.5 ? vec3(0.16, 0.17, 0.19) : eye; }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `if (vPart < 0.5) { vec2 p = vBody.xy; float on = step(-0.34, p.x) * step(p.x, 0.36); float w = 1.0 + clamp((vFar - 1.0) * 0.55, 0.0, 2.2);
  float l = dots(p, 17.0, -0.082 + 0.05 * smoothstep(0.0, -0.34, p.x), 0.0105 * w) + dots(p + vec2(0.02, 0.0), 6.0, -0.045 + 0.02 * smoothstep(0.0, -0.3, p.x), 0.009 * w) + 0.8 * dots(p + vec2(0.07, 0.0), 3.0, -0.012, 0.008 * w);
  float beat = 0.55 + 0.45 * sin(uClock * (0.7 + vId) + vId * 40.0); totalEmissiveRadiance += vec3(0.16, 0.62, 1.0) * l * on * (1.6 + 2.6 * beat); }`,
      );
  };
  mat.customProgramCacheKey = () => "lanternfish";
  const n = lite ? 110 : 260;
  const s = shoalOf(place, geo, mat, n);
  const r = rng(520);
  // A loose, slanting river of fish, going by from right to left and a little up.
  const f = Array.from({ length: n }, (_, i) => ({
    a: r(),
    y: (r() + r() + r() - 1.5) * 1.1,
    z: -1.25 - Math.pow(r(), 1.15) * 4.2,
    size: 0.8 + r() * 0.45,
    v: 0.9 + r() * 0.22,
    ph: r() * 6.283,
    near: i < 10,
  }));
  const at = V(0, 0, 0);
  const dir = V(0, 0, 0);
  // The one that leaves: out of the river, towards us, across the lens and off to the right, alone.
  const way = new THREE.CatmullRomCurve3(
    (
      [
        [1.7, 0.35, -2.6],
        [1.05, 0.24, -1.9],
        [0.62, 0.1, -1.1],
        [0.34, 0.03, -0.72],
        [0.15, 0.0, -0.66],
        [-0.06, 0.03, -0.9],
        [0.3, 0.4, -1.9],
        [1.6, 1.3, -2.8],
      ] as const
    ).map(([x, y, z]) => V(x, y, z)),
  );
  let run = 0;
  return {
    update(p: number, dt: number) {
      place.visible = p > 2.7 && p < 4.32;
      if (!place.visible) return;
      run += dt * 0.055;
      const go =
        0.5 * smooth((p - 3.3) / 0.3) +
        0.07 * smooth((p - 3.6) / 0.42) +
        0.43 * smooth((p - 3.97) / 0.34);
      f.forEach((k, i) => {
        if (i === 0) {
          way.getPoint(go, at);
          way.getTangent(go, dir);
          at.y += 0.006 * Math.sin(run * 40);
          s.put(0, dir, at, 1.25, dt * 9, 0);
          return;
        }
        const u = (k.a + run * k.v) % 1;
        const x = 5.4 - u * 10.8;
        const bend = Math.sin(u * 5 + k.ph * 0.15);
        at.set(x, k.y + 0.55 * bend + u * 0.9 - 0.1, k.z + 0.5 * Math.cos(u * 4 + k.ph));
        dir
          .set(-10.8, 0.55 * 5 * Math.cos(u * 5 + k.ph * 0.15) + 0.9, -2 * Math.sin(u * 4 + k.ph))
          .normalize();
        s.put(i, dir, at, k.size, dt * 11 * k.v, 0.1 * bend);
      });
      s.done();
    },
  };
}

export function buildString(scene: THREE.Scene, file: GLTF, lite: boolean) {
  const place = stand(4);
  scene.add(place);
  // The scanned one: the float on top, the swimming bells, and the long stem of feeders below.
  const holder = new THREE.Group();
  const all = parts(file);
  const box = new THREE.Box3();
  for (const p of all) {
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox!);
  }
  const c = box.getCenter(V(0, 0, 0));
  const size = box.getSize(V(0, 0, 0));
  const k = 0.52 / size.y;
  for (const p of all) {
    if (/Cube/.test(p.mat.name)) continue;
    p.geo.translate(-c.x, -c.y, -c.z).scale(k, k, k);
    const float = /pneumato/.test(p.mat.name);
    const stem = /siphosome/.test(p.mat.name);
    const m = new THREE.Mesh(
      p.geo,
      glass({
        thick: float ? 0.42 : stem ? 0.3 : 0.045,
        rim: stem ? 0.75 : 0.6,
        tint: float ? [1, 0.42, 0.3] : stem ? [1, 0.62, 0.42] : [0.72, 0.88, 1],
        own: stem ? [0.05, 0.16, 0.22] : [0.02, 0.07, 0.12],
        uniforms: { uClock: sea.uSeaTime },
        // (The stem sways; the bells squeeze one after another.)
        bend: `{ float d = clamp((0.02 - p.y) / 0.28, 0.0, 1.0); p.x += 0.035 * d * d * sin(uClock * 0.5 + p.y * 9.0); p.z += 0.03 * d * d * cos(uClock * 0.43 + p.y * 7.0);
          float b = smoothstep(-0.02, 0.04, p.y); float q = pow(0.5 + 0.5 * sin(uClock * 1.9 + p.y * 34.0), 3.0); p.xz *= 1.0 - 0.09 * b * q; }`,
      }),
    );
    m.renderOrder = stem ? 5 : 6;
    m.frustumCulled = false;
    holder.add(inDepth(m));
  }
  place.add(holder);

  // Behind it, a colony many metres long, hung in a spiral to fish, its light running along it.
  const n = lite ? 1300 : 3400;
  const r = rng(61);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const turns = u * 17 + 0.6;
    const wide = 0.5 + u * 3.6;
    const thread = i % 3 === 0 ? 0.8 * Math.pow(r(), 1.5) : 0;
    pos.set(
      [
        Math.cos(turns) * wide + (r() - 0.5) * 0.03,
        1.9 - u * 2.6 + 0.16 * Math.sin(turns * 2.3) - thread + (r() - 0.5) * 0.03,
        Math.sin(turns) * wide * 0.7 + (r() - 0.5) * 0.03,
      ],
      i * 3,
    );
    seed.set([r(), u], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 2));
  const u = { uOn: { value: 1 }, uClock: sea.uSeaTime, uPx: { value: 900 } };
  const string = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "attribute vec2 aSeed; uniform float uClock, uPx; varying float vA; varying float vS; void main(){ vec3 p = position; float a = uClock * 0.03; p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz; p.y += 0.05 * sin(uClock * 0.4 + aSeed.y * 30.0); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float s = (0.007 + 0.014 * aSeed.x * aSeed.x) * uPx / max(-v.z, 0.2); gl_PointSize = clamp(s, 1.6, 26.0); float wave = pow(0.5 + 0.5 * sin(aSeed.y * 42.0 - uClock * 1.1), 6.0); vA = (0.16 + 0.95 * wave) * min(1.0, s / 1.6) * exp(v.z * 0.07); vS = aSeed.x; }",
      fragmentShader:
        "varying float vA; varying float vS; uniform float uOn; void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - q), 2.0); gl_FragColor = vec4(mix(vec3(0.10, 0.42, 1.0), vec3(0.5, 0.85, 1.0), vS) * a * vA * 1.5 * uOn, 1.0); }",
    }),
  );
  string.position.set(0.9, 0.4, -5.6);
  string.frustumCulled = false;
  string.renderOrder = 8;
  place.add(string);
  return {
    update(p: number, t: number, px: number) {
      place.visible = p > 3.75 && p < 5.35;
      if (!place.visible) return;
      u.uPx.value = px;
      u.uOn.value = smooth((p - 3.8) / 0.4) * (1 - smooth((p - 5.05) / 0.2));
      holder.position.set(
        0.17 + 0.012 * Math.sin(t * 0.23),
        0.02 + 0.012 * Math.sin(t * 0.31),
        -0.84,
      );
      holder.rotation.set(0.1, 0.4 + t * 0.05, -0.28 + 0.05 * Math.sin(t * 0.2));
    },
  };
}

/** Out of the dark, over us and gone: sixteen metres of whale, seen by what little light there is. */
export function buildSperm(scene: THREE.Scene, file: GLTF) {
  const whale = hold(file.scene, 14);
  eachMat(whale, (mat) => {
    mat.roughness = 0.75;
    mat.color.setRGB(0.55, 0.6, 0.66);
  });
  scene.add(whale);
  const mixer = play(file);
  const light = new THREE.SpotLight(0x9cc8ff, 0, 34, 0.9, 1, 1.1);
  scene.add(light, light.target);
  return {
    update(p: number, dt: number, t: number) {
      const u = (p - 5.2) / 0.2;
      whale.visible = u > -1 && u < 1;
      light.intensity = whale.visible ? 90 * (1 - u * u) : 0;
      if (!whale.visible) return;
      mixer.update(dt * 0.6);
      const q = u + (t % 1000) * 0.002;
      whale.position.set(-2 + q * 13, -160.5 - 2.2 * q, -9.5 + 1.6 * q * q);
      whale.rotation.set(0.1, Math.PI / 2 + 0.1 * q, 0.06, "YXZ");
      light.position.set(whale.position.x + 3, whale.position.y + 7.5, whale.position.z + 8);
      light.target.position.copy(whale.position);
    },
  };
}

export function buildGlass(scene: THREE.Scene, file: GLTF) {
  const place = stand(5);
  scene.add(place);
  const all = parts(file);
  const box = new THREE.Box3();
  for (const p of all) {
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox!);
  }
  const c = box.getCenter(V(0, 0, 0));
  const k = 0.145 / box.getSize(V(0, 0, 0)).x;
  const body = new THREE.Group();
  for (const p of all) {
    const name = p.mat.name;
    if (/Cube/.test(name)) continue;
    p.geo.translate(-c.x, -c.y, -c.z).scale(k, k, k);
    const eyes = /eyes/.test(name);
    const gut = /gut|cecum/.test(name);
    const m = new THREE.Mesh(
      p.geo,
      glass({
        thick: eyes ? 0.1 : gut ? 0.16 : 0.004,
        rim: eyes ? 0.4 : gut ? 0.25 : 0.13,
        tint: eyes ? [1, 0.55, 0.32] : gut ? [1, 0.8, 0.45] : [0.75, 0.9, 1],
        own: [0.006, 0.018, 0.03],
        uniforms: { uClock: sea.uSeaTime },
        // (Its small swimming legs beat; the long ones trail.)
        bend: "{ float low = smoothstep(-0.005, -0.05, p.y); p.x += 0.006 * low * sin(uClock * 2.4 + p.x * 70.0); p.y += 0.002 * low * sin(uClock * 2.4 + p.x * 70.0 + 1.2); }",
      }),
    );
    m.renderOrder = eyes || gut ? 5 : 6;
    m.frustumCulled = false;
    body.add(inDepth(m));
  }
  const second = body.clone(true);
  place.add(body, second);
  return {
    update(p: number, t: number) {
      place.visible = p > 4.8 && p < 6.35;
      if (!place.visible) return;
      body.position.set(0.07 + 0.004 * Math.sin(t * 0.4), 0.008 * Math.sin(t * 0.33), -0.37);
      body.rotation.set(
        0.08 * Math.sin(t * 0.3),
        0.5 + 0.12 * Math.sin(t * 0.17),
        0.12 * Math.sin(t * 0.23),
      );
      second.position.set(-0.2 + 0.01 * Math.sin(t * 0.21), 0.2 + 0.01 * Math.sin(t * 0.29), -1.05);
      second.rotation.set(0.1, 3.6 + 0.1 * Math.sin(t * 0.13), -0.3);
    },
  };
}
