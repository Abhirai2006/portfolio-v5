/**
 * Grass of the Sahara (V77): the two kinds this walk would really pass. Common reed stands in the wet
 * sand round the oasis; drinn, the tall tussock grass of the great sand seas, holds on in the hollows
 * between dunes, each clump metres from the next. Every blade is geometry (a thin strip that curves
 * over), drawn as instances and moved by gusts that travel over the ground.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import { duneHeight, OASIS } from "./dunes";
import { POOL_AT } from "./oasis";
import { POSES } from "./journey";
import { ARCH_AT } from "./arch";

const time = { value: 0 };
export const grassTime = time;

/** One tuft, about a metre tall: blades fanned out from the root, some with a seed head. */
function tuft(o: {
  blades: number;
  spread: number;
  droop: number;
  width: number;
  heads: number;
  seed: number;
}) {
  const rand = rng(o.seed);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const ROWS = 5;
  for (let b = 0; b < o.blades; b++) {
    const a = rand() * Math.PI * 2;
    const root = Math.sqrt(rand()) * o.spread * 0.45;
    const h = 0.55 + rand() * 0.45;
    const lean = (0.12 + rand() * 0.9) * o.spread;
    const droop = o.droop * rand();
    const head = rand() < o.heads;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const turn = rand() * Math.PI;
    const wx = Math.cos(turn);
    const wz = Math.sin(turn);
    const shade = 0.75 + rand() * 0.4;
    const base = pos.length / 3;
    for (let i = 0; i <= ROWS; i++) {
      const t = i / ROWS;
      const out = root + lean * t * t;
      const y = h * (t - droop * t * t * t * 0.55);
      const w = head
        ? o.width * (t > 0.7 ? 1.5 * Math.sin(((t - 0.62) / 0.42) * Math.PI) + 0.15 : 0.35)
        : o.width * (1 - t * 0.96) * Math.min(1, 0.5 + t * 2);
      for (const s of [-1, 1]) {
        pos.push(cx * out + wx * w * s, y, cz * out + wz * w * s);
        // Dark and crowded at the root, pale at the tip; seed heads are buff.
        const k = shade * (0.35 + 0.65 * Math.min(1, t * 1.6));
        if (head && t > 0.65) col.push(1.25 * k, 1.0 * k, 0.8 * k);
        else col.push((0.85 + 0.35 * t) * k, k, (0.8 - 0.1 * t) * k);
      }
      if (i < ROWS) {
        const p = base + i * 2;
        idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Lit mostly from above, as a soft mass, not blade by blade.
  const n = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    if (v.y < 0) v.negate();
    v.y += 1.1;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Sway for anything rooted: `h` is GLSL for how far up the plant a vertex is, 0..1. */
export const swayGLSL = (h: string, amount: string) => `{
  vec3 gp = (modelMatrix * mat4(1.0)[3]).xyz;
  #ifdef USE_INSTANCING
  gp = (modelMatrix * instanceMatrix[3]).xyz;
  #endif
  float gh = clamp(${h}, 0.0, 1.0);
  // Gusts cross the ground as waves, so neighbours bow one after another.
  float gust = 0.55 + 0.45 * sin(uTime * 0.7 - gp.x * 0.16 + gp.z * 0.07) * sin(uTime * 0.31 + gp.z * 0.05);
  float quick = sin(uTime * 3.1 + gp.x * 1.7 + gp.z * 1.1 + position.x * 3.0) * 0.35 + sin(uTime * 5.3 + position.z * 9.0 + gp.x) * 0.15;
  vec2 bow = vec2(gust + quick * gust, 0.35 * gust + 0.3 * quick) * ${amount} * gh * gh;
  transformed.xz += bow; transformed.y -= dot(bow, bow) * 0.5 / max(0.2, ${amount} * 4.0) * gh;
}`;
export function sways(mat: THREE.Material, h: string, amount: string, key: string) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${swayGLSL(h, amount)}`);
  };
  mat.customProgramCacheKey = () => key;
}

export function buildGrass(scene: THREE.Scene, { lite }: { lite: boolean }) {
  const rand = rng(909);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const tint = new THREE.Color();
  type Spot = { x: number; z: number; s: number };
  const plant = (geo: THREE.BufferGeometry, spots: Spot[], color: string, amount: string) => {
    if (!spots.length) return;
    const mat = new THREE.MeshStandardMaterial({
      color,
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    sways(mat, "position.y", amount, `sahara-grass-${amount}`);
    const inst = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((p, i) => {
      q.setFromEuler(e.set((rand() - 0.5) * 0.15, rand() * 6.283, (rand() - 0.5) * 0.15));
      const wide = p.s * (0.8 + rand() * 0.4);
      inst.setMatrixAt(
        i,
        m.compose(
          new THREE.Vector3(p.x, duneHeight(p.x, p.z) - 0.04 * p.s, p.z),
          q,
          new THREE.Vector3(wide, p.s, wide),
        ),
      );
      const k = 0.8 + rand() * 0.4;
      inst.setColorAt(i, tint.setRGB(k * (0.95 + rand() * 0.15), k, k * (0.85 + rand() * 0.2)));
    });
    inst.castShadow = !lite;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  };

  // Where the walk goes and where it looks: nothing grows in the way.
  const seg = (x: number, z: number, a: number[], b: number[]) => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  };
  const eyes = POSES.flatMap((p) => [
    p,
    ...(p.narrow ? [{ ...p, ...p.narrow, look: p.narrow.look ?? p.look }] : []),
  ]);
  const inTheWay = (x: number, z: number, room: number) =>
    eyes.some((p) => seg(x, z, [p.eye[0], p.eye[1]], [p.look[0], p.look[1]]) < room) ||
    POSES.some((p, i) => i > 0 && seg(x, z, POSES[i - 1].eye, p.eye) < room) ||
    Math.hypot(x - ARCH_AT.x, z - ARCH_AT.y) < 9;
  // (POSES' eyes are [x, z, height], so the first two are the ground position `seg` wants.)

  // Reeds: in clumps along the wet margin, ankle-deep to just out of the water, never a full ring.
  const reeds: Spot[] = [];
  const want = lite ? 60 : 210;
  for (let tries = 0; reeds.length < want && tries < 12000; tries++) {
    const a = rand() * Math.PI * 2;
    const clump = Math.sin(a * 3 + 0.7) * 0.5 + Math.sin(a * 7 + 2.1) * 0.5;
    if (clump < 0.12) continue;
    const r = 4 + rand() * 11;
    const x = POOL_AT.x + Math.cos(a) * r;
    const z = POOL_AT.y + Math.sin(a) * r;
    const above = duneHeight(x, z) - OASIS.level;
    if (above < -0.22 || above > 0.16) continue;
    if (inTheWay(x, z, 2.2)) continue;
    // Low on the near side, so they frame the water and do not hide it.
    const near = Math.cos(a) > 0.15;
    reeds.push({ x, z, s: near ? 0.5 + rand() * 0.35 : 1.3 + rand() * 1.0 });
  }
  plant(
    tuft({ blades: lite ? 16 : 26, spread: 0.26, droop: 0.5, width: 0.011, heads: 0.16, seed: 31 }),
    reeds,
    "#7f8f4a",
    "0.13",
  );

  // Drinn: in the hollows and on gentle sand near the walk.
  const drinn: Spot[] = [];
  const total = lite ? 70 : 190;
  for (let tries = 0; drinn.length < total && tries < 20000; tries++) {
    const p = POSES[2 + Math.floor(rand() * (POSES.length - 3))];
    const a = rand() * Math.PI * 2;
    const r = 5 + Math.pow(rand(), 0.7) * 55;
    const x = p.eye[0] + Math.cos(a) * r;
    const z = p.eye[1] + Math.sin(a) * r;
    if (Math.hypot(x - POOL_AT.x, z - POOL_AT.y) < 15 || inTheWay(x, z, 4)) continue;
    const h = duneHeight(x, z);
    const slope = Math.hypot(duneHeight(x + 1, z) - h, duneHeight(x, z + 1) - h);
    if (slope > 0.17) continue;
    // Hollows: lower than the sand ten metres round about.
    const round =
      (duneHeight(x + 10, z) +
        duneHeight(x - 10, z) +
        duneHeight(x, z + 10) +
        duneHeight(x, z - 10)) /
      4;
    if (h > round - 0.25) continue;
    if (drinn.some((d) => Math.hypot(d.x - x, d.z - z) < 2.4)) continue;
    drinn.push({ x, z, s: 0.5 + rand() * 0.6 });
  }
  plant(
    tuft({
      blades: lite ? 40 : 90,
      spread: 0.62,
      droop: 0.75,
      width: 0.0042,
      heads: 0.12,
      seed: 57,
    }),
    drinn,
    "#a8995c",
    "0.16",
  );
}
