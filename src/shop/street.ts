/**
 * Outside (V95): a back street in Tokyo on a wet night. The road is a real mirror, roughened by its own
 * grain and by the rain; the light on it comes from the shop's windows and signs.
 */
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { rng } from "@/forest/physics";

export const night = { uClock: { value: 0 } };

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }`;

export function buildRoad(scene: THREE.Scene, lite: boolean) {
  const geo = new THREE.PlaneGeometry(16, 11).rotateX(-Math.PI / 2).translate(0, 0, 5.52);
  // (Reflector looks along its own +z, so the plane is laid flat by turning the object.)
  const flat = new THREE.PlaneGeometry(16, 11);
  geo.dispose();
  const road = new Reflector(flat, {
    textureWidth: lite ? 384 : 1024,
    textureHeight: lite ? 384 : 1024,
    clipBias: 0.002,
    multisample: 0,
    shader: {
      name: "WetRoad",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uClock: { value: 0 },
        uStep: { value: lite ? 5 : 9 },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix; varying vec4 vUvP; varying vec3 vW;
        void main(){ vUvP = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform float uClock, uStep; varying vec4 vUvP; varying vec3 vW;
        ${NOISE}
        // Rings where drops land, in cells that each keep their own time.
        vec2 rings(vec2 p){
          vec2 g = vec2(0.0);
          for (int k = 0; k < 2; k++) {
            vec2 q = p * (k == 0 ? 3.1 : 4.7) + float(k) * 17.3; vec2 c = floor(q);
            float r = h21(c + 3.7), t = fract(uClock * (0.7 + r * 0.6) + r * 7.0);
            vec2 o = q - c - 0.5 - (vec2(h21(c), h21(c + 9.1)) - 0.5) * 0.5; float d = length(o) + 1e-4;
            float w = sin((d - t * 0.45) * 60.0) * exp(-abs(d - t * 0.45) * 26.0) * (1.0 - t) * step(d, 0.5);
            g += o / d * w;
          }
          return g;
        }
        void main(){
          vec2 q = vW.xz;
          bool walk = q.y < 1.72;                       // the pavement: slabs; beyond the kerb, asphalt
          vec2 slab = vec2(q.x / 0.6 + 0.5 * mod(floor(q.y / 0.3), 2.0), q.y / 0.3); vec2 e = abs(fract(slab) - 0.5);
          float gap = walk ? smoothstep(0.468, 0.49, max(e.x, e.y * 1.0 - 0.012)) : 0.0;
          float grit = n2(q * 210.0) * 0.5 + n2(q * 90.0) * 0.5;
          float pool = smoothstep(0.50, 0.62, fbm2(q * vec2(0.55, 0.9) + 3.0)) * (walk ? 0.35 : 1.0);
          float tile = walk ? 0.75 + 0.5 * h21(floor(slab)) : 1.0;
          vec3 stone = (walk ? vec3(0.055, 0.056, 0.062) : vec3(0.022, 0.024, 0.029)) * tile * (0.55 + 0.9 * grit) * (1.0 - 0.5 * pool) * (1.0 - 0.6 * gap);
          // What the windows and signs throw on it.
          float near = 1.0 / (1.0 + q.y * q.y * 0.55);
          vec3 lit = vec3(1.0, 0.80, 0.56) * 5.4 * near * (exp(-pow((q.x + 1.95) / 1.15, 2.0)) + exp(-pow((q.x - 1.95) / 1.15, 2.0)) + 0.8 * exp(-pow(q.x / 0.7, 2.0)));
          lit += vec3(1.0, 0.20, 0.48) * 1.5 / (1.0 + dot(q - vec2(3.6, 1.1), q - vec2(3.6, 1.1)));
          lit += vec3(0.25, 0.75, 1.0) * 0.9 / (1.0 + 0.4 * dot(q - vec2(0.0, 1.6), q - vec2(0.0, 1.6)));
          lit += vec3(0.05, 0.07, 0.12);
          vec3 V = normalize(cameraPosition - vW);
          float fres = 0.035 + 0.965 * pow(1.0 - max(V.y, 0.0), 5.0);
          // The mirror, broken by the grain: streaks towards us, longer where there is no standing water.
          vec2 uv = vUvP.xy / vUvP.w;
          vec2 bend = (vec2(n2(q * 60.0), n2(q * 60.0 + 9.0)) - 0.5) * mix(0.020, 0.002, pool) + rings(q) * 0.012 * mix(0.35, 1.0, pool);
          float smear = mix(0.085, 0.006, pool); vec3 m = vec3(0.0); float sum = 0.0; float jit = h21(gl_FragCoord.xy + fract(uClock) * 61.0) - 0.5;
          for (float i = 0.0; i < uStep; i += 1.0) {
            float a = (i + 0.5 + jit) / uStep * 2.0 - 1.0; float w = 1.0 - a * a * 0.8;
            m += texture2D(tDiffuse, uv + bend + vec2(a * smear * 0.10, a * smear)).rgb * w; sum += w;
          }
          m /= sum;
          float wet = mix(0.50, 1.0, pool) * (1.0 - 0.7 * gap);
          vec3 c = stone * lit + min(m, vec3(6.0)) * clamp(fres * 2.6, 0.0, 0.9) * wet;
          gl_FragColor = vec4(c, 1.0);
        }`,
    },
  });
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, 5.52);
  const mat = road.material as THREE.ShaderMaterial;
  mat.uniforms.uClock = night.uClock;
  scene.add(road);
  // The kerb.
  const kerb = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.02, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x3a3c42, roughness: 0.35 }),
  );
  kerb.position.set(0, 0.006, 1.78);
  scene.add(kerb);
  return road;
}

/** Rain: thin streaks that catch the light of the shop. Hidden once we are inside. */
export function buildRain(scene: THREE.Scene, lite: boolean) {
  const n = lite ? 420 : 1100;
  const r = rng(12);
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute("position", quad.getAttribute("position"));
  const at = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) at.set([-6 + r() * 12, r(), 0.35 + r() * 7.6, r()], i * 4);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...night, uShow: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aAt; uniform float uClock; varying vec2 vQ; varying float vL;
      void main(){
        float y = fract(aAt.y - uClock * (1.35 + 0.35 * aAt.w)) * 5.6;
        vec3 w = vec3(aAt.x + (5.6 - y) * 0.05, y, aAt.z);
        vec4 v = viewMatrix * vec4(w, 1.0);
        v.xy += vec2(position.x * 0.0028 - position.y * 0.012, position.y * (0.20 + 0.14 * aAt.w));
        vQ = position.xy * 2.0; float near = smoothstep(0.35, 1.1, -v.z);
        vL = near * (0.18 + 1.5 / (1.0 + w.z * w.z * 0.8)) * (0.4 + 0.6 * aAt.w);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQ; varying float vL; uniform float uShow;
      void main(){ float a = (1.0 - vQ.x * vQ.x) * (1.0 - vQ.y * vQ.y); gl_FragColor = vec4(vec3(0.72, 0.80, 0.95) * a * vL * 0.30 * uShow, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  // (Not in the road's mirror: the smear would turn it to fog.)
  mesh.layers.set(1);
  scene.add(mesh);
  return {
    mesh,
    show(k: number) {
      mat.uniforms.uShow.value = k;
      mesh.visible = k > 0.01;
    },
  };
}

/** Capsule machines by the door: two high, side by side, with no maker's name. */
export function buildCapsules(scene: THREE.Scene, x: number, z: number, count: number) {
  const W = 0.4;
  const H = 0.62;
  const D = 0.4;
  const root = new THREE.Group();
  const mat = (color: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ color, roughness });
  const shells = [
    mat(0xd9402f, 0.35),
    mat(0x2f6fb8, 0.35),
    mat(0xf0c03c, 0.35),
    mat(0xe9e6df, 0.4),
  ];
  const dark = mat(0x15171c, 0.5);
  const pale = mat(0xece7dc, 0.5);
  const steel = new THREE.MeshStandardMaterial({
    color: 0xb9bec4,
    roughness: 0.28,
    metalness: 0.9,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xcfe2ea,
    roughness: 0.06,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const box = (
    m: THREE.Material,
    w: number,
    h: number,
    d: number,
    px: number,
    py: number,
    pz: number,
  ) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(px, py, pz);
    b.castShadow = b.receiveShadow = m !== glass;
    root.add(b);
    return b;
  };
  const r = rng(77);
  const per = 44;
  const balls = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.034, 12, 9),
    new THREE.MeshStandardMaterial({ roughness: 0.2 }),
    per * count * 2,
  );
  const tints = [0xef5b5b, 0x5bb6ef, 0xf6d24a, 0x7fd48a, 0xf39ac7, 0xf4f1ea, 0xb08cf0].map(
    (c) => new THREE.Color(c),
  );
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 2; j++) {
      const cx = i * (W + 0.03);
      const y = 0.08 + j * (H + 0.02);
      const shell = shells[(i * 2 + j) % shells.length];
      box(shell, W, 0.27, D, cx, y + 0.135, 0); // the works
      box(shell, W, 0.03, D, cx, y + H - 0.015, 0);
      for (const s of [-1, 1]) box(shell, 0.018, H, D, cx + s * (W / 2 - 0.009), y + H / 2, 0);
      box(pale, W - 0.04, 0.32, 0.012, cx, y + 0.43, -D / 2 + 0.01);
      box(glass, W - 0.036, 0.32, 0.008, cx, y + 0.43, D / 2 - 0.012);
      box(pale, 0.2, 0.15, 0.006, cx - 0.06, y + 0.165, D / 2 + 0.003);
      box(dark, 0.13, 0.075, 0.03, cx + 0.105, y + 0.06, D / 2 - 0.01);
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.046, 0.03, 28).rotateX(Math.PI / 2),
        steel,
      );
      knob.position.set(cx + 0.105, y + 0.17, D / 2 + 0.014);
      const grip = box(steel, 0.075, 0.016, 0.022, cx + 0.105, y + 0.17, D / 2 + 0.035);
      grip.rotation.z = 0.5 * (r() - 0.5);
      root.add(knob);
      for (let n = 0; n < per; n++) {
        const layer = Math.floor(n / 15);
        const c = n % 5;
        const d = Math.floor((n % 15) / 5);
        m4.makeTranslation(
          cx + (c - 2) * 0.069 + (layer % 2) * 0.012 + (r() - 0.5) * 0.012,
          y + 0.31 + layer * 0.06 + r() * 0.01,
          D / 2 - 0.06 - d * 0.072 - (r() - 0.5) * 0.012,
        );
        balls.setMatrixAt(k, m4);
        balls.setColorAt(k++, tints[Math.floor(r() * tints.length)]);
      }
    }
  root.add(balls);
  box(dark, count * (W + 0.03), 0.07, D - 0.04, ((count - 1) * (W + 0.03)) / 2, 0.035, 0);
  root.position.set(x, 0, z);
  root.rotation.y = 0.05;
  scene.add(root);
}
