/**
 * Light and air on the mountain (V85). Every material goes through `outside()`: the sun is cut off by
 * the mountains themselves (their true shadows, kilometres long), far things fade as clear air makes
 * them fade (blue light is scattered most), and cloud can close in round the lens.
 */
import * as THREE from "three";
import { HEIGHT_GLSL, NEAR } from "./heights";
import { PUFFS_GLSL } from "@/lib/air";

export const air = {
  tNear: { value: null as THREE.Texture | null },
  tWide: { value: null as THREE.Texture | null },
  tNearN: { value: null as THREE.Texture | null },
  tWideN: { value: null as THREE.Texture | null },
  tRelief: { value: null as THREE.Texture | null },
  /** The place we are at: metres east, height above the sea, metres north. The scene's origin. */
  uHere: { value: new THREE.Vector3() },
  uSunTo: { value: new THREE.Vector3(0, 1, 0) },
  /** Height below which the ground lies in the mountains' shadow. */
  tShade: { value: null as THREE.Texture | null },
  /** What air between us and a far thing adds: overall, and towards the sun. */
  uAirCol: { value: new THREE.Color(0.3, 0.45, 0.8) },
  uAirSun: { value: new THREE.Color(1, 0.9, 0.7) },
  /** Haze of water and dust near the valleys, per metre at 3,000 m. */
  uHaze: { value: 0.00002 },
  /** Cloud round the lens: how thick (per metre) and its colour. */
  uWhite: { value: 0 },
  uWhiteCol: { value: new THREE.Color(0.8, 0.85, 0.9) },
  uClock: { value: 0 },
  /** The sky as a lake shows it. */
  uPool: { value: new THREE.Color(0.5, 0.7, 1) },
};
export const airUniforms = () => air as unknown as Record<string, THREE.IUniform>;

/** Cloud round the lens is taken to be this deep at most, for the peaks and for the sky alike (metres). */
export const CLOUD_REACH = 420;

export const AIR_GLSL = /* glsl */ `
const float CLOUD_REACH = 420.0;
uniform vec3 uHere, uSunTo, uAirCol, uAirSun, uWhiteCol; uniform float uHaze, uWhite, uClock; uniform highp sampler2D tShade;
${HEIGHT_GLSL}
${PUFFS_GLSL}
vec2 ground(vec3 rel){ return vec2(rel.x + uHere.x, uHere.z - rel.z); }
/** 1 in the sun, 0 behind a mountain. The edge is soft, as the sun is not a point. */
float inSun(vec3 rel){
  vec2 q = nearQ(ground(rel)) / vec2(${NEAR.w.toFixed(1)}, ${NEAR.h.toFixed(1)}); if (min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)) < 0.0) return smoothstep(-0.02, 0.03, uSunTo.y);
  float top = texture2D(tShade, q).r;
  // Before sunrise the light passes over our heads: the Earth's own edge shades all but the highest tops.
  if (uSunTo.y < 0.0) top = max(top, uSunTo.y * uSunTo.y * 3185500.0); return smoothstep(-26.0, 34.0, rel.y + uHere.y - top);
}
/** Light and air between the lens and something \`rel\` (sky: far away). */
vec3 throughAir(vec3 c, vec3 eye, vec3 rel){
  vec3 v = rel - eye; float d = length(v); vec3 dir = v / max(d, 1e-3);
  float alt = uHere.y + eye.y; float rise = dir.y / 7400.0; float path = abs(rise) < 1e-7 ? d : (1.0 - exp(-clamp(rise * d, -9.0, 9.0))) / rise;
  float thin = exp(-alt / 7400.0); vec3 ray = vec3(5.8, 13.0, 30.0) * 1e-6 * thin;
  float hr = dir.y / 900.0; float hp = abs(hr) < 1e-7 ? d : (1.0 - exp(-clamp(hr * d, -9.0, 9.0))) / hr;
  float mist = uHaze * exp(-max(alt - 3000.0, -500.0) / 900.0);
  vec3 tau = ray * path + mist * hp; vec3 t = exp(-tau);
  float s = max(dot(dir, uSunTo), 0.0); vec3 in_ = uAirCol + uAirSun * (0.09 * pow(s, 3.0) + 0.55 * pow(s, 24.0));
  c = c * t + in_ * (1.0 - t);
  return uWhite > 1e-5 ? mix(uWhiteCol * puffs(dir, uClock), c, exp(-uWhite * min(d, CLOUD_REACH))) : c;
}`;

/** Give a built-in material the mountain's light and air. Call before it is first drawn. */
export function outside(mat: THREE.Material, o: { still?: boolean } = {}) {
  if (mat.userData.outside || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
  mat.userData.outside = true;
  const before = mat.onBeforeCompile.bind(mat);
  const key = mat.customProgramCacheKey();
  (mat as THREE.MeshStandardMaterial).fog = false;
  mat.onBeforeCompile = (sh, r) => {
    before(sh, r);
    Object.assign(sh.uniforms, air);
    if (!/varying vec3 vRel;/.test(sh.vertexShader))
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRel;")
        .replace(
          "#include <fog_vertex>",
          `{ vec4 q = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  q = instanceMatrix * q;
#endif
  vRel = (modelMatrix * q).xyz; }`,
        );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vRel;\n${AIR_GLSL}`)
      .replace(
        "#include <lights_fragment_begin>",
        `float mountainSun = inSun(vRel);\n${THREE.ShaderChunk.lights_fragment_begin.replace(
          "getDirectionalLightInfo( directionalLight, directLight );",
          "getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= mountainSun;",
        )}`,
      )
      .replace(
        "#include <fog_fragment>",
        "gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vRel);",
      );
    void o;
  };
  mat.customProgramCacheKey = () => `outside|${key}`;
  mat.needsUpdate = true;
}
export function outdoors(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m) for (const one of Array.isArray(m) ? m : [m]) outside(one);
  });
}

/**
 * The mountains' shadows for one position of the sun: for every point of the map, the height up to which
 * it is shaded, found by walking from it towards the sun over the real ground.
 */
export class Shade {
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private last = new THREE.Vector3(9, 9, 9);
  constructor(lite: boolean) {
    this.target = new THREE.WebGLRenderTarget(lite ? 960 : 1280, lite ? 720 : 960, {
      type: THREE.HalfFloatType,
      format: THREE.RedFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...airUniforms() },
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform vec3 uSunTo; ${HEIGHT_GLSL}
        void main(){ vec2 p = vec2(${NEAR.W.toFixed(1)}, ${NEAR.N.toFixed(1)}) + vec2(vUv.x * ${(NEAR.w * NEAR.res).toFixed(1)}, -vUv.y * ${(NEAR.h * NEAR.res).toFixed(1)});
          float flat_ = max(length(uSunTo.xz), 1e-4); vec2 dir = vec2(uSunTo.x, -uSunTo.z) / flat_; float rise = uSunTo.y / flat_;
          float top = -1000.0; float s = 40.0;
          for (int i = 0; i < ${lite ? 110 : 190}; i++) { vec2 q = p + dir * s; float k = isNear(q); float h = k > 0.5 ? texelFetch(tNear, clamp(ivec2(nearQ(q)), ivec2(0), ivec2(${NEAR.w - 1}, ${NEAR.h - 1})), 0).r : texelFetch(tWide, clamp(ivec2(wideQ(q)), ivec2(0), ivec2(639, 479)), 0).r;
            top = max(top, h - s * rise); s += max(30.0, s * ${lite ? "0.05" : "0.028"}); }
          gl_FragColor = vec4(top, 0.0, 0.0, 1.0); }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
    air.tShade.value = this.target.texture;
  }
  update(r: THREE.WebGLRenderer) {
    if (this.last.distanceTo(air.uSunTo.value) < 0.004) return;
    this.last.copy(air.uSunTo.value);
    r.setRenderTarget(this.target);
    r.render(this.scene, this.cam);
    r.setRenderTarget(null);
  }
  dispose() {
    this.target.dispose();
    this.mat.dispose();
    air.tShade.value = null;
  }
}
