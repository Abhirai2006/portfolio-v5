/**
 * The water of the reef (V83): how light gets in, what it does on the way, and what the eye sees through
 * it. Everything under water takes its light from here, so the sea, the reef and the animals agree.
 *
 *   waves      a sum of sines that repeats every TILE metres, written once in GLSL and once here
 *   caustics   the bright moving net on a shallow sea floor, worked out as nature does it: a sheet of
 *              light bent at the waves; where it bunches up it is bright (after Evan Wallace's method)
 *   depth      red goes first, then green: sunlight is dimmed by exp(-Kd · depth) for each colour, and
 *              what lies further off fades into the water's own blue by exp(-c · distance)
 *   immerse    puts all that into an ordinary three.js material (`immerse(root)` for a whole scene)
 *
 * The coefficients are of the kind measured in clear tropical water, with red let through a little
 * further than in nature, as an underwater photographer's filter does.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";

/** The waves repeat after this many metres (and so do the caustics). */
export const TILE = 9;

type Wave = { kx: number; kz: number; a: number; w: number; ph: number };
/** Whole numbers of waves per tile, so the pattern has no seam; speeds are those of real water waves. */
const WAVES: Wave[] = (() => {
  const r = rng(77);
  const out: Wave[] = [];
  const wind = 0.6;
  for (let i = 0; i < 15; i++) {
    const n = 1.2 + Math.pow(i / 14, 1.35) * 17;
    const th = wind + (r() - 0.5) * 2.5;
    let nx = Math.round(Math.cos(th) * n);
    const nz = Math.round(Math.sin(th) * n);
    if (!nx && !nz) nx = 1;
    const k = (2 * Math.PI * Math.hypot(nx, nz)) / TILE;
    out.push({
      kx: (2 * Math.PI * nx) / TILE,
      kz: (2 * Math.PI * nz) / TILE,
      a: (0.052 / Math.pow(k, 1.12)) * (0.75 + r() * 0.5),
      w: Math.sqrt(9.81 * k * (1 + k * k * 7.4e-6)),
      ph: r() * 6.283,
    });
  }
  return out;
})();
/** A long, low swell under them (not in the caustics). */
const SWELL: Wave[] = [
  { kx: 0.21, kz: 0.33, a: 0.05, w: 1.95, ph: 0.4 },
  { kx: -0.11, kz: 0.47, a: 0.035, w: 2.18, ph: 2.1 },
];

export function waveHeight(x: number, z: number, t: number) {
  let h = 0;
  for (const s of WAVES) h += s.a * Math.sin(s.kx * x + s.kz * z + s.w * t + s.ph);
  for (const s of SWELL) h += s.a * Math.sin(s.kx * x + s.kz * z + s.w * t + s.ph);
  return h;
}

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : n.toFixed(5));
/** (height, d/dx, d/dz) of the water at p. `waveTile` is the part that repeats; `wave` adds the swell. */
export const WAVE_GLSL = /* glsl */ `
vec3 waveOne(vec2 p, vec2 k, float a, float ph){ float s = dot(p, k) + ph; return vec3(a * sin(s), a * cos(s) * k); }
vec3 waveTile(vec2 p, float t){ vec3 h = vec3(0.0);
${WAVES.map((s) => `  h += waveOne(p, vec2(${f(s.kx)}, ${f(s.kz)}), ${f(s.a)}, ${f(s.ph)} + ${f(s.w)} * t);`).join("\n")}
  return h; }
vec3 wave(vec2 p, float t){ vec3 h = waveTile(p, t);
${SWELL.map((s) => `  h += waveOne(p, vec2(${f(s.kx)}, ${f(s.kz)}), ${f(s.a)}, ${f(s.ph)} + ${f(s.w)} * t);`).join("\n")}
  return h; }`;

/** One set of values, shared by every material in the sea. */
export const sea = {
  uSeaTime: { value: 0 },
  /** Loss per metre going down, and per metre of looking through it. */
  uKd: { value: new THREE.Vector3(0.062, 0.026, 0.019) },
  uC: { value: new THREE.Vector3(0.1, 0.045, 0.037) },
  /** The water's own light: its blue just under the surface, and the sun's glow in it. */
  uWater: { value: new THREE.Color(0.05, 0.42, 0.62) },
  uGlow: { value: new THREE.Color(0.3, 0.7, 0.75) },
  /** The sun as seen from under water (bent towards overhead), and how high the bright net shows. */
  uSunIn: { value: new THREE.Vector3(0, 1, 0) },
  uNet: { value: 1 },
  tNet: { value: null as THREE.Texture | null },
  /** 1 while the lens is at the waterline (the opening): work out which part of each look is wet. */
  uSplit: { value: 1 },
  /** What the air above looks like at the horizon. */
  uAir: { value: new THREE.Color(0.6, 0.75, 0.88) },
};
export const seaUniforms = () => sea as unknown as Record<string, THREE.IUniform>;

/** How far from the lens the glass of the camera's dome is: the line of the water is drawn on it. */
export const DOME = 0.32;

export const SEA_GLSL = /* glsl */ `
uniform float uSeaTime, uNet, uSplit; uniform vec3 uKd, uC, uWater, uGlow, uSunIn, uAir; uniform sampler2D tNet;
${WAVE_GLSL}
/** The colour of open water in a direction, seen from a height y (negative under water). */
vec3 waterLook(vec3 dir, float y){
  float up = dir.y; vec3 down = exp(-uKd * max(-y, 0.0));
  float g = mix(0.13, 0.86, smoothstep(-0.85, 0.75, up)) + 0.4 * smoothstep(0.35, 1.0, up);
  float s = max(dot(dir, uSunIn), 0.0);
  return down * (uWater * g + uGlow * (0.16 * pow(s, 5.0) + 0.5 * pow(s, 28.0)));
}
/** The veil's colour over a look d metres long: it comes from about halfway along what can be seen. */
vec3 veil(vec3 dir, vec3 eye, float d){ return waterLook(dir, min(eye.y + dir.y * min(d * 0.45, 9.0), 0.0)); }
/** Metres of a look from the lens to w that are under water. */
float wetPath(vec3 eye, vec3 w){
  vec3 v = w - eye; float d = length(v);
  if (uSplit < 0.5) return d;
  vec3 s = eye + v / d * ${DOME.toFixed(2)};
  float y0 = s.y - wave(s.xz, uSeaTime).x, y1 = w.y;
  if (y0 < 0.0) return y1 <= 0.0 ? d : d * clamp(y0 / (y0 - y1), 0.0, 1.0);
  return y1 < 0.0 ? d * clamp(-y1 / (y0 - y1), 0.0, 1.0) : 0.0;
}
/** Sunlight left at a point: dimmed by depth, gathered into the bright net. */
vec3 sunAtDepth(vec3 w){
  float deep = max(-w.y, 0.0); if (w.y > 0.02) return vec3(1.0);
  vec2 at = (w.xz + uSunIn.xz / max(uSunIn.y, 0.3) * deep) / ${TILE.toFixed(1)};
  float blur = clamp(deep * 0.13 - 0.4, 0.0, 4.0);
  // Blue is bent a little more than red: the net has the faintest coloured edges.
  float cr = texture2D(tNet, at, blur).r, cb = texture2D(tNet, at + 0.0022, blur).r;
  vec3 net = vec3(cr, mix(cr, cb, 0.5), cb);
  float far = smoothstep(40.0, 14.0, length(cameraPosition - w));
  net = mix(vec3(1.0), net, uNet * far * smoothstep(0.0, 0.9, deep) / (1.0 + deep * 0.03));
  return exp(-uKd * deep / max(uSunIn.y, 0.45)) * net;
}
vec3 throughSea(vec3 c, vec3 eye, vec3 w){
  float d = wetPath(eye, w); vec3 dir = normalize(w - eye);
  vec3 t = exp(-uC * d); 
  vec3 wet = c * t + veil(dir, eye, d) * (1.0 - t);
  if (uSplit > 0.5) { float dry = length(w - eye) - d; wet = mix(wet, uAir, 1.0 - exp(-dry * 0.0011)); }
  return wet;
}`;

/** Give a built-in material the sea's light and the sea's veil. Call before it is first drawn. */
export function wet(mat: THREE.Material) {
  if (mat.userData.wet || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
  mat.userData.wet = true;
  const before = mat.onBeforeCompile.bind(mat);
  // (Read now: the default key is the text of the maker's own patch, which is about to be wrapped.)
  const key = mat.customProgramCacheKey();
  (mat as THREE.MeshStandardMaterial).fog = false;
  mat.onBeforeCompile = (sh, r) => {
    before(sh, r);
    Object.assign(sh.uniforms, sea);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSea;")
      .replace(
        "#include <fog_vertex>",
        `{ vec4 q = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  q = instanceMatrix * q;
#endif
  vSea = (modelMatrix * q).xyz; }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vSea;\n${SEA_GLSL}`)
      .replace(
        "#include <lights_fragment_begin>",
        THREE.ShaderChunk.lights_fragment_begin.replace(
          "getDirectionalLightInfo( directionalLight, directLight );",
          "getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= seaSun;",
        ),
      )
      .replace(
        "#include <map_fragment>",
        "vec3 seaSun = sunAtDepth(vSea);\n#include <map_fragment>",
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
{ vec3 seaSky = exp(-uKd * max(-vSea.y, 0.0)); reflectedLight.indirectDiffuse *= seaSky; reflectedLight.indirectSpecular *= seaSky; }`,
      )
      .replace(
        "#include <fog_fragment>",
        "gl_FragColor.rgb = throughSea(gl_FragColor.rgb, cameraPosition, vSea);",
      );
  };
  mat.customProgramCacheKey = () => `wet|${key}`;
  mat.needsUpdate = true;
}

export function immerse(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m) for (const one of Array.isArray(m) ? m : [m]) wet(one);
  });
}

/** The caustics, drawn each frame into a small repeating picture (1 is even light). */
export class Caustics {
  readonly target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  private mat: THREE.ShaderMaterial;

  constructor(lite: boolean) {
    const size = lite ? 256 : 512;
    this.target = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
    });
    const n = lite ? 110 : 190;
    const g = new THREE.PlaneGeometry(1.5, 1.5, n, n).translate(0.5, 0.5, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uSeaTime: sea.uSeaTime, uSunIn: sea.uSunIn, uReach: { value: 2.6 } },
      vertexShader: /* glsl */ `uniform float uSeaTime, uReach; uniform vec3 uSunIn; varying vec2 vOld, vNew; ${WAVE_GLSL}
        void main(){
          vec2 p = position.xy * ${TILE.toFixed(1)}; vec3 h = waveTile(p, uSeaTime);
          // Light from overhead, bent at the sloping water, lands a little to the side.
          vec3 n = normalize(vec3(-h.y, 1.0, -h.z)); vec3 r = refract(vec3(0.0, -1.0, 0.0), n, 0.75);
          vec2 q = p + r.xz / -r.y * uReach; vOld = p; vNew = q;
          gl_Position = vec4(q / ${TILE.toFixed(1)} * 2.0 - 1.0, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec2 vOld, vNew;
        void main(){ float a = length(dFdx(vOld)) * length(dFdy(vOld)); float b = length(dFdx(vNew)) * length(dFdy(vNew));
          float k = clamp(a / max(b, 1e-6), 0.0, 9.0); gl_FragColor = vec4(vec3(k * 0.98), 1.0); }`,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    sea.tNet.value = this.target.texture;
  }

  render(r: THREE.WebGLRenderer) {
    const colour = r.getClearColor(new THREE.Color());
    const alpha = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.target);
    r.clear();
    r.render(this.scene, this.cam);
    r.setRenderTarget(null);
    r.setClearColor(colour, alpha);
  }

  dispose() {
    this.target.dispose();
    this.mat.dispose();
    (this.scene.children[0] as THREE.Mesh).geometry.dispose();
    sea.tNet.value = null;
  }
}
