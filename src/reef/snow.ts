/**
 * What floats in all sea water (V83): "marine snow", specks of living and once-living matter, drifting
 * and catching the light. They fill a box that travels with the lens but stay in their own places.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import { sea, SEA_GLSL } from "./sea";

export function buildSnow(scene: THREE.Scene, lite: boolean) {
  const n = lite ? 700 : 1700;
  const r = rng(9);
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    pos.set([r(), r(), r()], i * 3);
    seed.set([r(), Math.pow(r(), 3)], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 2));
  const uniforms = {
    ...sea,
    uPx: { value: 900 },
    uBright: { value: new THREE.Color(1, 1, 1) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute vec2 seed; uniform float uPx; varying float vA; varying vec3 vW; uniform float uSeaTime;
      void main(){
        const float S = 9.0; float t = uSeaTime;
        vec3 p = position * S + vec3(sin(t * 0.13 + seed.x * 40.0) * 0.12 + t * 0.03, -t * 0.012 * (1.0 + seed.x), cos(t * 0.11 + seed.x * 23.0) * 0.12);
        vec3 w = cameraPosition + mod(p - cameraPosition + S * 0.5, S) - S * 0.5; vW = w;
        vec4 v = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * v;
        float d = -v.z; float size = mix(0.0008, 0.0032, seed.y); float px = size * uPx / max(d, 0.05);
        gl_PointSize = clamp(px, 1.4, 9.0);
        vA = min(1.0, px * px / 2.0) * smoothstep(0.35, 0.9, d) * smoothstep(S * 0.5, S * 0.32, length(w - cameraPosition)) * step(w.y, -0.05);
      }`,
    fragmentShader: `uniform vec3 uBright; varying float vA; varying vec3 vW; ${SEA_GLSL}
      void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = vA * smoothstep(1.0, 0.2, q) * 0.42; if (a < 0.003) discard;
        vec3 v = normalize(vW - cameraPosition); float s = 0.45 + 1.3 * pow(max(dot(v, uSunIn), 0.0), 3.0);
        vec3 c = uBright * sunAtDepth(vW) * s + uWater * 0.7;
        gl_FragColor = vec4(throughSea(c, cameraPosition, vW), a); }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  points.renderOrder = 8;
  scene.add(points);
  return {
    /** Pixels per metre at one metre: sizes every point sprite in the sea. */
    get px() {
      return uniforms.uPx.value;
    },
    update(sun: THREE.DirectionalLight, camera: THREE.PerspectiveCamera, height: number) {
      uniforms.uBright.value.copy(sun.color).multiplyScalar(sun.intensity * 0.22);
      uniforms.uPx.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    },
  };
}
