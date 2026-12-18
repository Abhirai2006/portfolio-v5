/**
 * Chapter 04 of the Sahara (V60), "One voice, then many": the singing dunes. When sand slides down a
 * slip face in an avalanche, the grains moving together give a low hum that can carry for kilometres
 * (recorded in the Sahara, among other deserts). Here one thin tongue of sand slips from the brink,
 * then others join it across the face.
 *
 * Each tongue follows the fall line of the real slope (gradient descent on duneHeight), widening as it
 * goes. They start when the scroll reaches them, then flow in real time (about 2 m/s), so they never
 * hang mid-slope; they reset only while the face is out of view. All drawn in code.
 */
import * as THREE from "three";
import { duneHeight } from "./dunes";

/** Points just below the brink, on the slip face, where the tongues start, first to last. */
const STARTS: [number, number][] = [
  [-23.8, -33.2],
  [-26.6, -32.0],
  [-21.0, -31.6],
  [-29.0, -30.4],
  [-18.6, -29.8],
].map(([x, z]) => [x - 0.85, z + 1.25] as [number, number]);
/** When each starts, as a fraction of chapter 04 (one voice first, then the rest). */
const AT = [0.2, 0.42, 0.48, 0.55, 0.6];
const SPEED = 2.2;

function fallLine(x: number, z: number) {
  const pts: THREE.Vector3[] = [];
  const e = 0.25;
  for (let i = 0; i < 160; i++) {
    const gx = (duneHeight(x + e, z) - duneHeight(x - e, z)) / (2 * e);
    const gz = (duneHeight(x, z + e) - duneHeight(x, z - e)) / (2 * e);
    const g = Math.hypot(gx, gz);
    pts.push(new THREE.Vector3(x, duneHeight(x, z), z));
    // Stops where the slope eases out at the foot.
    if (i > 8 && Math.atan(g) < 0.12) break;
    x -= (gx / g) * 0.4;
    z -= (gz / g) * 0.4;
  }
  return pts;
}

type Tongue = {
  geo: THREE.BufferGeometry;
  length: number; // metres along the fall line
  pts: THREE.Vector3[];
  started: number; // seconds since it started (−1: not yet)
};

export type Avalanche = {
  update: (g: number, dt: number, snap: boolean) => void;
  /** How many tongues are sliding right now (for the sound). */
  sliding: () => number;
};

export function buildAvalanche(scene: THREE.Scene, { lite }: { lite: boolean }): Avalanche {
  // Freshly moved sand is a little darker and rougher than the wind-packed face.
  const mat = new THREE.MeshStandardMaterial({
    color: "#8f5a31",
    roughness: 1,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    side: THREE.DoubleSide,
  });
  const tongues: Tongue[] = STARTS.map(([x, z]) => {
    const pts = fallLine(x, z);
    const n = pts.length;
    const pos = new Float32Array(n * 3 * 3);
    const col = new Float32Array(n * 3 * 4);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[Math.min(n - 1, i + 1)];
      const d = new THREE.Vector3().subVectors(q, p).setY(0).normalize();
      if (d.lengthSq() === 0) d.set(1, 0, 0);
      const side = new THREE.Vector3(-d.z, 0, d.x);
      // Narrow at the brink, fanning out down the face.
      const w = Math.min(4.4, 0.35 + i * 0.4 * 0.17);
      for (let k = 0; k < 3; k++) {
        const o = (k - 1) * w * 0.5;
        const x2 = p.x + side.x * o;
        const z2 = p.z + side.z * o;
        pos.set([x2, duneHeight(x2, z2) + 0.03, z2], (i * 3 + k) * 3);
        col.set([1, 1, 1, k === 1 ? 0.75 : 0], (i * 3 + k) * 4);
      }
      if (i < n - 1) {
        const a = i * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { geo, length: (n - 1) * 0.4, pts, started: -1 };
  });

  // Grains at each tongue's moving head.
  const per = lite ? 70 : 160;
  const N = per * STARTS.length;
  const gpos = new Float32Array(N * 3);
  const gseed = new Float32Array(N);
  for (let i = 0; i < N; i++) gseed[i] = (i * 0.618034) % 1;
  const ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute("position", new THREE.BufferAttribute(gpos, 3));
  const grains = new THREE.Points(
    ggeo,
    new THREE.PointsMaterial({
      color: "#e2b07a",
      size: 0.035,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
    }),
  );
  grains.frustumCulled = false;
  scene.add(grains);

  const reset = () => {
    for (const t of tongues) {
      t.started = -1;
      t.geo.setDrawRange(0, 0);
    }
  };
  const place = (time: number) => {
    let gi = 0;
    for (const t of tongues) {
      const head = t.started < 0 ? 0 : Math.min(t.length, t.started * SPEED);
      const seg = Math.floor(head / 0.4);
      t.geo.setDrawRange(0, Math.max(0, seg) * 12);
      for (let j = 0; j < per; j++, gi++) {
        const s = gseed[gi];
        if (t.started < 0 || head >= t.length - 0.01) {
          gpos.set([0, -1e4, 0], gi * 3);
          continue;
        }
        // Grains tumble in the last metre or so above the head.
        const back = ((s * 7.3 + time * 1.7) % 1) * 1.4;
        const at = Math.max(0, head - back) / 0.4;
        const i0 = Math.min(t.pts.length - 1, Math.floor(at));
        const p = t.pts[i0];
        const w = Math.min(4.4, 0.35 + i0 * 0.4 * 0.17);
        const lat = (((s * 13.1) % 1) - 0.5) * w * 0.8;
        const bounce = Math.abs(Math.sin(time * 9 + s * 40)) * 0.05;
        gpos.set([p.x + lat * 0.7, p.y + 0.03 + bounce, p.z + lat * 0.7], gi * 3);
      }
    }
    ggeo.attributes.position.needsUpdate = true;
  };

  let clock = 0;
  return {
    sliding: () => tongues.filter((t) => t.started >= 0 && t.started * SPEED < t.length + 3).length,
    update(g, dt, snap) {
      const u = g - 4;
      // Out of view: reset quietly.
      if (g < 3.4 || g > 5.6) {
        if (tongues.some((t) => t.started >= 0)) reset();
        place(clock);
        return;
      }
      clock += dt;
      tongues.forEach((t, i) => {
        if (snap) t.started = u > AT[i] ? (u - AT[i]) * 12 : -1;
        else if (t.started < 0 && u > AT[i]) t.started = 0;
        else if (t.started >= 0) t.started += dt;
      });
      place(clock);
    },
  };
}
