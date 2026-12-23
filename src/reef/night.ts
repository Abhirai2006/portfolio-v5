/**
 * 09 and the finale (V83).
 *   (Both on the reef after dark, V91: the deep comes between dusk and this.)
 *   sparks   living plankton that flashes when the water round it is stirred (dinoflagellates; their
 *            light has been measured on the Great Barrier Reef, at Davies Reef). A few fish pass in the
 *            dusk, and each draws a blue wake.
 *   spawn    on a few nights after a full moon in late spring, the corals let go of their eggs and sperm
 *            together, in small pink bundles that float up by the million (GBRMPA, AIMS).
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import { sea, SEA_GLSL, seaUniforms } from "./sea";
import { AT } from "./journey";

const px = { value: 900 };

/** The fish that pass through the plankton: where fish `i` is at time t (the shader has the same path). */
export const SWIMMERS = 5;
const shift = { value: 0 };
const PATH = { x: AT.sand.x + 0.75, y: AT.sand.y + 1.3, z: AT.sand.z + 0.3 };
export function swimmerAt(i: number, t: number, out: THREE.Vector3, dir?: THREE.Vector3) {
  const f = (at: number, v: THREE.Vector3) => {
    const u = at * 0.3 + i * 1.32;
    return v.set(
      PATH.x + Math.sin(u) * (1.45 + i * 0.16),
      PATH.y + Math.sin(u * 0.7 + i * 1.7) * 0.3 + i * 0.16,
      PATH.z + Math.cos(u) * (1.05 + i * 0.1) - (i % 2) * 0.3 - shift.value,
    );
  };
  f(t, out);
  if (dir)
    f(t + 0.05, dir)
      .sub(out)
      .normalize();
  return out;
}
const PATH_GLSL = /* glsl */ `uniform float uShift;
vec3 swimmer(float i, float at){ float u = at * 0.3 + i * 1.32;
  return vec3(${PATH.x.toFixed(4)} + sin(u) * (1.45 + i * 0.16), ${PATH.y.toFixed(4)} + sin(u * 0.7 + i * 1.7) * 0.3 + i * 0.16, ${PATH.z.toFixed(4)} + cos(u) * (1.05 + i * 0.1) - mod(i, 2.0) * 0.3 - uShift); }`;

export function buildSparks(scene: THREE.Scene, lite: boolean) {
  const each = lite ? 900 : 2600;
  const loose = lite ? 500 : 1300;
  const n = each * SWIMMERS + loose;
  const r = rng(303);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const fish = i < each * SWIMMERS ? i % SWIMMERS : -1;
    if (fish < 0)
      pos.set(
        [AT.sand.x + (r() * 2 - 1) * 7, AT.sand.y + 0.05 + r() * 5, AT.sand.z + 3.2 - r() * 11],
        i * 3,
      );
    else {
      // Where in the wake it is stirred: a point in a ball, squashed to a fish's outline.
      const a = r() * 6.283;
      const d = Math.pow(r(), 0.6);
      pos.set([Math.cos(a) * d * 0.45, Math.sin(a) * d, (r() - 0.5) * 0.6], i * 3);
    }
    seed.set([r(), r(), r(), fish], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const u = { ...seaUniforms(), uPx: px, uOn: { value: 0 }, uShift: shift };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aSeed; uniform float uPx, uOn, uSeaTime; varying float vA; varying float vHot; ${PATH_GLSL}
      void main(){ vec3 p; float s; vHot = 0.0;
        if (aSeed.w < -0.5) {
          // Loose ones: now and then a single flash, all over.
          p = position + 0.06 * vec3(sin(uSeaTime * 0.3 + aSeed.x * 40.0), sin(uSeaTime * 0.23 + aSeed.y * 31.0), cos(uSeaTime * 0.27 + aSeed.x * 17.0));
          vA = 0.8 * pow(max(0.0, sin(uSeaTime * (0.5 + aSeed.z) + aSeed.x * 60.0)), 40.0); s = 0.006;
        } else {
          // Stirred where the fish was when this spark was born, and left behind there as it fades.
          const float LIFE = 3.4; float clock = uSeaTime + aSeed.x * LIFE; float age = mod(clock, LIFE); float born = uSeaTime - age;
          float turn = floor(clock / LIFE); vec3 at = swimmer(aSeed.w, born - 0.02 - aSeed.y * 0.9); vec3 on = normalize(swimmer(aSeed.w, born + 0.05) - swimmer(aSeed.w, born));
          vec3 side = normalize(cross(on, vec3(0.0, 1.0, 0.0))); float wide = 0.085 + 0.05 * age;
          p = at + side * position.x * wide + vec3(0.0, position.y * wide * 1.15, 0.0) + on * position.z * 0.3; p += 0.02 * age * vec3(sin(turn + aSeed.x * 50.0), cos(turn * 1.3 + aSeed.y * 40.0), sin(aSeed.z * 60.0));
          float tw = 0.35 + 0.65 * abs(sin(uSeaTime * (3.0 + aSeed.y * 7.0) + aSeed.x * 40.0));
          vA = smoothstep(0.0, 0.08, age) * exp(-age * (0.9 + aSeed.z)) * tw; vHot = exp(-age * 3.0); s = 0.0045 + 0.009 * aSeed.z * aSeed.z;
        }
        vA *= uOn; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float q = s * uPx / max(-v.z, 0.1); gl_PointSize = clamp(q, 1.8, 22.0); vA *= min(1.0, q / 1.8);
        if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying float vA; varying float vHot; void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - q), 1.7);
      gl_FragColor = vec4((vec3(0.03, 0.42, 1.0) * a * 2.6 + vec3(0.5, 0.95, 1.0) * pow(a, 5.0) * (1.0 + 2.5 * vHot)) * vA, 1.0); }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 9;
  scene.add(points);
  return {
    update(p: number) {
      const on =
        THREE.MathUtils.smoothstep(p, 10.2, 10.3) *
        (1 - 0.7 * THREE.MathUtils.smoothstep(p, 10.6, 10.9));
      // As the night comes the fish move off, further down the sand.
      shift.value = 2.5 + 5 * THREE.MathUtils.smoothstep(p, 10.45, 10.95);
      points.visible = on > 0.01;
      u.uOn.value = on;
    },
  };
}

export function buildSpawn(scene: THREE.Scene, sources: THREE.Vector3[], lite: boolean) {
  const n = lite ? 5200 : 12000;
  const r = rng(2024);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const s = sources[Math.floor(r() * sources.length)];
    const wide = i % 5 === 0;
    const close = i % 5 === 1 || i % 5 === 2;
    pos.set(
      close
        ? [AT.sand.x + (r() * 2 - 1) * 2.6, AT.sand.y - 0.1, AT.sand.z + 0.6 - r() * 5]
        : wide
          ? [AT.sand.x + (r() * 2 - 1) * 9, AT.sand.y - 0.2, AT.sand.z + 2 - r() * 15]
          : [s.x + (r() + r() - 1) * 0.55, s.y + r() * 0.25, s.z + (r() + r() - 1) * 0.55],
      i * 3,
    );
    seed.set([r(), r(), r()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
  const u = { ...seaUniforms(), uPx: px, uGo: { value: 0 }, uLit: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 aSeed; uniform float uPx, uGo, uSeaTime; varying float vA; varying vec3 vW; varying float vS;
      void main(){
        // Up at five to ten centimetres a second, spreading and wandering; each starts when its polyp lets go.
        float life = fract(uSeaTime * (0.0045 + 0.003 * aSeed.y) + aSeed.x); float up = life * 15.0;
        vec3 p = position + vec3(sin(up * 0.5 + aSeed.z * 9.0) * 0.16 + (aSeed.y - 0.5) * up * 0.17, up, cos(up * 0.43 + aSeed.x * 11.0) * 0.16 + (aSeed.z - 0.5) * up * 0.17);
        vW = p; vS = aSeed.z; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
        // (A few millimetres across, drawn a little large so they are seen at all.)
        float px = (0.0055 + 0.004 * aSeed.y) * 2.0 * uPx / max(-v.z, 0.05); gl_PointSize = clamp(px, 1.6, 26.0);
        float begun = step(aSeed.x * 0.7 + 0.02, uGo * 1.1); float reach = smoothstep(0.0, 0.05, uGo * 1.6 - life);
        vA = begun * reach * min(1.0, px / 2.2) * smoothstep(0.0, 0.012, life) * smoothstep(0.25, 0.6, -v.z) * smoothstep(0.0, -0.4, p.y); }`,
    fragmentShader: `uniform vec3 uLit; varying float vA; varying vec3 vW; varying float vS; ${SEA_GLSL}
      void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; float d = dot(q, q); if (d > 1.0 || vA < 0.01) discard;
        vec3 n = vec3(q.x, -q.y, sqrt(1.0 - d)); float l = 0.35 + 0.65 * max(0.0, n.y * 0.7 + n.z * 0.5);
        vec3 c = mix(vec3(0.95, 0.27, 0.32), vec3(1.0, 0.50, 0.40), vS) * (uLit * l * 1.5 / (1.0 + 0.16 * dot(vW - cameraPosition, vW - cameraPosition)) + uWater * 3.0) + vec3(0.02, 0.006, 0.006);
        gl_FragColor = vec4(throughSea(c, cameraPosition, vW), vA * smoothstep(1.0, 0.7, d)); }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 9;
  scene.add(points);
  return {
    update(p: number, moon: THREE.Color, height: number) {
      const go = THREE.MathUtils.clamp((p - 10.12) / 0.55, 0, 1);
      points.visible = go > 0;
      u.uGo.value = go;
      u.uLit.value.copy(moon);
      px.value = height;
    },
  };
}
