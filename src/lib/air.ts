/**
 * Light and haze standing in the air (V77), for the optics' air layer (forest/optics.ts): full-frame
 * materials that know how far off the scene is at every pixel.
 *
 *   beams   volumetric light: along each line of sight, how much of the air is in the sun. The caller
 *           gives the light's pattern as GLSL (`float airLight(vec3 world)`), the same one that lights
 *           the ground, so every beam ends on its own patch of light.
 *   haze    height fog: dust or mist that is thick in the hollows and thins upwards, worked out exactly
 *           along the line of sight; brighter looking towards the sun, as dust is
 */
import * as THREE from "three";
import { airUniforms } from "@/forest/optics";

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** Cloud all round the lens is never one flat white: soft shapes drift through it (1 is its mean light). */
export const PUFFS_GLSL = /* glsl */ `
float pfH(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float pfN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(pfH(i), pfH(i + vec3(1,0,0)), f.x), mix(pfH(i + vec3(0,1,0)), pfH(i + vec3(1,1,0)), f.x), f.y), mix(mix(pfH(i + vec3(0,0,1)), pfH(i + vec3(1,0,1)), f.x), mix(pfH(i + vec3(0,1,1)), pfH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float puffs(vec3 d, float t){ vec3 q = d * vec3(2.2, 3.4, 2.2) + vec3(t * 0.21, -t * 0.34, t * 0.09); float n = pfN(q) * 0.55 + pfN(q * 2.3 + 4.0) * 0.3 + pfN(q * 5.1 + 9.0) * 0.15; return 0.74 + 0.52 * smoothstep(0.25, 0.75, n); }`;
export const RAY = /* glsl */ `
uniform vec2 uAirRes;
#include <packing>
uniform sampler2D tDepth; uniform float uNear, uFar; uniform vec2 uTan; uniform mat3 uTurn; uniform vec3 uEye;
uniform vec3 uSunDir; uniform vec3 uColor;
varying vec2 vUv;
float sceneFar(vec2 back){ float z = texture2D(tDepth, vUv - back).x; return z >= 1.0 ? uFar : -perspectiveDepthToViewZ(z, uNear, uFar); }
vec3 ray(){ return uTurn * vec3((vUv * 2.0 - 1.0) * uTan, -1.0); } // one metre of depth along the view
// Small drops and dust throw light mostly forwards: beams and haze glow looking towards the sun.
float phase(float c, float g){ return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }`;

export const base = () => ({
  ...airUniforms,
  uTan: { value: new THREE.Vector2(1, 1) },
  uTurn: { value: new THREE.Matrix3() },
  uEye: { value: new THREE.Vector3() },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uColor: { value: new THREE.Color() },
});
export function aim(u: ReturnType<typeof base>, camera: THREE.PerspectiveCamera) {
  camera.updateMatrixWorld();
  const t = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
  u.uTan.value.set(t * camera.aspect, t);
  u.uTurn.value.setFromMatrix4(camera.matrixWorld);
  u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
}
export const material = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });

export function makeBeams(o: {
  lightGLSL: string;
  reach: number;
  steps: number;
  /** Whatever the pattern reads (the reef's comes from its caustics). */
  uniforms?: Record<string, THREE.IUniform>;
}) {
  const u = { ...base(), ...o.uniforms, uStrength: { value: 0 } };
  const mat = material(
    u,
    `${RAY} uniform float uStrength; ${o.lightGLSL}
    void main(){
      float end = min(sceneFar(0.25 / uAirRes), ${o.reach.toFixed(1)}); vec3 r = ray(); float len = length(r);
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float sum = 0.0;
      for (int i = 0; i < ${o.steps}; i++) {
        // Steps are short near the lens, where a beam is wide in the frame, and longer further off.
        float a = (float(i) + j) / ${o.steps.toFixed(1)}; float d = end * a * (0.35 + 0.65 * a);
        float dd = end * (0.35 + 1.3 * a) / ${o.steps.toFixed(1)};
        sum += airLight(uEye + r * d) * dd * exp(-d * 0.03) * smoothstep(0.3, 2.5, d);
      }
      float p = phase(dot(r / len, uSunDir), 0.45) * 0.6 + 0.4;
      // (Never a wash: however long the look through lit air, it adds only so much.)
      gl_FragColor = vec4(uColor * 0.42 * (1.0 - exp(-sum * len * p * uStrength / 0.42)), 0.0);
    }`,
  );
  return {
    mat,
    update(
      camera: THREE.PerspectiveCamera,
      sunDir: THREE.Vector3,
      color: THREE.Color,
      strength: number,
    ) {
      mat.visible = strength > 1e-4;
      if (!mat.visible) return;
      aim(u, camera);
      u.uSunDir.value.copy(sunDir);
      u.uColor.value.copy(color);
      u.uStrength.value = strength;
    },
  };
}

export function makeHaze() {
  const u = {
    ...base(),
    uSun: { value: new THREE.Color() },
    /** Density at the ground (per metre), the height it is measured from, how fast it thins (m). */
    uDust: { value: new THREE.Vector3(0.002, 0, 6) },
  };
  const mat = material(
    u,
    `${RAY} uniform vec3 uSun; uniform vec3 uDust;
    void main(){
      vec3 r = ray(); float len = length(r); vec3 d = r / len;
      float t = min(sceneFar(vec2(0.0)) * len, 700.0);
      float k = d.y / uDust.z; float x = k * t;
      float along = abs(x) < 1e-3 ? t : (1.0 - exp(-clamp(x, -30.0, 30.0))) / k;
      float tau = min(uDust.x * exp(-max(uEye.y - uDust.y, -4.0) / uDust.z) * along, 1.1);
      float a = (1.0 - exp(-tau)) * smoothstep(1.5, 30.0, t);
      vec3 c = uColor + uSun * phase(dot(d, uSunDir), 0.6) * 0.05;
      gl_FragColor = vec4(c * a, a);
    }`,
  );
  return {
    mat,
    update(
      camera: THREE.PerspectiveCamera,
      sunDir: THREE.Vector3,
      color: THREE.Color,
      sun: THREE.Color,
      dust: { density: number; from: number; thin: number },
    ) {
      mat.visible = dust.density > 1e-6;
      aim(u, camera);
      u.uSunDir.value.copy(sunDir);
      u.uColor.value.copy(color);
      u.uSun.value.copy(sun);
      u.uDust.value.set(dust.density, dust.from, dust.thin);
    },
  };
}

/**
 * Soft particles (V77): puffs of mist that face the lens. Each fades out where it meets the scene
 * behind it, instead of being sliced along a line, and close to the lens. The caller's GLSL places
 * each puff: `void puff(out vec3 at, out float size, out float cover)` from its attributes.
 */
export function softPuffs(o: {
  geometry: THREE.BufferGeometry;
  count: number;
  attributes: string;
  puffGLSL: string;
  uniforms: Record<string, THREE.IUniform>;
  /** Fades over this many metres before what is behind it. */
  soft: number;
}) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute("position", quad.attributes.position);
  g.setAttribute("uv", quad.attributes.uv);
  for (const [k, a] of Object.entries(o.geometry.attributes))
    g.setAttribute(
      k,
      new THREE.InstancedBufferAttribute((a as THREE.BufferAttribute).array, a.itemSize),
    );
  g.instanceCount = o.count;
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...airUniforms, ...o.uniforms },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `${o.attributes} varying vec2 vQ; varying float vC; varying float vZ; varying vec2 vS;
        ${o.puffGLSL}
        void main(){ vec3 at; float size; float cover; puff(at, size, cover);
          vec4 mv = viewMatrix * vec4(at, 1.0); vZ = -mv.z; vQ = position.xy * 2.0; vS = at.xy * 3.7 + at.z;
          mv.xy += position.xy * size; gl_Position = projectionMatrix * mv;
          vC = cover * smoothstep(0.4, 2.0, vZ); }`,
      fragmentShader: `#include <packing>
        uniform sampler2D tDepth; uniform float uNear, uFar; uniform vec2 uAirRes; uniform vec3 uLight;
        varying vec2 vQ; varying float vC; varying float vZ; varying vec2 vS;
        float ph(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float pn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x), mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main(){
          float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;
          float z = texture2D(tDepth, gl_FragCoord.xy / uAirRes).x;
          float behind = z >= 1.0 ? uFar : -perspectiveDepthToViewZ(z, uNear, uFar);
          float a = (1.0 - r2) * (1.0 - r2) * smoothstep(0.0, ${o.soft.toFixed(2)}, behind - vZ);
          // Torn and uneven, like real mist: no puff is a round ball.
          a *= smoothstep(0.12, 0.95, pn(vQ * 1.7 + floor(vS * 9.0)) * 0.65 + pn(vQ * 4.1 - floor(vS * 5.0)) * 0.45);
          a *= vC; if (a < 0.002) discard;
          gl_FragColor = vec4(uLight * a, a);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
