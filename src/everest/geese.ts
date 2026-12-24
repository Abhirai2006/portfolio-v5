/**
 * 03: bar-headed geese, which cross the Himalaya twice a year (tracked above 7,000 m). The bird is a
 * spread-winged goose by DPMA (CC BY), repainted and posed as this species (V88): pale grey, the white
 * head crossed by two dark bars, black flight feathers. The wing beat is worked out here.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { parts } from "@/lib/parts";
import { air } from "./thinair";

export function buildGeese(
  parent: THREE.Object3D,
  file: GLTF,
  o: { centre: THREE.Vector3; heading: THREE.Vector3; n: number },
) {
  const src = parts(file)[0];
  const g = src.geo;
  const r = rng(43);
  const phase = new Float32Array(o.n);
  for (let i = 0; i < o.n; i++) phase[i] = r() * 0.9 + i * 0.35;
  g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  const mat = src.mat.clone() as THREE.MeshStandardMaterial;
  mat.side = THREE.DoubleSide;
  mat.roughness = 0.8;
  mat.metalness = 0;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = air.uClock;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aPhase; uniform float uClock;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; { // About four beats a second, never gliding, as these geese fly.
    float s = uClock * 24.0 - aPhase * 3.0; float beat = sin(s); float hand = sin(s - 0.95);
    float out_ = abs(position.x) - 0.085; float sd = sign(position.x);
    if (out_ > 0.0) {
      // Two hinges, the shoulder and the wrist: the hand follows late, folds a little on the way up, and twists.
      float a = beat * 0.56 + 0.08; float b = a + hand * 0.42 - 0.10; float k = smoothstep(0.0, 0.05, out_);
      float inner = min(out_, 0.27); float outer = max(0.0, out_ - 0.27); float fold = 1.0 - 0.20 * smoothstep(0.1, 1.0, cos(s));
      float lift = position.y - 0.03 - out_ * 0.02;
      vec2 at = vec2(0.085 + cos(a) * inner + cos(b) * outer * fold, 0.03 + sin(a) * inner + sin(b) * outer * fold);
      at += vec2(-sin(mix(a, b, smoothstep(0.2, 0.4, out_))), cos(mix(a, b, smoothstep(0.2, 0.4, out_)))) * lift;
      transformed.xy = mix(transformed.xy, vec2(sd * at.x, at.y), k);
      transformed.y += (position.z - 0.05) * 0.5 * outer * cos(s); transformed.z -= outer * outer * 0.35 * smoothstep(0.0, 1.0, cos(s));
    }
    transformed.y -= beat * 0.022 * (1.0 - smoothstep(0.1, 0.3, position.z) * 0.6); }`,
      );
  };
  mat.customProgramCacheKey = () => "goose2";
  const flock = new THREE.InstancedMesh(g, mat, o.n);
  flock.frustumCulled = false;
  parent.add(flock);
  // A wedge: one in front, two uneven arms behind it, each bird up and out from the last one's wing.
  const seats = Array.from({ length: o.n }, (_, i) => {
    if (i === 0) return new THREE.Vector3(0, 0, 0);
    const left = i % 5 < 3;
    const arm =
      Array.from({ length: i }, (_, k) => k + 1).filter((k) => k % 5 < 3 === left).length + 1;
    return new THREE.Vector3(
      left ? -arm * 1.25 : arm * 1.25,
      (r() - 0.5) * 0.5,
      -arm * 1.7 + (r() - 0.5) * 0.4,
    );
  });
  const quit = seats.reduce((a, s, i) => (s.z < seats[a].z && s.x < 0 ? i : a), 1);
  const right = new THREE.Vector3().crossVectors(o.heading, new THREE.Vector3(0, 1, 0)).normalize();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const face = new THREE.Vector3();
  let stay = 0;
  let last = -1;
  return {
    /** `along`: how far the lens has gone with them; they keep it company. */
    update(p: number, dt: number, t: number, along: THREE.Vector3) {
      if (Math.abs(p - last) > 1e-3) stay *= Math.exp(-dt * 2);
      else stay += dt;
      last = p;
      // They gain on us a little as the words go by, and hang about their places in the wind.
      const go = (p - 3.78) * 7 + 1.5 * (1 - Math.exp(-stay / 12));
      const away = smooth((p - 3.4) / 0.5);
      seats.forEach((s, i) => {
        at.copy(o.centre)
          .add(along)
          .addScaledVector(o.heading, go + s.z * 1.05 + Math.sin(t * 0.5 + i) * 0.12)
          .addScaledVector(right, s.x);
        at.y += s.y + Math.sin(t * 0.7 + i * 1.3) * 0.12;
        face.copy(o.heading);
        if (i === quit) {
          // One turns out of the line, down and towards us.
          at.addScaledVector(right, -9.5 * away * away).addScaledVector(o.heading, -3 * away);
          at.y -= 2.2 * away;
          face.addScaledVector(right, -1.1 * away).setY(-0.12 * away);
        }
        face.normalize();
        const bank =
          i === quit ? 0.5 * Math.sin(Math.min(1, away) * Math.PI) : Math.sin(t * 0.9 + i) * 0.05;
        m.lookAt(face, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
        q.setFromRotationMatrix(m).multiply(
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), bank),
        );
        flock.setMatrixAt(i, m.compose(at, q, new THREE.Vector3(1, 1, 1)));
      });
      flock.instanceMatrix.needsUpdate = true;
    },
  };
}
