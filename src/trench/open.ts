/**
 * The sunlit water over the trench (V98).
 *   boat     a fishing boat on the open Pacific, flying its own flag (flag.ts)
 *   whales   01: a humpback mother and her calf. Humpbacks come to the Mariana Islands in winter to breed
 *            (Hill et al., Marine Ecology Progress Series 2020)
 *   manta    passing in the blue between 01 and 02
 *   rising   02: at nightfall small animals come up from the deep to feed, in every ocean, every night:
 *            the largest migration on Earth (NOAA)
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { rng, smooth } from "@/forest/physics";
import { eachMat, hold, play, shape, V, spread } from "./animals";
import { stand } from "./dive";
import { strawHatFlag } from "./flag";
import { sea, SEA_GLSL, seaUniforms, waveHeight } from "./sea";

export function buildBoat(scene: THREE.Scene, file: GLTF) {
  const root = new THREE.Group();
  root.add(file.scene);
  file.scene.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  });
  const W = 2.1;
  const H = 1.4;
  const g = new THREE.PlaneGeometry(W, H, 26, 12).translate(W / 2 + 0.03, 0, 0);
  const cloth = new THREE.MeshStandardMaterial({
    map: strawHatFlag(),
    side: THREE.DoubleSide,
    roughness: 0.9,
  });
  shape(
    cloth,
    "jollyflag",
    { uFlagClock: sea.uSeaTime },
    "uniform float uFlagClock;",
    `{ float a = uv.x; float t = uFlagClock; float w = sin(a * 7.5 - t * 6.2) * 0.13 * a + sin(a * 13.0 - t * 9.1 + uv.y * 2.0) * 0.045 * a; transformed.z += w; transformed.x -= a * a * 0.10; transformed.y -= a * a * 0.12 + 0.03 * a * sin(t * 2.3 - a * 5.0); }`,
  );
  const flag = new THREE.Mesh(g, cloth);
  flag.position.set(-0.16, 4.42, 1.95);
  flag.rotation.y = -1.78;
  flag.castShadow = true;
  flag.frustumCulled = false;
  root.add(flag);
  scene.add(root);
  const way = V(0.9, 0, -0.44).normalize();
  const side = V(-way.z, 0, way.x);
  const at = V(0, 0, 0);
  return {
    update(p: number, t: number, narrow: boolean) {
      root.visible = p < 1.9;
      if (!root.visible) return;
      // Out to sea at a walking pace; from under water its hull is a dark leaf on the bright ceiling.
      at.set(narrow ? -1.6 : 3.4, 0, narrow ? -21 : -17).addScaledVector(
        way,
        2.8 * Math.min(p, 1.6) + 0.02 * (t % 400),
      );
      const f = waveHeight(at.x + way.x * 3, at.z + way.z * 3, t);
      const b = waveHeight(at.x - way.x * 3, at.z - way.z * 3, t);
      const l = waveHeight(at.x + side.x * 1.3, at.z + side.z * 1.3, t);
      const r = waveHeight(at.x - side.x * 1.3, at.z - side.z * 1.3, t);
      root.position.set(at.x, (f + b + l + r) / 4 + 0.02, at.z);
      root.rotation.set(
        -(f - b) / 6 + 0.012 * Math.sin(t * 0.9),
        Math.atan2(way.x, way.z),
        (l - r) / 2.6 + 0.03 * Math.sin(t * 0.7),
        "YXZ",
      );
    },
  };
}

export function buildWhales(scene: THREE.Scene, file: GLTF, mantaFile: GLTF) {
  const place = stand(1);
  scene.add(place);
  // The calf first: a copy keeps its own bones and its own time.
  const young = { scene: clone(file.scene), animations: file.animations } as GLTF;
  const mother = hold(file.scene, 13);
  const calf = hold(young.scene, 4.6);
  for (const w of [mother, calf])
    eachMat(w, (mat) => {
      mat.roughness = 0.62;
      mat.color.setRGB(0.62, 0.68, 0.74);
    });
  place.add(mother, calf);
  const beats = [play(file), play(young)];
  beats[0].setTime(0);
  beats[1].setTime(3.1);
  const arms = [mother, calf].map((w) =>
    spread(w, {
      head: /^Head_End/,
      tail: /^Tail_J5/,
      roots: [
        [/^L_Root_Fin/, /^L_Fin2/],
        [/^R_Root_Fin/, /^R_Fin2/],
      ],
    }),
  );
  const manta = hold(mantaFile.scene, 4.2);
  eachMat(manta, (mat, o) => {
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox!;
    const wide = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2;
    shape(
      mat,
      "manta",
      { uSwimClock: sea.uSeaTime, uWide: { value: wide } },
      "uniform float uSwimClock, uWide;",
      `{ float a = abs(position.x) / uWide; float w = sin(uSwimClock * 1.5 - a * 1.5); transformed.z += uWide * (0.42 * w * a * a + 0.05 * a); transformed.x *= 1.0 - 0.10 * a * w * w; }`,
    );
  });
  scene.add(manta);
  const next = V(0, 0, 0);
  const go = (
    o: THREE.Object3D,
    at: (s: number, out: THREE.Vector3) => void,
    s: number,
    model: number,
    bank = 0,
  ) => {
    at(s, o.position);
    at(s + 0.02, next);
    next.sub(o.position);
    o.rotation.set(0, Math.atan2(next.x, next.z) + model, 0, "YXZ");
    o.children[0].rotation.x = -Math.atan2(next.y, Math.hypot(next.x, next.z));
    o.children[0].rotation.z = bank;
  };
  return {
    update(p: number, dt: number, t: number) {
      place.visible = p > 0.72 && p < 2.35;
      if (place.visible) {
        beats[0].update(dt * 0.5);
        beats[1].update(dt * 0.85);
        for (const open of arms) open();
        const s = p + (t % 1000) * 0.0035;
        // Out of the blue on the right, past us, and away to the left; the calf rides above her back.
        const her = (q: number, v: THREE.Vector3) => {
          const u = q - 1.66;
          // (Quick to arrive, slow while the words are read, then away.)
          const x =
            4.7 -
            9 * u -
            26 * Math.pow(Math.min(0, u + 0.16), 2) * -1 -
            30 * Math.pow(Math.max(0, u - 0.28), 2);
          v.set(x, 2.7 + 1.4 * u + 0.4 * Math.sin(u * 2.2), -14.4 + 5 * u * u - 2.5 * u);
        };
        go(mother, her, s, Math.PI / 2, 0.05);
        go(
          calf,
          (q, v) => {
            her(q + 0.05, v);
            v.x += 0.6;
            v.y += 2.5 + 0.35 * Math.sin(q * 5);
            v.z += 1.6;
          },
          s,
          Math.PI / 2,
          -0.1,
        );
      }
      manta.visible = p > 1.98 && p < 2.42;
      if (manta.visible)
        go(
          manta,
          (q, v) => {
            const u = (q - 2.2) / 0.2;
            v.set(-1.5 + u * 6.5, -33 + 0.6 * Math.sin(u * 2), -8.5 + 2 * u * u);
          },
          p + (t % 1000) * 0.0012,
          Math.PI,
          -0.62,
        );
    },
  };
}

/** Thousands of small lives on their way up in the last light: pale specks with a glint, all rising. */
export function buildRising(scene: THREE.Scene, lite: boolean) {
  const n = lite ? 1500 : 4200;
  const r = rng(202);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos.set([r(), r(), r()], i * 3);
    seed.set([r(), Math.pow(r(), 2.5), r()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 3));
  const u = { uPx: { value: 900 }, uOn: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...seaUniforms(), ...u },
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 seed; uniform float uPx, uSeaTime; varying float vA; varying vec3 vW; varying vec2 vS;
      void main(){ const vec3 S = vec3(17.0, 20.0, 17.0); float t = uSeaTime; float hop = t * (0.10 + 0.10 * seed.x) + 0.03 * sin(t * 5.0 + seed.z * 60.0);
        vec3 p = position * S + vec3(0.25 * sin(t * 0.3 + seed.x * 40.0), hop, 0.25 * cos(t * 0.27 + seed.z * 40.0));
        vec3 w = cameraPosition + mod(p - cameraPosition + S * 0.5, S) - S * 0.5; vW = w; vec4 v = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * v; float d = -v.z;
        float px = mix(0.004, 0.017, seed.y) * uPx / max(d, 0.2); gl_PointSize = clamp(px, 1.5, 22.0); vS = seed.xy;
        vA = min(1.0, px * px / 2.5) * smoothstep(0.6, 1.6, d) * smoothstep(8.5, 5.0, length(w - cameraPosition)); }`,
    fragmentShader: `varying float vA; varying vec3 vW; varying vec2 vS; uniform float uOn; ${SEA_GLSL}
      void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; q = mat2(0.8, -0.6, 0.6, 0.8) * q; float body = smoothstep(1.0, 0.3, length(q * vec2(1.0, 2.6))); float a = body * vA * uOn * 0.8; if (a < 0.004) discard;
        float glint = pow(0.5 + 0.5 * sin(uSeaTime * (1.5 + vS.x * 3.0) + vS.x * 90.0), 10.0);
        vec3 c = uWater * exp(-uKd * max(-vW.y, 0.0)) * (3.0 + 9.0 * glint) + vec3(0.25, 0.7, 1.0) * glint * 0.05; gl_FragColor = vec4(c, a); }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 7;
  scene.add(points);
  return {
    update(p: number, px: number) {
      u.uOn.value = smooth((p - 2.2) / 0.3) * (1 - smooth((p - 3.02) / 0.22));
      points.visible = u.uOn.value > 0;
      u.uPx.value = px;
    },
  };
}
