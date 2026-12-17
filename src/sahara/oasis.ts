/**
 * Chapter 07 of the Sahara (V60), "Nothing hidden": an oasis at the lowest point of a basin, where
 * the ground water comes up into a spring pool, clear enough to see its sandy floor, ringed by date
 * palms ("Date Palm" by evolveduk, CC BY) and low shrubs. The pool and the shrubs are drawn in code.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { duneHeight } from "./dunes";

export const POOL_AT = new THREE.Vector2(-165, 34);
const POOL_R = 7;

const WATER_FRAG = /* glsl */ `
uniform vec3 uSky, uSun, uSunDir, uSand;
uniform float uTime, uR;
uniform vec2 uCentre;
varying vec3 vWP;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 q = vWP.xz - uCentre;
  float r = length(q) / uR;
  // Depth: a shallow bowl, about a metre at the middle.
  float depth = (1.0 - r * r);
  // Small ripples from the breeze.
  vec2 w = vec2(n2(vWP.xz * 3.0 + uTime * 0.4) - 0.5, n2(vWP.xz * 3.0 - uTime * 0.35 + 7.0) - 0.5);
  vec3 N = normalize(vec3(w.x * 0.12, 1.0, w.y * 0.12));
  vec3 V = normalize(cameraPosition - vWP);
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  // The floor seen through the water: sand ripples and pebbles, tinted green-blue with depth.
  vec2 fq = vWP.xz + N.xz * depth * 0.4;
  float ripple = sin(dot(fq, vec2(0.7, 0.7)) * 9.0 + n2(fq * 2.0) * 3.0) * 0.5 + 0.5;
  float pebble = smoothstep(0.82, 0.86, n2(fq * 6.0));
  vec3 floorCol = uSand * (0.75 + 0.25 * ripple) * (1.0 - 0.35 * pebble);
  vec3 through = mix(floorCol, vec3(0.04, 0.2, 0.19) * uSand.r * 2.2, depth * 0.6);
  vec3 refl = uSky * 0.55;
  vec3 col = mix(through, refl, F);
  // The sun's glint.
  vec3 Hh = normalize(uSunDir + V);
  col += uSun * pow(max(dot(N, Hh), 0.0), 220.0) * 6.0;
  // Wet sand at the very edge.
  float a = smoothstep(1.0, 0.94, r);
  gl_FragColor = vec4(col, a);
}`;

export type Oasis = {
  update: (
    time: number,
    sky: THREE.Color,
    sun: THREE.Color,
    sunDir: THREE.Vector3,
    light: THREE.Color,
  ) => void;
};

export function buildOasis(scene: THREE.Scene, palm: GLTF, { lite }: { lite: boolean }): Oasis {
  // Wet, darker sand round the water.
  const ring = new THREE.CircleGeometry(POOL_R + 1.6, 64);
  ring.rotateX(-Math.PI / 2);
  const rp = ring.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) {
    const x = POOL_AT.x + rp.getX(i);
    const z = POOL_AT.y + rp.getZ(i);
    rp.setXYZ(i, x, duneHeight(x, z) + 0.01, z);
  }
  ring.computeVertexNormals();
  const wet = new THREE.Mesh(
    ring,
    new THREE.MeshStandardMaterial({
      color: "#8c5d36",
      roughness: 0.7,
      transparent: true,
      opacity: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  wet.receiveShadow = true;
  scene.add(wet);

  // The water lies level, just above the highest sand inside the pool (the basin floor is not quite
  // flat), and fades out at its edge.
  let level = -1e9;
  for (let r = 0; r <= POOL_R; r += 0.5)
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      level = Math.max(level, duneHeight(POOL_AT.x + Math.cos(a) * r, POOL_AT.y + Math.sin(a) * r));
    }
  level += 0.03;
  const uniforms = {
    uSky: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() },
    uSand: { value: new THREE.Color("#c99460") },
    uTime: { value: 0 },
    uR: { value: POOL_R },
    uCentre: { value: POOL_AT.clone() },
  };
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(POOL_R, 64).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader:
        "varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: WATER_FRAG,
      transparent: true,
    }),
  );
  water.position.set(POOL_AT.x, level, POOL_AT.y);
  scene.add(water);

  // Date palms round the pool: 9 to 14 m, leaning a little, each turned differently.
  const proto = palm.scene;
  const box = new THREE.Box3().setFromObject(proto);
  const k0 = 1 / box.getSize(new THREE.Vector3()).y;
  proto.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.alphaTest = 0.5;
      mat.transparent = false;
      mat.side = THREE.DoubleSide;
    }
  });
  // Angle round the pool (0 = east, towards the walk), distance, height. None on the east side, so the
  // way in stays open.
  const spots: [number, number, number][] = [
    [1.0, 10.5, 13],
    [1.6, 9.2, 11],
    [2.2, 12.5, 14],
    [2.8, 9.8, 10],
    [3.3, 13.5, 12.5],
    [3.9, 10.2, 9],
    [4.4, 11.8, 13.5],
    [4.9, 9.6, 11.5],
    [5.3, 14.0, 10.5],
    [1.3, 15.0, 12],
  ];
  for (const [a, r, hgt] of lite ? spots.filter((_, i) => i % 2 === 0) : spots) {
    const x = POOL_AT.x + Math.cos(a) * r;
    const z = POOL_AT.y + Math.sin(a) * r;
    const p = proto.clone(true);
    p.scale.setScalar(k0 * hgt);
    p.position.set(x, duneHeight(x, z) - 0.1, z);
    p.rotation.set(Math.sin(a * 3) * 0.06, a * 2.3, Math.cos(a * 2) * 0.06);
    scene.add(p);
  }

  // Low shrubs (tamarisk-like mounds) at the water's edge, drawn in code.
  const shrubGeo = new THREE.IcosahedronGeometry(1, 2);
  const sp = shrubGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(sp, i);
    v.multiplyScalar(1 + Math.sin(v.x * 7 + v.z * 5) * 0.12 + Math.sin(v.y * 9) * 0.08);
    v.y = Math.max(-0.15, v.y * 0.7);
    sp.setXYZ(i, v.x, v.y, v.z);
  }
  shrubGeo.computeVertexNormals();
  const shrubMat = new THREE.MeshStandardMaterial({ color: "#7d8f45", roughness: 0.9 });
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 22);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 22; i++) {
    const a = 1.1 + ((i * 2.39996) % 4.1);
    // Only round the far side (none between the walk and the water).
    const r = POOL_R + 1.4 + (i % 4) * 0.9;
    const x = POOL_AT.x + Math.cos(a) * r;
    const z = POOL_AT.y + Math.sin(a) * r;
    const s = 0.35 + ((i * 7) % 5) * 0.12;
    m4.compose(
      new THREE.Vector3(x, duneHeight(x, z), z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
      new THREE.Vector3(s * 1.3, s, s * 1.1),
    );
    shrubs.setMatrixAt(i, m4);
  }
  shrubs.castShadow = true;
  shrubs.receiveShadow = true;
  scene.add(shrubs);

  return {
    update(time, sky, sun, sunDir, light) {
      // The floor is lit by the same sun and sky as everything else.
      uniforms.uSand.value.set("#c99460").multiply(light).multiplyScalar(0.22);
      uniforms.uTime.value = time;
      uniforms.uSky.value.copy(sky);
      uniforms.uSun.value.copy(sun);
      uniforms.uSunDir.value.copy(sunDir);
    },
  };
}
