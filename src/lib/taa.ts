/**
 * Temporal anti-aliasing with upscaling (V78). Each frame is drawn small, with the camera nudged by a
 * part of a pixel; this pass adds it to what the last frames showed, moved to where it belongs now
 * (from the depth and the two cameras). A few cheap frames then make one full-size picture with
 * smooth edges, which is what a laptop without a big graphics card needs in a forest of leaves.
 *
 * History that no longer fits what is there (something moved, or was uncovered) is pulled back to the
 * colours around the pixel, so swaying leaves and animals leave no trails.
 */
import * as THREE from "three";

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tNow, tDepth, tPast;
uniform vec2 uIn, uOut, uJitter, uTan; uniform float uNear, uFar, uFresh; uniform mat4 uBack;
varying vec2 vUv;
// Colours are weighed as film would show them, so one very bright sample does not sparkle.
vec3 squeeze(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 release(vec3 c){ return c / max(1e-3, 1.0 - max(c.r, max(c.g, c.b))); }
vec3 past(vec2 uv){
  // Catmull-Rom in five taps: history stays sharp however often it is moved.
  vec2 p = uv * uOut; vec2 c = floor(p - 0.5) + 0.5; vec2 f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w = w1 + w2; vec2 m = (c + w2 / w) / uOut, a = (c - 1.0) / uOut, b = (c + 2.0) / uOut;
  vec4 s = vec4(texture2D(tPast, m).rgb, 1.0) * w.x * w.y;
  s += vec4(texture2D(tPast, vec2(m.x, a.y)).rgb, 1.0) * w.x * w0.y;
  s += vec4(texture2D(tPast, vec2(a.x, m.y)).rgb, 1.0) * w0.x * w.y;
  s += vec4(texture2D(tPast, vec2(b.x, m.y)).rgb, 1.0) * w3.x * w.y;
  s += vec4(texture2D(tPast, vec2(m.x, b.y)).rgb, 1.0) * w.x * w3.y;
  return max(s.rgb / s.a, 0.0);
}
void main(){
  // Where this pixel's own point lies among the samples of the small, nudged frame.
  vec2 p = vUv * uIn + uJitter; vec2 c = floor(p) + 0.5;
  vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0), lo = vec3(1e3), hi = vec3(0.0);
  float n = 0.0, near = 1.0, best = 0.0; vec2 at = c;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 q = c + vec2(float(x), float(y)); vec2 uv = q / uIn;
    vec3 s = squeeze(max(texture2D(tNow, uv).rgb, 0.0));
    vec2 d = q - p; float w = exp(-dot(d, d) * 2.3);
    sum += s * w; n += w; best = max(best, w);
    m1 += s; m2 += s * s; lo = min(lo, s); hi = max(hi, s);
    float z = texture2D(tDepth, uv).x; if (z < near) { near = z; at = q; }
  }
  vec3 now = sum / n; m1 /= 9.0; m2 = sqrt(max(m2 / 9.0 - m1 * m1, 0.0));
  // The nearest thing around decides the motion, so outlines move with what they belong to.
  float dist = near >= 1.0 ? uFar : -perspectiveDepthToViewZ(near, uNear, uFar);
  vec4 h = uBack * vec4((vUv * 2.0 - 1.0) * uTan * dist, -dist, 1.0);
  vec2 was = h.xy / h.w * 0.5 + 0.5;
  bool lost = uFresh > 0.5 || h.w <= 0.0 || was.x < 0.0 || was.y < 0.0 || was.x > 1.0 || was.y > 1.0;
  if (lost) { gl_FragColor = vec4(release(now), 1.0); return; }
  vec3 old = squeeze(past(was));
  vec3 a = max(lo, m1 - m2 * 1.35), b = min(hi, m1 + m2 * 1.35);
  a = min(a, now); b = max(b, now);
  old = clamp(old, a, b);
  // A sample right on the pixel counts for more than one beside it; a moving picture leans on now.
  float speed = length((was - vUv) * uOut);
  float k = mix(0.045, 0.13, best) + 0.05 * clamp(speed / 12.0, 0.0, 1.0);
  gl_FragColor = vec4(release(mix(old, now, k)), 1.0);
}`;

const halton = (i: number, b: number) => {
  let f = 1;
  let r = 0;
  while (i > 0) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
};
/** Sixteen places inside a pixel, evenly spread, -0.5..0.5. */
export const NUDGES = Array.from({ length: 16 }, (_, i) => [
  halton(i + 1, 2) - 0.5,
  halton(i + 1, 3) - 0.5,
]);

export class Temporal {
  private a: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget;
  private n = 0;
  private fresh = true;
  private jitter = new THREE.Vector2();
  /** Last frame's camera: world to clip. */
  private last = new THREE.Matrix4();
  private vp = new THREE.Matrix4();
  readonly mat: THREE.ShaderMaterial;

  constructor() {
    const t = () =>
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.a = t();
    this.b = t();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tNow: { value: null },
        tDepth: { value: null },
        tPast: { value: null },
        uIn: { value: new THREE.Vector2(1, 1) },
        uOut: { value: new THREE.Vector2(1, 1) },
        uJitter: { value: this.jitter },
        uTan: { value: new THREE.Vector2(1, 1) },
        uNear: { value: 0.1 },
        uFar: { value: 1000 },
        uFresh: { value: 1 },
        uBack: { value: new THREE.Matrix4() },
      },
    });
  }

  /** The size frames are drawn at, and the size of the finished picture. */
  setSize(inW: number, inH: number, outW: number, outH: number) {
    this.mat.uniforms.uIn.value.set(inW, inH);
    const out = this.mat.uniforms.uOut.value as THREE.Vector2;
    if (out.x === outW && out.y === outH) return;
    out.set(outW, outH);
    this.a.setSize(outW, outH);
    this.b.setSize(outW, outH);
    this.fresh = true;
  }

  /** Forget the past (after a jump to another place). */
  reset() {
    this.fresh = true;
  }

  /** Nudge the camera for this frame. `steady` must follow once everything is drawn. */
  nudge(camera: THREE.PerspectiveCamera) {
    const [x, y] = NUDGES[this.n++ % NUDGES.length];
    const { uIn, uTan, uBack, uNear, uFar } = this.mat.uniforms;
    this.jitter.set(x, y);
    camera.updateMatrixWorld();
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    (uBack.value as THREE.Matrix4).multiplyMatrices(this.last, camera.matrixWorld);
    this.last.copy(this.vp);
    const t = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2);
    uTan.value.set(t * camera.aspect, t);
    uNear.value = camera.near;
    uFar.value = camera.far;
    // Moves the picture by (x, y) of its small pixels.
    const e = camera.projectionMatrix.elements;
    e[8] -= (2 * x) / uIn.value.x;
    e[9] -= (2 * y) / uIn.value.y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  steady(camera: THREE.PerspectiveCamera) {
    camera.updateProjectionMatrix();
  }

  /** Add this frame to the picture; `draw` runs a full-frame pass. */
  resolve(
    now: THREE.Texture,
    depth: THREE.Texture | null,
    draw: (mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => void,
  ) {
    const u = this.mat.uniforms;
    u.tNow.value = now;
    u.tDepth.value = depth;
    u.tPast.value = this.a.texture;
    u.uFresh.value = this.fresh ? 1 : 0;
    draw(this.mat, this.b);
    this.fresh = false;
    [this.a, this.b] = [this.b, this.a];
    return this.a;
  }

  dispose() {
    this.a.dispose();
    this.b.dispose();
    this.mat.dispose();
  }
}
