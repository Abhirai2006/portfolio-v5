/**
 * A camera that behaves like a real one (DECISIONS V2): the scene is rendered in linear HDR,
 * then blurred with a thin-lens depth of field (circle of confusion from focal length, f-number
 * and focus distance, the same formula as physics.ts), then tone-mapped (ACES) with a gentle
 * vignette and film grain. Used by ForestStage.ts and SaharaStage.ts.
 *
 * Between the scene and the lens (V77):
 *   crevices   ambient occlusion: corners and folds get less of the sky's light (not on phones)
 *   air        a half-size layer drawn knowing how far off everything is, so mist and spray fade softly
 *              into what they touch, and beams of light and low haze (air.ts) stop at what they hit
 *   glare      bloom: what is brighter than the film can hold spills a little light round itself
 *
 * Frames are drawn smaller than the screen and gathered over time into a sharp one (lib/taa.ts).
 */
import * as THREE from "three";
import { Temporal } from "@/lib/taa";

const FULLSCREEN = new THREE.PlaneGeometry(2, 2);
const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Pass 1: colour + signed circle of confusion (pixels) in alpha. Negative = in front of the focus plane. */
const COC_FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float uNear, uFar, uFocus, uFocal, uFNumber, uSensorH, uResY, uMaxCoc;
uniform sampler2D tAir, tAo; uniform float uAir, uAo, uWhole; uniform vec2 uHalf;
varying vec2 vUv;
void main(){
  // (Alpha: 1 for solid things; less where falling water covers them, which hides their crevices.)
  vec4 c4 = texture2D(tColor, vUv); vec3 c = c4.rgb;
  float z = texture2D(tDepth, vUv).x;
  float d = z >= 1.0 ? 1e5 : -perspectiveDepthToViewZ(z, uNear, uFar);
  if (uAo + uAir > 0.0) {
    // The half-size layers, taken from the neighbours that lie at this pixel's own distance, so
    // nothing leaks across an outline.
    vec2 g = vUv / uHalf - 0.5; vec2 f = fract(g); vec2 b = (floor(g) + 0.5) * uHalf;
    vec4 A[4]; float O[4]; float D[4]; float W[4];
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(float(i & 1), float(i >> 1)); vec2 q = b + o * uHalf;
      // (A half-size pixel's middle is the corner of four: a quarter back lies in the middle of one.)
      float zq = texture2D(tDepth, q - 0.25 * uHalf).x; D[i] = zq >= 1.0 ? 1e5 : -perspectiveDepthToViewZ(zq, uNear, uFar);
      W[i] = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y);
      A[i] = uAir > 0.0 && uWhole < 0.5 ? texture2D(tAir, q) : vec4(0.0); O[i] = uAo > 0.0 ? texture2D(tAo, q).r : 1.0;
    }
    // Depth has hard steps where colour is smoothed (an outline's pixel is part near, part far), so the
    // layers are taken for this pixel's distance and its four neighbours', and averaged.
    vec4 air = vec4(0.0); float ao = 0.0; vec2 px = uHalf * 0.5;
    for (int n = 0; n < 5; n++) {
      vec2 o = n == 0 ? vec2(0.0) : n == 1 ? vec2(px.x, 0.0) : n == 2 ? vec2(-px.x, 0.0) : n == 3 ? vec2(0.0, px.y) : vec2(0.0, -px.y);
      float zn = texture2D(tDepth, vUv + o).x; float dn = zn >= 1.0 ? 1e5 : -perspectiveDepthToViewZ(zn, uNear, uFar);
      float k = n == 0 ? 0.34 : 0.165; float sum = 0.0; vec4 an = vec4(0.0); float on = 0.0;
      for (int i = 0; i < 4; i++) {
        float w = W[i] / (0.02 + abs(D[i] - dn) / min(dn, D[i])) + 1e-5;
        an += A[i] * w; on += O[i] * w; sum += w;
      }
      air += (uWhole > 0.5 ? texture2D(tAir, vUv + o) : an / sum) * k; ao += on / sum * k;
    }
    // (Bright surfaces are lit by the sun or scatter light within: crevices show less on them.)
    if (uAo > 0.0) c *= mix(1.0, ao, uAo * clamp(c4.a, 0.0, 1.0) * (1.0 - 0.75 * smoothstep(0.35, 1.1, max(c.r, max(c.g, c.b)))));
    if (uAir > 0.0) { c = c * (1.0 - clamp(air.a, 0.0, 1.0)) + air.rgb; }
  }
  float A = uFocal / uFNumber;
  float coc = A * uFocal * (d - uFocus) / (d * max(1e-5, uFocus - uFocal)); // metres on the sensor, signed
  float px = clamp(coc / uSensorH * uResY, -uMaxCoc, uMaxCoc);
  gl_FragColor = vec4(c, px);
}`;

/** Pass 2: gather bokeh (golden-angle disc). Near-field blur may spill over sharp pixels; far blur may not. */
const BLUR_FRAG = /* glsl */ `
uniform sampler2D tCoc; uniform vec2 uTexel; uniform float uMaxCoc;
varying vec2 vUv;
#define TAPS __TAPS__
void main(){
  vec4 center = texture2D(tCoc, vUv);
  float cc = center.a;
  vec3 acc = vec3(0.0); float wsum = 0.0;
  const float GA = 2.39996323;
  // The samples stay about as wide as this pixel's own blur, so a slight blur is as clean as a deep one.
  float wide = min(uMaxCoc, abs(cc) * 1.4 + 1.0);
  // Turned a little differently at each pixel, so the gaps between samples do not line up as torn
  // shapes; the next pass smooths what is left.
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  for (int i = 0; i < TAPS; i++) {
    float fi = float(i) + 0.5;
    float r = sqrt(fi / float(TAPS)) * wide;
    float a = fi * GA + turn;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
    vec4 s = texture2D(tCoc, uv);
    // A sample in front of the centre can cover it with its own blur; one behind is limited by the centre's.
    float sc = s.a < cc ? abs(s.a) : min(abs(s.a), abs(cc));
    float w = clamp(sc - r + 1.0, 0.0, 1.0);
    // Bright out-of-focus highlights read as bokeh discs, as through a real lens.
    float lum = dot(s.rgb, vec3(0.2126, 0.7152, 0.0722));
    w *= 1.0 + smoothstep(1.2, 4.0, lum) * smoothstep(2.0, 8.0, sc) * 2.0;
    acc += s.rgb * w; wsum += w;
  }
  vec3 col = wsum > 0.0 ? acc / wsum : center.rgb;
  // Tiny in-focus pixels keep their full detail.
  col = mix(center.rgb, col, smoothstep(0.35, 1.25, abs(cc)) );
  gl_FragColor = vec4(col, abs(cc));
}`;

/** Fill the gaps the disc of samples leaves: a small average among pixels about as blurred. */
const FILL_FRAG = /* glsl */ `
uniform sampler2D tCoc; uniform vec2 uTexel; uniform float uMaxCoc;
varying vec2 vUv;
void main(){
  vec4 c = texture2D(tCoc, vUv);
  float R = min(c.a * 0.35, uMaxCoc * sqrt(3.14159 / float(__TAPS__)) * 0.8);
  if (R > 0.4) {
    vec3 sum = c.rgb; float n = 1.0;
    for (int i = 0; i < 12; i++) {
      float fi = float(i) + 0.5; float a = fi * 2.39996323;
      vec4 s = texture2D(tCoc, vUv + vec2(cos(a), sin(a)) * sqrt(fi / 12.0) * R * uTexel);
      float w = smoothstep(0.35, 0.8, s.a / c.a);
      sum += s.rgb * w; n += w;
    }
    c.rgb = mix(c.rgb, sum / n, smoothstep(0.4, 1.2, R));
  }
  gl_FragColor = vec4(c.rgb, 1.0);
}`;

/** Crevices: how much of the sky each point sees past its neighbours (half size, then smoothed). */
const AO_FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tDepth; uniform float uNear, uFar; uniform vec2 uTan; uniform vec2 uHalf;
varying vec2 vUv;
float dist(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv - 0.25 * uHalf).x, uNear, uFar); }
vec3 at(vec2 uv){ float d = dist(uv); return vec3((uv * 2.0 - 1.0) * uTan * d, -d); }
void main(){
  vec3 P = at(vUv);
  if (-P.z > 60.0) { gl_FragColor = vec4(1.0); return; }
  // The surface's facing, from the nearer neighbour on each side (clean at outlines).
  vec3 r = at(vUv + vec2(uHalf.x, 0.0)) - P, l = P - at(vUv - vec2(uHalf.x, 0.0));
  vec3 u = at(vUv + vec2(0.0, uHalf.y)) - P, w = P - at(vUv - vec2(0.0, uHalf.y));
  vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(w.z) ? u : w));
  // Reach: a few centimetres for the frog on its leaf, a metre for the forest.
  float R = clamp(-P.z * 0.085, 0.006, 1.1);
  float px = R / (-P.z * uTan.y * 2.0);
  float phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float occ = 0.0;
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.5) / 14.0; float a = float(i) * 2.39996323 + phi;
    vec3 v = at(vUv + vec2(cos(a) * uTan.y / uTan.x, sin(a)) * k * px) - P;
    float vv = dot(v, v);
    occ += max(0.0, dot(N, v) / sqrt(vv + 1e-9) - 0.12) * max(0.0, 1.0 - vv / (R * R));
  }
  float ao = pow(clamp(1.0 - occ / 14.0 * 2.6, 0.0, 1.0), 1.25);
  gl_FragColor = vec4(mix(ao, 1.0, smoothstep(22.0, 60.0, -P.z)), 0.0, 0.0, 1.0);
}`;

/** Smooth a half-size layer over a 4 × 4 square, keeping to surfaces at the same distance. */
const SMOOTH_FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tSrc, tDepth; uniform float uNear, uFar; uniform vec2 uHalf;
varying vec2 vUv;
float dist(vec2 uv){ float z = texture2D(tDepth, uv - 0.25 * uHalf).x; return z >= 1.0 ? 1e4 : -perspectiveDepthToViewZ(z, uNear, uFar); }
void main(){
  float d = dist(vUv); vec4 s = vec4(0.0); float n = 0.0;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    vec2 q = vUv + (vec2(float(x), float(y)) - 1.5) * uHalf;
    float w = max(1e-4, 1.0 - abs(dist(q) - d) / d * 14.0);
    s += texture2D(tSrc, q) * w; n += w;
  }
  gl_FragColor = s / n;
}`;

/** Glare: what outshines the film, then smaller and smaller copies, added back up, wide and soft. */
const DOWN_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst;
varying vec2 vUv;
vec3 tap(vec2 o){
  vec3 c = min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.0));
  if (uFirst > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uFirst, uFirst * 2.4, l); c /= 1.0 + l * 0.12; }
  return c;
}
void main(){
  vec3 c = tap(vec2(0.0)) * 0.125;
  c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125;
  c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.0625;
  c += (tap(vec2(-2.0, -2.0)) + tap(vec2(2.0, -2.0)) + tap(vec2(-2.0, 2.0)) + tap(vec2(2.0, 2.0))) * 0.03125;
  gl_FragColor = vec4(c, 1.0);
}`;
const UP_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain;
varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i == 0 ? -1.0 : i == 1 ? 1.0 : 0.0, i == 2 ? -1.0 : i == 3 ? 1.0 : 0.0);
    c += texture2D(tSrc, vUv + o * uTexel).rgb * 2.0;
    c += texture2D(tSrc, vUv + (o + o.yx * vec2(1.0, -1.0)) * uTexel).rgb;
  }
  gl_FragColor = vec4(c / 16.0 * uGain, 1.0);
}`;

/** Pass 3: exposure, ACES tone map, sRGB, vignette, grain. */
const OUT_FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tSrc; uniform float uTime; uniform float uVignette; uniform float uGrain; uniform vec2 uRes;
uniform float uFlash; uniform float uHeat; uniform sampler2D tGlare; uniform float uGlare;
uniform sampler2D tDepth; uniform float uNear, uFar;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  // Heat shimmer (V71): hot air bends light more the more of it the light crosses, so only distant
  // ground wavers (from about 20 m, fully past 120 m); the sky and anything near stay still.
  vec2 uv = vUv;
  if (uHeat > 0.0) {
    float z = texture2D(tDepth, vUv).x;
    float far = z >= 1.0 ? 0.0 : smoothstep(20.0, 120.0, -perspectiveDepthToViewZ(z, uNear, uFar));
    float a = uHeat * far;
    uv.x += a * 0.0021 * sin(vUv.y * 230.0 + uTime * 9.0 + sin(vUv.x * 13.0 + uTime * 2.0));
    uv.y += a * 0.0011 * sin(vUv.x * 150.0 + uTime * 6.5);
  }
  vec3 c = texture2D(tSrc, uv).rgb;
  // Distant lightning (V71): the sky (top of frame) lights up blue-white, the scene a little.
  // Lightning lights the things themselves (and so their reflections); only the air far off turns pale.
  if (uFlash > 0.0) {
    float z = uNear * uFar / (uFar - texture2D(tDepth, vUv).r * (uFar - uNear));
    float air = (1.0 - exp(-z / 70.0)) * smoothstep(0.1, 0.9, vUv.y);
    c += uFlash * (c * vec3(2.3, 2.5, 2.9) + vec3(0.62, 0.72, 1.0) * 0.42 * air);
  }
  c += texture2D(tGlare, uv).rgb * uGlare;
  vec2 q = vUv - 0.5; q.x *= uRes.x / uRes.y;
  c *= mix(1.0, smoothstep(1.05, 0.25, length(q)), uVignette);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float n = hash(vUv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
  gl_FragColor.rgb += n * uGrain;
}`;

export type Lens = {
  /** Focus distance, metres. */
  focus: number;
  /** f-number (aperture). */
  fNumber: number;
  /** Key moments (V71): a lightning flash, 0..1, and heat shimmer, 0..1. */
  flash?: number;
  heat?: number;
};

/** What the stage gives the air layer: materials drawn over the whole frame, then things in the air. */
export type Air = {
  /** Beams, haze (air.ts). They write light already multiplied by its cover (premultiplied). */
  volume: THREE.ShaderMaterial | null;
  /** Mist and spray: drawn with the scene's camera; they fade by `airUniforms`. */
  scene: THREE.Scene;
  /** Draw the volume at full size, alone (cheap ones only): outlines against far haze stay smooth. */
  whole?: boolean;
};
/** For anything in the air layer: how far off the scene is behind it, and the layer's size. */
export const airUniforms = {
  tDepth: { value: null as THREE.Texture | null },
  uNear: { value: 0.1 },
  uFar: { value: 1000 },
  uAirRes: { value: new THREE.Vector2(1, 1) },
};
const LEVELS = 5;

export class Optics {
  air: Air = { volume: null, scene: new THREE.Scene() };
  /** Strength of the crevices' shade and of the glare, and how bright a thing must be to glare. */
  ao = 0.85;
  glare = 0.55;
  glareFrom = 1.1;
  /** Gathers small frames into the full-size picture (V78). */
  private taa = new Temporal();
  private half: {
    air: THREE.WebGLRenderTarget;
    ao: THREE.WebGLRenderTarget;
    tmp: THREE.WebGLRenderTarget;
  };
  /** The air at full size, when `air.whole` asks for it. */
  private whole: THREE.WebGLRenderTarget;
  private glow: THREE.WebGLRenderTarget[] = [];
  private aoMat: THREE.ShaderMaterial;
  private smoothMat: THREE.ShaderMaterial;
  private downMat: THREE.ShaderMaterial;
  private upMat: THREE.ShaderMaterial;
  scene: THREE.WebGLRenderTarget;
  coc: THREE.WebGLRenderTarget;
  blur: THREE.WebGLRenderTarget;
  private cocMat: THREE.ShaderMaterial;
  private blurMat: THREE.ShaderMaterial;
  private fillMat: THREE.ShaderMaterial;
  private outMat: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** Full-frame sensor height (24 mm): the focal length follows from the camera's field of view. */
  sensorH = 0.024;

  constructor(
    private renderer: THREE.WebGLRenderer,
    taps: number,
    private maxCoc: number,
    samples: number,
    private lite = false,
  ) {
    const opts = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.scene = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType),
    });
    this.coc = new THREE.WebGLRenderTarget(1, 1, opts);
    this.blur = new THREE.WebGLRenderTarget(1, 1, opts);
    const layer = () => new THREE.WebGLRenderTarget(1, 1, opts);
    this.half = { air: layer(), ao: layer(), tmp: layer() };
    this.whole = layer();
    for (let i = 0; i < LEVELS; i++) this.glow.push(layer());
    const common = { vertexShader: VERT, depthTest: false, depthWrite: false };
    this.cocMat = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: COC_FRAG,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        uNear: { value: 0.01 },
        uFar: { value: 1000 },
        uFocus: { value: 1 },
        uFocal: { value: 0.035 },
        uFNumber: { value: 2.8 },
        uSensorH: { value: this.sensorH },
        uResY: { value: 1 },
        uMaxCoc: { value: maxCoc },
        tAir: { value: null },
        tAo: { value: null },
        uAir: { value: 0 },
        uAo: { value: 0 },
        uWhole: { value: 0 },
        uHalf: { value: new THREE.Vector2(1, 1) },
      },
    });
    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ ...common, fragmentShader, uniforms });
    const lens = { tDepth: airUniforms.tDepth, uNear: airUniforms.uNear, uFar: airUniforms.uFar };
    const uHalf = { value: new THREE.Vector2(1, 1) };
    this.aoMat = pass(AO_FRAG, { ...lens, uHalf, uTan: { value: new THREE.Vector2(1, 1) } });
    this.smoothMat = pass(SMOOTH_FRAG, { ...lens, uHalf, tSrc: { value: null } });
    this.downMat = pass(DOWN_FRAG, {
      tSrc: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uFirst: { value: 0 },
    });
    this.upMat = pass(UP_FRAG, {
      tSrc: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uGain: { value: 1 },
    });
    this.upMat.blending = THREE.AdditiveBlending;
    this.upMat.transparent = true;
    this.blurMat = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: BLUR_FRAG.replace("__TAPS__", String(taps)),
      uniforms: {
        tCoc: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uMaxCoc: { value: maxCoc },
      },
    });
    this.fillMat = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: FILL_FRAG.replace("__TAPS__", String(taps)),
      uniforms: { ...this.blurMat.uniforms, tCoc: { value: this.blur.texture } },
    });
    this.outMat = new THREE.ShaderMaterial({
      ...common,
      fragmentShader: OUT_FRAG,
      toneMapped: true,
      uniforms: {
        tSrc: { value: null },
        uTime: { value: 0 },
        uVignette: { value: 0.55 },
        uGrain: { value: 0.018 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uFlash: { value: 0 },
        uHeat: { value: 0 },
        tGlare: { value: null },
        uGlare: { value: 0 },
        tDepth: { value: null },
        uNear: { value: 0.1 },
        uFar: { value: 1000 },
      },
    });
    this.quad = new THREE.Mesh(FULLSCREEN, this.cocMat);
    this.quad.frustumCulled = false;
  }

  /** The size frames are drawn at, and the size of the picture they make. */
  setSize(w: number, h: number, outW = w, outH = h) {
    this.taa.setSize(w, h, outW, outH);
    this.scene.setSize(w, h);
    this.coc.setSize(w, h);
    this.blur.setSize(w, h);
    this.blurMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.cocMat.uniforms.uResY.value = h;
    this.outMat.uniforms.uRes.value.set(outW, outH);
    const hw = Math.max(1, Math.ceil(w / 2));
    const hh = Math.max(1, Math.ceil(h / 2));
    for (const t of Object.values(this.half)) t.setSize(hw, hh);
    this.cocMat.uniforms.uHalf.value.set(1 / hw, 1 / hh);
    this.aoMat.uniforms.uHalf.value.set(1 / hw, 1 / hh);
    airUniforms.uAirRes.value.set(hw, hh);
    this.glow.forEach((t, i) => t.setSize(Math.max(1, hw >> (i + 1)), Math.max(1, hh >> (i + 1))));
    // Blur radius is defined at 900 px of height and scales with the render size.
    const k = h / 900;
    this.cocMat.uniforms.uMaxCoc.value = this.maxCoc * k;
    this.blurMat.uniforms.uMaxCoc.value = this.maxCoc * k;
  }

  /**
   * Compile every shader for this pipeline's own render target (a shader compiled for the screen has
   * another output format, and would be compiled again on the first frame), in the background, so the
   * loader keeps moving. Gives up waiting after a while: what is left compiles when it is first drawn.
   */
  async warm(scene: THREE.Scene, camera: THREE.Camera, wait = 15000) {
    const r = this.renderer;
    r.setRenderTarget(this.scene);
    const done = r.compileAsync(scene, camera).catch(() => {});
    r.setRenderTarget(null);
    await Promise.race([done, new Promise((ok) => setTimeout(ok, wait))]);
  }

  /** Draw one full-frame pass. */
  private draw(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quad, this.ortho);
  }

  /** The half-size layers: crevices, then the air. */
  private layers(camera: THREE.PerspectiveCamera) {
    const r = this.renderer;
    const u = this.cocMat.uniforms;
    airUniforms.tDepth.value = this.scene.depthTexture;
    airUniforms.uNear.value = camera.near;
    airUniforms.uFar.value = camera.far;
    u.uAo.value = this.lite ? 0 : this.ao;
    if (u.uAo.value > 0) {
      const t = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
      this.aoMat.uniforms.uTan.value.set(t * camera.aspect, t);
      this.draw(this.aoMat, this.half.tmp);
      this.smoothMat.uniforms.tSrc.value = this.half.tmp.texture;
      this.draw(this.smoothMat, this.half.ao);
      u.tAo.value = this.half.ao.texture;
    }
    const things = this.air.scene.children.some((o) => o.visible);
    const volume = this.air.volume?.visible ? this.air.volume : null;
    u.uAir.value = things || volume ? 1 : 0;
    if (!u.uAir.value) return;
    u.uWhole.value = this.air.whole ? 1 : 0;
    if (this.air.whole && volume) {
      this.whole.setSize(this.scene.width, this.scene.height);
      this.draw(volume, this.whole);
      u.tAir.value = this.whole.texture;
      return;
    }
    const colour = r.getClearColor(new THREE.Color());
    const alpha = r.getClearAlpha();
    const auto = r.autoClear;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.half.air);
    r.clear(true, false, false);
    if (volume) {
      this.draw(volume, this.half.tmp);
      this.smoothMat.uniforms.tSrc.value = this.half.tmp.texture;
      this.draw(this.smoothMat, this.half.air);
    }
    if (things) {
      r.autoClear = false;
      r.setRenderTarget(this.half.air);
      r.render(this.air.scene, camera);
    }
    r.autoClear = auto;
    r.setClearColor(colour, alpha);
    u.tAir.value = this.half.air.texture;
  }

  private glares(from: THREE.Texture, w: number, h: number) {
    const n = this.lite ? 4 : LEVELS;
    const d = this.downMat.uniforms;
    for (let i = 0; i < n; i++) {
      const src = i ? this.glow[i - 1] : null;
      d.tSrc.value = src ? src.texture : from;
      d.uTexel.value.set(1 / (src?.width ?? w / 2), 1 / (src?.height ?? h / 2));
      d.uFirst.value = i ? 0 : this.glareFrom;
      this.draw(this.downMat, this.glow[i]);
    }
    const u = this.upMat.uniforms;
    const auto = this.renderer.autoClear;
    this.renderer.autoClear = false;
    for (let i = n - 1; i > 0; i--) {
      u.tSrc.value = this.glow[i].texture;
      u.uTexel.value.set(1 / this.glow[i].width, 1 / this.glow[i].height);
      u.uGain.value = 0.8;
      this.draw(this.upMat, this.glow[i - 1]);
    }
    this.renderer.autoClear = auto;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, lens: Lens, time: number) {
    const r = this.renderer;
    this.taa.nudge(camera);
    r.setRenderTarget(this.scene);
    r.render(scene, camera);
    this.layers(camera);
    this.taa.steady(camera);
    const u = this.cocMat.uniforms;
    u.tColor.value = this.scene.texture;
    u.tDepth.value = this.scene.depthTexture;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uFocus.value = Math.max(lens.focus, camera.near * 2);
    u.uFocal.value =
      this.sensorH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
    u.uFNumber.value = lens.fNumber;
    this.quad.material = this.cocMat;
    r.setRenderTarget(this.coc);
    r.render(this.quad, this.ortho);
    this.blurMat.uniforms.tCoc.value = this.coc.texture;
    this.quad.material = this.blurMat;
    r.setRenderTarget(this.blur);
    r.render(this.quad, this.ortho);
    // (Into the lens target, which has done its work for this frame.)
    this.draw(this.fillMat, this.coc);
    const whole = this.taa.resolve(this.coc.texture, this.scene.depthTexture, (m, to) =>
      this.draw(m, to),
    );
    this.glares(whole.texture, this.coc.width, this.coc.height);
    this.outMat.uniforms.tGlare.value = this.glow[0].texture;
    this.outMat.uniforms.uGlare.value = this.glare;
    this.outMat.uniforms.tSrc.value = whole.texture;
    this.outMat.uniforms.uTime.value = time;
    this.outMat.uniforms.uFlash.value = lens.flash ?? 0;
    this.outMat.uniforms.uHeat.value = lens.heat ?? 0;
    this.outMat.uniforms.tDepth.value = this.scene.depthTexture;
    this.outMat.uniforms.uNear.value = camera.near;
    this.outMat.uniforms.uFar.value = camera.far;
    this.quad.material = this.outMat;
    r.setRenderTarget(null);
    r.render(this.quad, this.ortho);
  }

  /** The view has jumped: start the picture afresh. */
  cut() {
    this.taa.reset();
  }

  dispose() {
    this.taa.dispose();
    this.scene.dispose();
    this.coc.dispose();
    this.blur.dispose();
    for (const t of [...Object.values(this.half), this.whole, ...this.glow]) t.dispose();
    for (const m of [this.aoMat, this.smoothMat, this.downMat, this.upMat]) m.dispose();
    this.air.volume?.dispose();
    this.cocMat.dispose();
    this.blurMat.dispose();
    this.fillMat.dispose();
    this.outMat.dispose();
  }
}
