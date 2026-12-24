/**
 * From a thousand metres to two thousand (V98).
 *   house    06: a glass sponge, Venus' flower basket: a tower woven of glass threads. A pair of shrimp move
 *            in when small and grow until they cannot leave: it is their house for life. The tower is modelled
 *            here, thread by thread; the rock with its sponges is a scan of the sea floor by MBARI (CC BY)
 *   passers  a goblin shark, a gulper eel and a dumbo octopus, each met once on the way down
 *   lamp     07: an anglerfish and the light it carries; comb jellies in the dark round it
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { smooth } from "@/forest/physics";
import { fbm, noise } from "@/lib/noise";
import { parts } from "@/lib/parts";
import { eachMat, hold, play, shape, V } from "./animals";
import { stand } from "./dive";
import { buildFloor, type Skin } from "./floor";
import { sea } from "./sea";

/**
 * Venus' flower basket, thread by thread: upright strands, rings, and two sets of slanting ones that brace
 * every other square of the net; low ridges winding round the outside; a sieve over the top; and the tuft of
 * glass hair that holds it in the mud.
 */
function glassTower(T: number, lite: boolean) {
  // The wall: narrow at the foot, swelling, a little curved as they grow.
  const R = (v: number) =>
    T * (0.045 + 0.082 * Math.pow(smooth(v / 0.75), 0.8) - 0.014 * smooth((v - 0.82) / 0.18));
  const on = (v: number, a: number, out = 0) => {
    const r = R(v) + out;
    return V(Math.cos(a) * r + T * 0.07 * v * v, v * T, Math.sin(a) * r);
  };
  const all: THREE.BufferGeometry[] = [];
  const thread = (pts: THREE.Vector3[], r: number, closed = false, sides = 5) =>
    all.push(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts, closed),
        Math.max(8, Math.round(pts.length * 1.6)),
        r,
        sides,
        closed,
      ),
    );
  const n = lite ? 22 : 30;
  const m = lite ? 34 : 48;
  const thin = T * 0.0021;
  const steps = 22;
  const range = (k: number, f: (u: number) => THREE.Vector3) =>
    Array.from({ length: k + 1 }, (_, i) => f(i / k));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    thread(
      range(steps, (v) => on(v, a)),
      thin * 1.25,
    );
    if (i % 2 === 0) {
      thread(
        range(steps, (v) => on(v, a + v * 2.6)),
        thin,
      );
      thread(
        range(steps, (v) => on(v, a - v * 2.6)),
        thin,
      );
    }
  }
  for (let j = 1; j <= m; j++) {
    const v = j / m;
    thread(
      range(23, (u) => on(v, u * Math.PI * 2 * (23 / 24))).slice(0, 24),
      thin * (j === m ? 2.4 : 1.1),
      true,
    );
  }
  // The ridges.
  for (let k = 0; k < 4; k++)
    for (const s of [1, -1])
      thread(
        range(30, (u) =>
          on(
            0.24 + 0.74 * u,
            (k / 4) * 6.283 + s * u * 3.4,
            T * (0.007 + 0.004 * Math.sin(u * 40 + k)),
          ),
        ),
        T * 0.0045,
        false,
        6,
      );
  // The sieve on top: a low dome of net.
  const top = on(1, 0).add(on(1, Math.PI)).multiplyScalar(0.5);
  const rim = R(1);
  for (let i = -5; i <= 5; i++) {
    const d = (i / 6) * rim;
    const w = Math.sqrt(rim * rim - d * d);
    const arc = (u: number, turn: boolean) => {
      const x = (u * 2 - 1) * w;
      const y = 0.4 * (rim - (x * x + d * d) / rim);
      return turn ? V(top.x + d, top.y + y, x) : V(top.x + x, top.y + y, d);
    };
    thread(
      range(8, (u) => arc(u, true)),
      thin * 1.3,
    );
    thread(
      range(8, (u) => arc(u, false)),
      thin * 1.3,
    );
  }
  // The hair at its foot.
  for (let i = 0; i < (lite ? 40 : 90); i++) {
    const a = i * 2.4;
    const r = T * 0.045 * Math.sqrt((i % 17) / 17);
    thread(
      range(5, (u) =>
        V(Math.cos(a) * r * (1 + u * 1.6), T * (0.03 - 0.12 * u), Math.sin(a) * r * (1 + u * 1.6)),
      ),
      thin * 0.7,
      false,
      3,
    );
  }
  for (const g of all) g.deleteAttribute("uv");
  return mergeGeometries(all)!;
}

export function buildHouse(
  scene: THREE.Scene,
  f: { colony: GLTF; shrimp: GLTF },
  skin: Skin,
  lite: boolean,
) {
  const place = stand(6);
  scene.add(place);
  const y0 = -0.52;
  const at = (x: number, z: number) =>
    y0 +
    (fbm(x * 0.7 + 3, z * 0.7, 3) - 0.45) * 0.34 +
    (fbm(x * 4, z * 4, 3) - 0.45) * 0.035 +
    (noise(x * 34, z * 34) - 0.5) * 0.004 -
    0.05 * smooth((0.95 - Math.hypot(x - 0.95, z + 2.3)) / 0.35);
  buildFloor(place, skin, {
    R: 14,
    focus: [0.25, -1.1],
    fine: 0.006,
    lite,
    height: at,
    seed: 1,
    edge: (x) => 0.75 + 0.35 * Math.sin(x * 0.8 + 1) + 0.9 * (fbm(x * 0.6 + 2, 3, 3) - 0.45),
    mud: new THREE.Color(0.46, 0.42, 0.34),
  });
  const rock = f.colony.scene;
  const r = hold(rock, 1.55, 0.6, true);
  eachMat(r, (mat) => {
    mat.roughness = 0.95;
    // (The robot's lamps were blue-green: give the colours back their red.)
    mat.color.setRGB(1.35, 1.1, 0.95);
  });
  r.position.set(0.95, y0 - 0.2, -2.35);
  place.add(r);

  const T = 0.34;
  const weave = glassTower(T, lite);
  const uGlow = { value: 0 };
  const glassy = new THREE.MeshPhysicalMaterial({
    color: 0xdfeaf0,
    roughness: 0.18,
    transparent: true,
    opacity: 0.93,
  });
  glassy.onBeforeCompile = (sh) => {
    sh.uniforms.uThread = uGlow;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vUp;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvUp = position.y / ${T.toFixed(3)};`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uThread; varying float vUp;")
      .replace(
        "#include <emissivemap_fragment>",
        // Glass threads lead light along themselves, so the whole tower shines a little when it is lit.
        "{ float e = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.4); totalEmissiveRadiance += vec3(0.62, 0.84, 0.95) * uThread * (0.035 + 0.30 * e) * (0.55 + 0.6 * smoothstep(0.0, 1.0, vUp)); }",
      );
  };
  glassy.customProgramCacheKey = () => "euplectella";
  const tower = new THREE.Group();
  const sponge = new THREE.Mesh(weave, glassy);
  sponge.castShadow = true;
  sponge.frustumCulled = false;
  tower.add(sponge);
  // The pair inside.
  const pink = parts(f.shrimp)[0].geo;
  pink.computeBoundingBox();
  const pb = pink.boundingBox!;
  const pc = pb.getCenter(V(0, 0, 0));
  const long = pb.max.y - pb.min.y;
  pink.translate(-pc.x, -pc.y, -pc.z).scale(0.026 / long, 0.026 / long, 0.026 / long);
  const shell = new THREE.MeshStandardMaterial({
    color: 0xffb7a0,
    roughness: 0.4,
    transparent: true,
    opacity: 0.85,
  });
  const pair = [0, 1].map(() => {
    const m = new THREE.Mesh(pink, shell);
    m.frustumCulled = false;
    tower.add(m);
    return m;
  });
  tower.position.set(0.16, at(0.16, -1.02) - 0.034, -1.02);
  tower.rotation.y = 0.5;
  place.add(tower);
  // Two more, further off.
  for (const [x, z, s, turn] of [
    [0.36, -1.42, 0.8, 2.1],
    [-0.12, -1.75, 1.05, 4],
    [0.5, -2.3, 1.15, 1],
  ]) {
    const m = new THREE.Mesh(weave, glassy);
    m.position.set(x, at(x, z) - 0.02, z);
    m.scale.setScalar(s);
    m.rotation.y = turn;
    m.frustumCulled = false;
    place.add(m);
  }
  const inner = new THREE.PointLight(0xbfe6ff, 0, 0.9, 2);
  inner.position.copy(tower.position).add(V(0, 0.16, 0));
  place.add(inner);
  return {
    update(p: number, t: number) {
      place.visible = p > 5.85 && p < 7.58;
      const on = smooth((p - 6.2) / 0.3);
      uGlow.value = on;
      inner.intensity = place.visible ? 0.05 * on : 0;
      pair.forEach((m, i) => {
        const u = t * (0.13 + 0.03 * i) + i * 2.4;
        m.position.set(
          0.012 * Math.cos(u * 2),
          0.17 + 0.05 * Math.sin(u) + 0.02 * i,
          0.012 * Math.sin(u * 2),
        );
        m.rotation.set(0.5 * Math.sin(u * 1.3), u, 1.2 + 0.4 * Math.sin(u));
      });
    },
  };
}

/** Animals met once, each alone, while we sink past: from below the frame to above it. */
export function buildPassers(
  scene: THREE.Scene,
  f: { goblin: GLTF; gulper: GLTF; dumbo: GLTF; viper: GLTF },
) {
  const goblin = hold(f.goblin.scene, 2.6);
  const gulper = hold(f.gulper.scene, 0.75);
  const viper = hold(f.viper.scene, 0.3);
  const dumbo = hold(f.dumbo.scene, 0.34);
  eachMat(gulper, (m) => m.color.multiplyScalar(1.25));
  eachMat(dumbo, (mat, o) => {
    mat.color.setRGB(0.9, 0.36, 0.27);
    mat.roughness = 0.6;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox!;
    const half = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / 2;
    shape(
      mat,
      "dumbo",
      { uSoft: sea.uSeaTime, uHalf: { value: half } },
      "uniform float uSoft, uHalf;",
      "{ vec3 q = position / uHalf; float s = uSoft * 1.25; float skirt = smoothstep(0.1, 0.9, length(q.xy)) * step(q.z, 0.5); transformed.z -= uHalf * 0.16 * skirt * sin(s + q.x * 2.0); transformed.xy *= 1.0 - 0.10 * skirt * (0.5 + 0.5 * sin(s + 0.8)); }",
    );
  });
  const mixers = [play(f.goblin, /Swim/), play(f.gulper, /Swim/), play(f.viper, /Swim/)];
  scene.add(goblin, gulper, viper, dumbo);
  // Our lamp, on whoever passes.
  const light = new THREE.SpotLight(0xeaf2ff, 0, 9, 0.9, 1, 1.6);
  scene.add(light, light.target);
  const eye = V(0, 0, 0);
  const fwd = V(0, 0, 0);
  const right = V(0, 0, 0);
  return {
    update(p: number, dt: number, t: number, camera: THREE.PerspectiveCamera) {
      eye.copy(camera.position);
      fwd.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
      right.set(-fwd.z, 0, fwd.x);
      light.intensity = 0;
      /** Through the frame at `a..b`: `x` to the right, `far` ahead; it swims by `swim` metres meanwhile. */
      const past = (
        o: THREE.Object3D,
        a: number,
        b: number,
        x: number,
        far: number,
        tall: number,
        swim: number,
        turn: number,
      ) => {
        // A tall screen sees less to the sides: stand further back there.
        if (camera.aspect < 0.8) {
          x *= 0.2;
          far *= 1.6;
          tall *= 1.6;
        }
        const u = (p - a) / (b - a);
        o.visible = u > 0 && u < 1;
        if (!o.visible) return false;
        const drift = swim * (u - 0.5) + 0.02 * Math.sin(t * 0.7);
        o.position
          .copy(eye)
          .addScaledVector(fwd, far)
          .addScaledVector(right, x + drift);
        // (The lens looks down as it falls: they cross the middle of what it sees.)
        o.position.y += tall * (u * 2 - 1) + far * Math.tan(camera.rotation.x) * 0.9;
        o.rotation.set(0, camera.rotation.y + turn, 0);
        light.target.position.copy(o.position);
        light.position
          .copy(eye)
          .addScaledVector(right, -0.4 * far)
          .addScaledVector(fwd, 0.2 * far);
        light.position.y += 0.6 * far;
        light.intensity = 5.5 * far * far * Math.min(1, 6 * u * (1 - u) * 2);
        return true;
      };
      if (past(viper, 3.02, 3.28, 0.1, 0.62, 0.56, 0.5, Math.PI / 2 + 0.4)) mixers[2].update(dt);
      if (past(goblin, 7.2, 7.38, -0.4, 2.5, 1.95, 1.9, Math.PI / 2 - 0.35))
        mixers[0].update(dt * 0.8);
      if (past(gulper, 7.34, 7.48, 0.14, 0.95, 0.85, -0.5, -Math.PI / 2 + 0.3))
        mixers[1].update(dt * 0.7);
      past(dumbo, 8.06, 8.27, 0.1, 0.7, 0.7, 0.1, 0.5 + 0.2 * Math.sin(t * 0.2));
      dumbo.rotation.x = 0.16;
      dumbo.rotation.z = 0.06 * Math.sin(t * 0.6);
    },
  };
}

export function buildAngler(scene: THREE.Scene, file: GLTF, lite: boolean) {
  const place = stand(7);
  scene.add(place);
  const on = { value: 0 };
  const angler = hold(file.scene, 0.42);
  eachMat(angler, (mat) => {
    mat.roughness = 0.55;
    mat.color.multiplyScalar(0.8);
  });
  const mixer = play(file);
  // (The last bone of its rod: the lamp is a growth full of glowing bacteria.)
  const bulb = file.scene.getObjectByName("Esca7_07");
  const lure = new THREE.PointLight(0x7fe8ff, 0, 3.6, 1.6);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uClock: sea.uSeaTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "varying vec2 vQ; void main(){ vQ = position.xy * 2.0; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * 0.5; gl_Position = projectionMatrix * v; }",
      fragmentShader:
        "varying vec2 vQ; uniform float uOn, uClock; void main(){ float d = length(vQ); float a = pow(max(0.0, 1.0 - d), 3.2); float beat = 0.85 + 0.15 * sin(uClock * 2.1) * sin(uClock * 0.83); gl_FragColor = vec4((vec3(0.10, 0.62, 0.95) * a * 0.55 + vec3(0.75, 1.0, 1.0) * smoothstep(0.09, 0.02, d) * 3.2) * uOn * beat, 1.0); }",
    }),
  );
  glow.renderOrder = 9;
  place.add(angler);
  scene.add(lure, glow);

  // Comb jellies: clear bodies, and eight rows of beating combs that split the light into colours.
  const combs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uClock: sea.uSeaTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vI; void main(){ vP = position; vI = instanceMatrix[3].x; vec3 p = position; float a = atan(p.z, p.x); p.xz *= 1.0 + 0.10 * cos(a * 8.0) * (1.0 - p.y * p.y); vec4 w = instanceMatrix * vec4(p, 1.0); vec4 v = modelViewMatrix * w; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }",
      fragmentShader:
        "varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vI; uniform float uOn, uClock; void main(){ float a = atan(vP.z, vP.x); float row = smoothstep(0.80, 0.99, cos(a * 8.0)) * (1.0 - smoothstep(0.7, 0.96, abs(vP.y))); float run = vP.y * 9.0 - uClock * 1.7 + vI * 5.0; vec3 hue = 0.5 + 0.5 * cos(6.283 * (run * 0.33 + vec3(0.0, 0.33, 0.67))); float beat = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(vP.y * 60.0 - uClock * 11.0), 2.0); float rim = pow(1.0 - abs(dot(normalize(vN), vV)), 2.6); gl_FragColor = vec4((hue * row * beat * 0.95 + vec3(0.10, 0.22, 0.32) * rim * 0.6) * uOn, 1.0); }",
    }),
    lite ? 4 : 6,
  );
  combs.frustumCulled = false;
  combs.renderOrder = 8;
  place.add(combs);
  const jelly = [
    [-1.35, 0.55, -2.5, 0.075],
    [1.35, 0.72, -3.0, 0.07],
    [-0.45, 1.1, -3.8, 0.08],
    [1.9, -0.4, -3.4, 0.08],
    [-2.5, -0.35, -4.2, 0.09],
    [0.5, -1.0, -3.9, 0.07],
  ];
  // Its face, very faintly, as dimmed lights would show it.
  const fill = new THREE.PointLight(0x5f9dff, 0, 5, 1.4);
  fill.position.set(-0.7, 0.8, -0.3);
  place.add(fill);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const tip = V(0, 0, 0);
  return {
    update(p: number, dt: number, t: number) {
      const k = smooth((p - 7.3) / 0.16) * (1 - smooth((p - 8.02) / 0.14));
      const seen = k > 0;
      place.visible = glow.visible = seen;
      on.value = k;
      lure.intensity = seen ? 0.85 * k * (0.85 + 0.15 * Math.sin(t * 2.1)) : 0;
      fill.intensity = 0.14 * k;
      if (!seen) return;
      mixer.update(dt * 0.6);
      // Its light is seen first, small and alone, coming up out of the dark; then the face behind it.
      const near = smooth((p - 7.36) / 0.26);
      angler.position.set(
        0.32 + 0.02 * Math.sin(t * 0.3),
        -0.02 + 0.018 * Math.sin(t * 0.47),
        -1.2 - 1.2 * (1 - near),
      );
      angler.rotation.y = 0.1 + 0.62 * near + 0.05 * Math.sin(t * 0.21);
      place.updateMatrixWorld(true);
      bulb?.getWorldPosition(tip);
      lure.position.copy(tip);
      glow.position.copy(tip);
      for (let i = 0; i < combs.count; i++) {
        const [x, y, z, size] = jelly[i];
        e.set(0.3 * Math.sin(t * 0.13 + i), t * 0.1 + i, 0.4 * Math.sin(t * 0.17 + i * 2));
        combs.setMatrixAt(
          i,
          m.compose(
            V(x + 0.12 * Math.sin(t * 0.11 + i * 2), y + 0.1 * Math.sin(t * 0.17 + i), z),
            q.setFromEuler(e),
            V(size * 0.62, size, size * 0.62),
          ),
        );
      }
      combs.instanceMatrix.needsUpdate = true;
    },
  };
}
