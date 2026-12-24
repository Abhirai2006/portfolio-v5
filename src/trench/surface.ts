/**
 * The sea's surface and the sky over it (V83).
 *
 * From above, water is a mirror at a glance and a window straight down (Fresnel). From below, the whole
 * sky is squeezed into a round window overhead, 97 degrees wide (Snell); outside it the surface is a
 * mirror of the reef's own blue. The waves bend every line of sight, so the sun breaks into dancing
 * light by itself: nothing here is painted on.
 */
import * as THREE from "three";
import { DOME, sea, SEA_GLSL, WAVE_GLSL } from "./sea";

/** The air: blue overhead, bright and hazy low down, fair-weather cloud, the sun; at night stars and a moon. */
export const airUniforms = {
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
  uZenith: { value: new THREE.Color(0.1, 0.26, 0.6) },
  uHorizon: { value: new THREE.Color(0.62, 0.77, 0.9) },
  /** How wide the disc of the sun (or moon) is drawn, as the cosine of its edge, and how bright. */
  uDisc: { value: new THREE.Vector2(0.99985, 60) },
  uCloud: { value: 1 },
  uStars: { value: 0 },
};
export const AIR_GLSL = /* glsl */ `
uniform vec3 uSunDir, uSunCol, uZenith, uHorizon; uniform vec2 uDisc; uniform float uCloud, uStars;
float aHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float aNoise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float aFbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * aNoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
vec3 airLook(vec3 d){
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, h), 0.62));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunCol * (0.05 * pow(s, 6.0) + 0.22 * pow(s, 90.0));
  vec2 p = d.xz / (h + 0.09) * 0.55;
  float base = aFbm(p + 3.7); float m = smoothstep(0.53, 0.7, base) * smoothstep(0.0, 0.1, h) * uCloud;
  float thick = smoothstep(0.55, 0.85, aFbm(p * 1.03 + uSunDir.xz * 0.12 + 3.7));
  c = mix(c, mix(uHorizon * 1.12 + uSunCol * 0.12, uHorizon * 0.62, thick * 0.75), m * 0.9);
  c += uSunCol * uDisc.y * smoothstep(uDisc.x - 0.00006, uDisc.x + 0.00006, dot(d, uSunDir)) * (1.0 - m * 0.95);
  if (uStars > 0.0) {
    vec2 g = vec2(atan(d.z, d.x) * 90.0, d.y * 120.0); vec2 id = floor(g); float r = aHash(id);
    vec2 at = fract(g) - 0.5 - (vec2(aHash(id + 3.0), aHash(id + 9.0)) - 0.5) * 0.7;
    c += vec3(0.8, 0.88, 1.0) * uStars * step(0.965, r) * smoothstep(0.1, 0.0, length(at)) * (0.4 + 2.2 * aHash(id + 5.0)) * smoothstep(0.02, 0.25, h) * (1.0 - m);
  }
  return c;
}`;

export function buildSurface(scene: THREE.Scene, lite: boolean) {
  const uniforms = { ...sea, ...airUniforms };
  // ── The sky (and, below the waterline, open water) ────────────────────────────────────────────
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `varying vec3 vDir; ${SEA_GLSL} ${AIR_GLSL}
        void main(){ vec3 d = normalize(vDir); vec3 eye = cameraPosition;
          vec3 s = eye + d * ${DOME.toFixed(2)}; bool under = uSplit > 0.5 ? s.y < wave(s.xz, uSeaTime).x : eye.y < 0.0;
          vec3 c = under || d.y < 0.0 ? veil(d, eye, 1e4) : airLook(d);
          gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);

  // ── The surface: fine near the lens, wide rings to the horizon ────────────────────────────────
  const rings = lite ? 90 : 150;
  const around = lite ? 96 : 160;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const r = 0.02 + 900 * Math.pow(j / rings, 4.2);
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (j < rings) {
        const p = j * around + i;
        const q = j * around + ((i + 1) % around);
        idx.push(p, q, p + around, q, q + around, p + around);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uAt: { value: new THREE.Vector2() } } as unknown as Record<
      string,
      THREE.IUniform
    >,
    side: THREE.DoubleSide,
    transparent: true,
    vertexShader: `uniform vec2 uAt; uniform float uSeaTime; varying vec3 vW; ${WAVE_GLSL}
      void main(){ vec3 p = position; p.xz += uAt; p.y = wave(p.xz, uSeaTime).x * smoothstep(260.0, 60.0, length(position.xz));
        vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec3 vW; ${SEA_GLSL} ${AIR_GLSL}
      float dBlend(float x){ return exp(-x * x); }
      void main(){
        vec3 v = vW - cameraPosition; float dist = length(v); vec3 d = v / dist;
        vec3 h = wave(vW.xz, uSeaTime);
        // Ripples too fine for the mesh, dying out with distance (they would only shimmer).
        float fine = exp(-dist * 0.045);
        vec2 r = (waveTile(vW.zx * 3.1 + 4.0, uSeaTime * 1.7).yz * 0.5 + waveTile(vW.xz * 7.3, uSeaTime * 2.6).yz * 0.35) * fine;
        vec3 n = normalize(vec3(-(h.y + r.x) * mix(0.55, 1.0, fine), 1.0, -(h.z + r.y) * mix(0.55, 1.0, fine)));
        vec3 s = cameraPosition + d * ${DOME.toFixed(2)};
        bool under = uSplit > 0.5 ? s.y < wave(s.xz, uSeaTime).x : cameraPosition.y < 0.0;
        if (dist < ${DOME.toFixed(2)}) discard;
        if (!under) {
          if (d.y > 0.02) discard;
          // From the air: sky mirrored at a glance, the reef showing through when looked down on.
          float c = max(dot(-d, n), 0.0); float F = 0.02 + 0.98 * pow(1.0 - c, 5.0);
          vec3 m = reflect(d, n); m.y = abs(m.y) + 0.01; vec3 sky = airLook(normalize(m));
          vec3 deep = waterLook(vec3(d.x, -0.6, d.z), -1.0) * 0.55;
          // Far off, looks run so flat that the water is its own colour under the mirror.
          float a = clamp(F + smoothstep(12.0, 70.0, dist) * 0.96, 0.0, 1.0);
          sky *= mix(0.42, 0.7, smoothstep(2.0, 30.0, dist)); vec3 col = (sky * F + deep * (a - F)) / max(a, 1e-3);
          col = mix(col, uAir, 1.0 - exp(-dist * 0.0016));
          gl_FragColor = vec4(col, a); return;
        }
        // From below: the look is bent into the air, or thrown back down if it is too flat.
        vec3 dn = -n; vec3 out_ = refract(d, dn, 1.333);
        float c = max(dot(d, n), 0.0); float k = 1.0 - 1.7769 * (1.0 - c * c);
        float F = k <= 0.0 ? 1.0 : 0.02 + 0.98 * pow(1.0 - sqrt(k), 5.0);
        vec3 back = waterLook(reflect(d, dn), -2.5) + uWater * 0.05;
        vec3 sky = k <= 0.0 ? vec3(0.0) : min(airLook(normalize(out_)), vec3(26.0)) * vec3(0.72, 0.95, 1.0);
        vec3 col = mix(sky, back, F);
        vec3 t = exp(-uC * dist * 0.8);
        gl_FragColor = vec4(col * t + veil(d, cameraPosition, dist) * (1.0 - t), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  // ── The line of the water on the lens: a dark, bending rim with a bright edge ─────────────────
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: {
        ...uniforms,
        uTan: { value: new THREE.Vector2(1, 1) },
        uTurn: { value: new THREE.Matrix3() },
      } as unknown as Record<string, THREE.IUniform>,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vQ; uniform vec2 uTan; uniform mat3 uTurn; ${SEA_GLSL}
        void main(){ vec3 d = normalize(uTurn * vec3(vQ * uTan, -1.0)); vec3 s = cameraPosition + d * ${DOME.toFixed(2)};
          float e = s.y - wave(s.xz, uSeaTime).x; float w = 0.0062;
          float rim = exp(-pow((e + w * 0.4) / w, 2.0)); float edge = exp(-pow((e - w * 0.9) / (w * 0.32), 2.0));
          vec3 c = uWater * 0.25 * rim + vec3(0.75, 0.9, 1.0) * edge * 0.7; float a = clamp(rim * 0.8 + edge * 0.55, 0.0, 1.0);
          if (a < 0.004) discard; gl_FragColor = vec4(c / max(a, 1e-3), a); }`,
    }),
  );
  line.frustumCulled = false;
  line.renderOrder = 20;
  scene.add(line);
  const lu = (line.material as THREE.ShaderMaterial).uniforms;

  return {
    dome,
    mesh,
    update(camera: THREE.PerspectiveCamera) {
      const step = 0.5;
      mat.uniforms.uAt.value.set(
        Math.round(camera.position.x / step) * step,
        Math.round(camera.position.z / step) * step,
      );
      dome.position.copy(camera.position);
      line.visible = sea.uSplit.value > 0.5;
      if (line.visible) {
        const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        lu.uTan.value.set(t * camera.aspect, t);
        lu.uTurn.value.setFromMatrix4(camera.matrixWorld);
      }
    },
  };
}
