/**
 * The sea of cloud that fills the valleys (V85). It is a real layer of thickness between two heights: each
 * line of sight walks through it, so it lies in the valleys, laps against the slopes and lets the peaks
 * stand out. Its billows come from a small block of noise made here.
 */
import * as THREE from "three";
import { aim, base, material, RAY } from "@/lib/air";
import { rng } from "@/forest/physics";
import { AIR_GLSL, airUniforms } from "./thinair";

/** A block of soft noise that repeats: big rounds with smaller ones on them. */
function block() {
  const S = 48;
  const out = new Uint8Array(S * S * S);
  const r = rng(17);
  const sum = new Float32Array(S * S * S);
  // Worley noise (distance to scattered points), inverted: it swells like cumulus.
  for (const [cells, amp] of [
    [4, 0.6],
    [8, 0.28],
    [16, 0.12],
  ]) {
    const pts = Array.from({ length: cells ** 3 }, () => [r(), r(), r()]);
    for (let z = 0; z < S; z++)
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const px = (x / S) * cells;
          const py = (y / S) * cells;
          const pz = (z / S) * cells;
          const ix = Math.floor(px);
          const iy = Math.floor(py);
          const iz = Math.floor(pz);
          let d = 9;
          for (let c = -1; c <= 1; c++)
            for (let b = -1; b <= 1; b++)
              for (let a = -1; a <= 1; a++) {
                const w = (v: number) => ((v % cells) + cells) % cells;
                const p = pts[(w(iz + c) * cells + w(iy + b)) * cells + w(ix + a)];
                const dx = ix + a + p[0] - px;
                const dy = iy + b + p[1] - py;
                const dz = iz + c + p[2] - pz;
                d = Math.min(d, dx * dx + dy * dy + dz * dz);
              }
          sum[(z * S + y) * S + x] += amp * (1 - Math.min(1, Math.sqrt(d)));
        }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, sum[i] * 330);
  const t = new THREE.Data3DTexture(out, S, S, S);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export function makeClouds(lite: boolean) {
  const u = {
    ...base(),
    ...airUniforms(),
    tBillow: { value: block() as THREE.Texture },
    /** Bottom and top of the layer (metres above the sea), how full it is (0..1), how dense (per metre). */
    uLayer: { value: new THREE.Vector4(3000, 3600, 0.5, 0.02) },
    uLit: { value: new THREE.Color(1, 1, 1) },
    uDim: { value: new THREE.Color(0.3, 0.35, 0.45) },
  };
  const steps = lite ? 22 : 44;
  const mat = material(
    u,
    `${RAY.replace("uniform vec3 uSunDir; ", "uniform vec3 uSunDir; ")}
    precision highp sampler3D; uniform sampler3D tBillow; uniform vec4 uLayer; uniform vec3 uLit, uDim; ${AIR_GLSL}
    float full(vec3 p, float far){ // p: metres from here; the height in the layer goes 0..1
      float y = (p.y + uHere.y - uLayer.x) / (uLayer.y - uLayer.x); if (y <= 0.0 || y >= 1.0) return 0.0;
      vec3 q = vec3(p.x + uHere.x, p.y * 1.7, p.z - uHere.z) + vec3(uClock * 3.0, 0.0, uClock * 1.2);
      float big = texture(tBillow, q / 9100.0).r; float mid = texture(tBillow, q / 2300.0 + 0.3).r; float n = big * 0.55 + mid * 0.45;
      if (far < 9000.0) n = mix(n, n * 0.72 + 0.28 * texture(tBillow, q / 520.0).r, smoothstep(9000.0, 3000.0, far));
      if (far < 1500.0) n = mix(n, n * 0.8 + 0.2 * texture(tBillow, q / 130.0).r, smoothstep(1500.0, 400.0, far));
      float shape = smoothstep(0.0, 0.12, y) * (1.0 - y * y); return clamp((n + shape * 0.62 - (1.28 - uLayer.z)) * 4.0, 0.0, 1.0); }
    void main(){
      vec3 r = ray(); float len = length(r); vec3 d = r / len; float end = min(sceneFar(vec2(0.0)) * len, 70000.0);
      float a = (uLayer.x - uHere.y - uEye.y) / d.y, b = (uLayer.y - uHere.y - uEye.y) / d.y; float t0 = max(0.0, min(a, b)), t1 = min(end, max(a, b));
      gl_FragColor = vec4(0.0); if (t1 <= t0 || uLayer.w <= 0.0) return;
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uClock * 7.0) * 61.0, vec2(0.06711056, 0.00583715))));
      float span = t1 - t0; float through = 1.0; vec3 sum = vec3(0.0); float where = 0.0, seen = 0.0;
      float c = dot(d, uSunTo); float ph = 0.35 + 0.65 * phase(c, 0.55) * 0.35 + 0.25 * phase(c, -0.2);
      for (int i = 0; i < ${steps}; i++) { float k = (float(i) + j) / ${steps.toFixed(1)}; float at = t0 + span * k * k; float dt = span * 2.0 * k / ${steps.toFixed(1)}; vec3 p = uEye + d * at;
        float n = full(p, at); if (n > 0.004) {
          float dens = n * uLayer.w; float dim = exp(-dens * dt);
          // How deep in the cloud this point is, towards the sun: two looks are enough.
          float up = full(p + uSunTo * 120.0, at) + 0.8 * full(p + uSunTo * 330.0, at); float lit = exp(-up * 1.5) * 0.9 + 0.1; float y = (p.y + uHere.y - uLayer.x) / (uLayer.y - uLayer.x);
          vec3 col = uLit * lit * ph * inSun(p) + uDim * (0.45 + 0.75 * y);
          sum += through * (1.0 - dim) * col; where += through * (1.0 - dim) * at; seen += through * (1.0 - dim); through *= dim; if (through < 0.015) break; } }
      float cover = 1.0 - through; if (seen > 1e-4) { vec3 far = throughAir(sum / seen, uEye, uEye + d * (where / seen)); sum = far * seen; }
      gl_FragColor = vec4(sum, cover) * exp(-uWhite * 60.0);
    }`,
  );
  return {
    mat,
    layer: u.uLayer.value,
    lit: u.uLit.value,
    dim: u.uDim.value,
    update(camera: THREE.PerspectiveCamera) {
      mat.visible = u.uLayer.value.w > 0;
      if (mat.visible) aim(u, camera);
    },
    dispose() {
      u.tBillow.value.dispose();
    },
  };
}
