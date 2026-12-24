/**
 * The guide (V97): a golden eagle that keeps the lens company on the flights by day. Golden eagles live in
 * Sagarmatha National Park. The bird is a soaring eagle by Pigcraft (CC BY), repainted here as this
 * species: gold on the nape, brown all over, a grey-brown tail with a dark end. It flies the lens's own way,
 * a few metres off, so it is as far from every slope as the lens is.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { parts } from "@/lib/parts";
import { air } from "./thinair";

/** For each flight it joins: when it comes and goes (0..1 of the flight), and where it is in the frame. */
const COMPANY: Record<number, { from: number; to: number; x: number; y: number; far: number }> = {
  0: { from: 0.5, to: 0.93, x: 0.34, y: 0.02, far: 8 },
  1: { from: 0.16, to: 0.86, x: -0.3, y: 0.1, far: 6.5 },
  2: { from: 0.16, to: 0.42, x: -0.34, y: 0.12, far: 7 },
  4: { from: 0.2, to: 0.84, x: 0.3, y: 0.05, far: 6 },
  5: { from: 0.17, to: 0.82, x: -0.28, y: 0.04, far: 7.5 },
  6: { from: 0.17, to: 0.8, x: 0.32, y: 0.12, far: 8 },
};

const s01 = (a: number, b: number, x: number) => THREE.MathUtils.smootherstep(x, a, b);

/** Where it is for a lens at `camera`, on flight `leg`, `f` of the way along; null when it is not there. */
export function eagleAt(
  camera: THREE.PerspectiveCamera,
  leg: number,
  f: number,
  t: number,
  out: THREE.Vector3,
) {
  const c = COMPANY[leg];
  if (!c || f <= c.from || f >= c.to) return null;
  const u = (f - c.from) / (c.to - c.from);
  const come = 1 - s01(0, 0.28, u);
  const go = s01(0.74, 1, u);
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * c.far;
  const wide = half * camera.aspect;
  const sgn = Math.sign(c.x);
  // In from the side, a slow weave in front of us, and away over the other shoulder.
  const x =
    (c.x * (camera.aspect < 0.8 ? 0.5 : 1) + sgn * 0.05 * Math.sin(t * 0.4)) * wide * 2 * 0.62;
  out
    .set(
      x + sgn * come * (wide + 2.4) - sgn * go * (wide * 1.6 + 3),
      (c.y + 0.05 * Math.sin(t * 0.53 + 1)) * half * 2 + go * half * 0.9 - come * half * 0.3,
      -c.far * (1 + 0.35 * go),
    )
    .applyQuaternion(camera.quaternion)
    .add(camera.position);
  return { come, go, sgn };
}

export function buildEagle(scene: THREE.Scene, file: GLTF) {
  const { geo, mat } = parts(file)[0];
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const size = b.getSize(new THREE.Vector3());
  // Wing tips along x, beak along +z, two metres from tip to tip.
  geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
  if (size.z > size.x) geo.rotateY(-Math.PI / 2);
  geo.scale(2.1 / size.z, 2.1 / size.z, 2.1 / size.z);
  const m = (mat as THREE.MeshStandardMaterial).clone();
  m.side = THREE.DoubleSide;
  m.roughness = 0.85;
  m.metalness = 0;
  m.metalnessMap = m.roughnessMap = null;
  const uBeat = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = air.uClock;
    sh.uniforms.uBeat = uBeat;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uClock, uBeat; varying vec3 vBird;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; vBird = position; { // It hangs on the wind: the wings give a little, the tips more; now and then a few slow beats.
    float o = abs(position.x); float lift = 0.035 * sin(uClock * 1.7) + 0.02 * sin(uClock * 3.9 + 1.0) + uBeat * sin(uClock * 15.0) * 0.55;
    transformed.y += lift * max(0.0, o - 0.1) + (0.10 + 0.5 * lift) * o * o * 0.6; }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBird;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); float top = max(c.r, max(c.g, c.b)); float white = (1.0 - smoothstep(0.24, 0.42, (top - min(c.r, min(c.g, c.b))) / max(top, 0.01))) * smoothstep(0.08, 0.2, l);
    vec3 nape = vec3(0.2, 0.098, 0.032) * (0.55 + 0.75 * l); vec3 tail = mix(vec3(0.052, 0.038, 0.028), vec3(0.012, 0.009, 0.007), (1.0 - smoothstep(-0.36, -0.28, vBird.z))) * (0.6 + 0.8 * l);
    c = mix(c, mix(tail, nape, smoothstep(-0.05, 0.05, vBird.z)), white); diffuseColor.rgb = mix(c, c * vec3(1.12, 0.92, 0.72), 0.7) * 0.82; }`,
      );
  };
  m.customProgramCacheKey = () => "golden-eagle";
  const bird = new THREE.Mesh(geo, m);
  bird.frustumCulled = false;
  bird.visible = false;
  scene.add(bird);

  const way = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const mm = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  return {
    /** `leg` and `f`: which flight, and how far along it. `heading`: the way the lens is going. */
    update(
      camera: THREE.PerspectiveCamera,
      leg: number,
      f: number,
      heading: THREE.Vector3,
      t: number,
    ) {
      const seen = eagleAt(camera, leg, f, t, bird.position);
      bird.visible = !!seen;
      if (!seen) return;
      const { come, go, sgn } = seen;
      way
        .copy(heading)
        .setY(heading.y * 0.4)
        .normalize();
      side.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
      // While it crosses the frame it turns that way, and leans into the turn.
      const drift = -sgn * (come * 0.5 + 4 * go * (1 - go) * 0.7);
      way.addScaledVector(side, drift).normalize();
      mm.lookAt(way, new THREE.Vector3(), up);
      q.setFromRotationMatrix(mm);
      const lean = drift * 0.55 + 0.09 * Math.sin(t * 0.47);
      bird.quaternion
        .copy(q)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean));
      uBeat.value = Math.max(0, Math.sin(t * 0.55) - 0.82) * 4 * (1 - come) + 0.6 * go;
    },
  };
}
