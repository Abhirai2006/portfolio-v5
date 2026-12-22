/**
 * 03: bar-headed geese, which cross the Himalaya twice a year (tracked above 7,000 m). No free model of
 * one was found, so they are built here from their measurements: 75 cm long, wings about a metre and a
 * half across, pale grey, the white head crossed by two dark bars, dark tips to the wings.
 */
import * as THREE from "three";
import { rng, smooth } from "@/forest/physics";
import { air } from "./thinair";

/** One goose, head towards +z. `aWing` says how far out on a wing a point is (sign: side). */
function goose() {
  const pos: number[] = [];
  const col: number[] = [];
  const wing: number[] = [];
  const idx: number[] = [];
  const grey = [0.42, 0.42, 0.41];
  const pale = [0.74, 0.74, 0.72];
  const dark = [0.045, 0.04, 0.04];
  // Body, neck and head: rings along z. [z, y, half-width, half-height, colour]
  const rings: [number, number, number, number, number[]][] = [
    [-0.36, 0.015, 0.005, 0.004, pale],
    [-0.33, 0.012, 0.045, 0.008, pale],
    [-0.27, 0.006, 0.05, 0.02, pale],
    [-0.2, 0, 0.062, 0.045, pale],
    [-0.1, -0.004, 0.086, 0.074, grey],
    [0.0, -0.006, 0.094, 0.084, grey],
    [0.09, -0.002, 0.08, 0.074, grey],
    [0.15, 0.006, 0.05, 0.05, grey],
    [0.2, 0.012, 0.029, 0.031, [0.24, 0.23, 0.22]],
    [0.26, 0.014, 0.022, 0.024, [0.12, 0.11, 0.1]],
    [0.31, 0.016, 0.021, 0.023, [0.2, 0.19, 0.18]],
    [0.335, 0.018, 0.024, 0.026, dark],
    [0.345, 0.019, 0.026, 0.028, [0.86, 0.86, 0.84]],
    [0.358, 0.02, 0.027, 0.029, dark],
    [0.372, 0.02, 0.026, 0.028, [0.88, 0.88, 0.86]],
    [0.392, 0.017, 0.019, 0.02, [0.88, 0.88, 0.86]],
    [0.4, 0.014, 0.013, 0.012, [0.85, 0.42, 0.06]],
    [0.43, 0.01, 0.008, 0.006, [0.85, 0.42, 0.06]],
    [0.44, 0.009, 0.001, 0.001, dark],
  ];
  const Q = 12;
  rings.forEach(([z, y, w, h, c], i) => {
    for (let j = 0; j < Q; j++) {
      const a = (j / Q) * Math.PI * 2;
      pos.push(Math.cos(a) * w, y + Math.sin(a) * h, z);
      const belly = Math.sin(a) < -0.3 && z < 0.12 ? 1.35 : 1;
      col.push(c[0] * belly, c[1] * belly, c[2] * belly);
      wing.push(0);
      if (i < rings.length - 1) {
        const p = i * Q + j;
        const q = i * Q + ((j + 1) % Q);
        idx.push(p, q, p + Q, q, q + Q, p + Q);
      }
    }
  });
  // Wings: an arm and a hand of long feathers, thin, cambered, with separate tips.
  for (const s of [1, -1]) {
    const U = 22;
    const base = pos.length / 3;
    for (let i = 0; i <= U; i++) {
      const t = i / U;
      const x = 0.05 + t * 0.7;
      const lead =
        0.1 +
        0.045 * Math.sin(Math.min(1, t / 0.45) * 1.57) -
        0.2 * Math.pow(Math.max(0, t - 0.42) / 0.58, 1.5);
      const finger = t > 0.72 ? 0.018 * Math.abs(Math.sin(t * 60)) : 0;
      const chord = 0.235 * (1 - 0.18 * t) * Math.pow(Math.max(0, 1 - Math.pow(t, 5)), 0.6) + 0.012;
      for (let j = 0; j <= 5; j++) {
        const v = j / 5;
        pos.push(
          s * x,
          0.035 + 0.02 * Math.sin(v * 2.6) * (1 - t * 0.6),
          lead - chord * v + (j === 5 ? finger : 0),
        );
        const tip = smooth((t - 0.5) / 0.3) * 0.9;
        const trail = smooth((v - 0.55) / 0.25) * 0.8;
        const k = Math.max(tip, trail);
        const from = v < 0.3 ? pale : grey;
        col.push(...from.map((c, q) => c + (dark[q] - c) * k));
        wing.push(s * t);
        if (i < U && j < 5) {
          const p = base + i * 6 + j;
          idx.push(p, p + 6, p + 1, p + 1, p + 6, p + 7);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aWing", new THREE.Float32BufferAttribute(wing, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildGeese(
  parent: THREE.Object3D,
  o: { centre: THREE.Vector3; heading: THREE.Vector3; n: number },
) {
  const g = goose();
  const r = rng(43);
  const phase = new Float32Array(o.n);
  for (let i = 0; i < o.n; i++) phase[i] = r() * 0.9 + i * 0.35;
  g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uClock = air.uClock;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aWing, aPhase; uniform float uClock;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; { // About four beats a second, never gliding, as these geese fly.
    float s = uClock * 24.0 - aPhase * 3.0; float w = abs(aWing); float beat = sin(s); float hand = sin(s - 0.9);
    float a = beat * 0.62 + 0.1; float b = a + (hand * 0.45 - 0.12) * smoothstep(0.35, 1.0, w); float x = position.x; float inner = min(w, 0.42) * 0.7, outer = max(0.0, w - 0.42) * 0.7; float sd = sign(x);
    if (w > 0.0) { transformed.x = sd * (0.05 + cos(a) * inner + cos(b) * outer); transformed.y += sin(a) * inner + sin(b) * outer; transformed.z -= 0.06 * w * w * cos(s); }
    transformed.y -= beat * 0.018; }`,
      );
  };
  mat.customProgramCacheKey = () => "goose";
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
    update(p: number, dt: number, t: number) {
      if (Math.abs(p - last) > 1e-3) stay *= Math.exp(-dt * 2);
      else stay += dt;
      last = p;
      // The scroll carries them past; when it rests they fly on, a little further.
      const go = (p - 3.62) * 34 + 9 * (1 - Math.exp(-stay / 12));
      const away = smooth((p - 3.4) / 0.5);
      seats.forEach((s, i) => {
        at.copy(o.centre)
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
