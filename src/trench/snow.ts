/**
 * What floats in all sea water (V83, V98): "marine snow", specks of living and once-living matter, always
 * sinking. They fill a box that travels with the lens but stay in their own places, so in a fall they stream
 * upwards past us; the faster we sink, the longer the streak each one leaves on the film.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import { sea, SEA_GLSL } from "./sea";

export function buildSnow(scene: THREE.Scene, lite: boolean) {
  const n = lite ? 2200 : 5200;
  const r = rng(9);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    pos.set([r(), r(), r()], i * 3);
    seed.set([r(), Math.pow(r(), 3)], i * 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 2));
  g.instanceCount = n;
  const uniforms = {
    ...sea,
    uPx: { value: 900 },
    uBright: { value: new THREE.Color(1, 1, 1) },
    /** The diver's lamp, seen on what floats near the lens. */
    uLampOn: { value: 0 },
    /** Length of the streaks, metres. */
    uStreak: { value: 0 },
    /** Living light: plankton that flashes when the water round it is stirred, as we fall through it. */
    uSpark: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec3 aAt; attribute vec2 seed; uniform float uPx, uStreak, uSpark; varying float vSeed; varying float vA; varying vec3 vW; varying vec2 vQ; varying float vLong; uniform float uSeaTime;
      void main(){
        const float S = 6.4; float t = uSeaTime;
        vec3 p = aAt * S + vec3(sin(t * 0.13 + seed.x * 40.0) * 0.12 + t * 0.03, -t * 0.02 * (1.0 + seed.x), cos(t * 0.11 + seed.x * 23.0) * 0.12);
        vec3 w = cameraPosition + mod(p - cameraPosition + S * 0.5, S) - S * 0.5;
        vec4 v = viewMatrix * vec4(w, 1.0); float d = -v.z; vSeed = seed.x; float size = mix(0.0009, 0.0042, seed.y); float spark = step(0.86, seed.x) * uSpark; size += 0.003 * spark;
        // Never smaller than a pixel: fainter instead.
        float real = size * uPx / max(d, 0.05); float show = clamp(real, 0.9, 7.0) * max(d, 0.05) / uPx;
        float long_ = uStreak * (0.6 + 0.8 * seed.x) * (1.0 - 0.75 * spark); vLong = long_ / show; vQ = vec2(position.x, position.y * (1.0 + vLong));
        vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; vec2 dir = normalize(up.xy + vec2(1e-4)); vec2 side = vec2(dir.y, -dir.x);
        v.xy += side * position.x * show + dir * position.y * (show + long_ * length(up.xy)); vW = w; gl_Position = projectionMatrix * v;
        vA = min(1.0, real * real / 0.8) * smoothstep(0.3, 0.8, d) * smoothstep(S * 0.5, S * 0.34, length(w - cameraPosition)) * step(w.y, -0.05) / (1.0 + 0.3 * vLong);
      }`,
    fragmentShader: `uniform vec3 uBright; uniform float uLampOn, uSpark; varying float vSeed; varying float vA; varying vec3 vW; varying vec2 vQ; varying float vLong; ${SEA_GLSL}
      void main(){ float y = max(0.0, abs(vQ.y) - vLong); float q = length(vec2(vQ.x, y)); float a = vA * (1.0 - smoothstep(0.2, 1.0, q)) * 0.62; if (a < 0.003) discard;
        vec3 v = normalize(vW - cameraPosition); float s = 0.45 + 1.3 * pow(max(dot(v, uSunIn), 0.0), 3.0); float near = length(vW - cameraPosition);
        vec3 c = uBright * sunAtDepth(vW) * s + uWater * 0.7 * exp(-uKd * max(-vW.y, 0.0)) + vec3(0.80, 0.86, 0.92) * uLampOn * 2.6 / (1.0 + near * near * 0.22);
        if (uSpark > 0.0 && vSeed > 0.86) { float on = pow(0.5 + 0.5 * sin(uSeaTime * (1.3 + 9.0 * (vSeed - 0.86)) + vSeed * 900.0), 3.0); c = mix(c, vec3(0.10, 0.55, 1.0) * (0.4 + 5.0 * on), uSpark); a = mix(a, vA * exp(-2.6 * q * q) * (0.15 + 0.85 * on), uSpark); }
        gl_FragColor = vec4(throughSea(c, cameraPosition, vW), a); }`,
  });
  const flakes = new THREE.Mesh(g, mat);
  flakes.frustumCulled = false;
  flakes.renderOrder = 8;
  scene.add(flakes);
  return {
    /** Pixels per metre at one metre: sizes every point sprite in the sea. */
    get px() {
      return uniforms.uPx.value;
    },
    lamp(k: number, falling: number, depth: number) {
      uniforms.uLampOn.value = Math.max(k, 0.8 * falling);
      uniforms.uStreak.value = 0.05 * falling;
      // (Commonest between about three hundred metres and four thousand.)
      uniforms.uSpark.value =
        THREE.MathUtils.smoothstep(depth, 260, 600) *
        (1 - THREE.MathUtils.smoothstep(depth, 3600, 6000)) *
        (0.12 + 0.88 * falling);
    },
    update(sun: THREE.DirectionalLight, camera: THREE.PerspectiveCamera, height: number) {
      uniforms.uBright.value.copy(sun.color).multiplyScalar(sun.intensity * 0.22);
      uniforms.uPx.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    },
  };
}
