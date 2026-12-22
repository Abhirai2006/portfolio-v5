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

/** Width of a tongue `s` metres down the slope. */
const widthAt = (s: number) => Math.min(3.6, 0.4 + s * 0.16);
/** Unit vector across the flow at point i. */
function sideAt(pts: THREE.Vector3[], i: number) {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const d = new THREE.Vector3().subVectors(b, a).setY(0);
  if (d.lengthSq() < 1e-9) d.set(1, 0, 0);
  d.normalize();
  return new THREE.Vector3(-d.z, 0, d.x);
}

type Tongue = {
  /** How far the toe has come (m), read by the tongue's shader. */
  head: { value: number };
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
  // Freshly moved sand: a little darker and rougher than the wind-packed face. The front of each tongue
  // is a rounded toe that feathers out (a grain flow ends in a lobe, not a straight edge).
  const COLS = 9;
  const makeMat = (head: { value: number }) => {
    const mat = new THREE.MeshStandardMaterial({
      color: "#a56b3c",
      roughness: 1,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uHead = head;
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec2 aFlow; varying vec2 vFlow;",
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlow = aFlow;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uHead; varying vec2 vFlow;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
{
  float s = vFlow.x, l = vFlow.y;
  float wob = 0.16 * sin(s * 2.3 + l * 3.0) + 0.1 * sin(s * 5.1 - l * 7.0);
  float across = 1.0 - smoothstep(0.35, 0.95, abs(l + wob * 0.5));
  float toe = 1.0 - smoothstep(uHead - 2.2, uHead - 0.05, s + 1.5 * l * l + wob);
  float streak = 0.93 + 0.07 * sin(l * 17.0 + 2.5 * sin(s * 0.7) + s * 0.4);
  diffuseColor.a *= across * toe * streak * smoothstep(0.0, 1.2, s) * 0.62;
}`,
        );
    };
    return mat;
  };
  const tongues: Tongue[] = STARTS.map(([x, z]) => {
    const pts = fallLine(x, z);
    const n = pts.length;
    const pos = new Float32Array(n * COLS * 3);
    const flow = new Float32Array(n * COLS * 2);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const side = sideAt(pts, i);
      // Narrow at the brink, fanning out down the face.
      const w = widthAt(i * 0.4);
      for (let k = 0; k < COLS; k++) {
        const l = (k / (COLS - 1)) * 2 - 1;
        const x2 = p.x + side.x * l * w * 0.5;
        const z2 = p.z + side.z * l * w * 0.5;
        pos.set([x2, duneHeight(x2, z2) + 0.035, z2], (i * COLS + k) * 3);
        flow.set([i * 0.4, l], (i * COLS + k) * 2);
      }
      if (i < n - 1)
        for (let k = 0; k < COLS - 1; k++) {
          const a = i * COLS + k;
          idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aFlow", new THREE.BufferAttribute(flow, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const head = { value: 0 };
    const mesh = new THREE.Mesh(geo, makeMat(head));
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { head, length: (n - 1) * 0.4, pts, started: -1 };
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
      size: 0.02,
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
      t.head.value = 0;
    }
  };
  const place = (time: number) => {
    let gi = 0;
    for (const t of tongues) {
      const head = t.started < 0 ? 0 : Math.min(t.length, t.started * SPEED);
      t.head.value = head;
      for (let j = 0; j < per; j++, gi++) {
        const s = gseed[gi];
        if (t.started < 0 || head >= t.length - 0.01) {
          gpos.set([0, -1e4, 0], gi * 3);
          continue;
        }
        // Grains tumble in the last metre or so above the head.
        const back = ((s * 7.3 + time * 1.7) % 1) * 1.4;
        const at = Math.max(0, head - back) / 0.4;
        const i0 = Math.min(t.pts.length - 2, Math.floor(at));
        const f = Math.min(1, at - i0);
        const p = t.pts[i0];
        const p1 = t.pts[i0 + 1];
        const sd = sideAt(t.pts, i0);
        const lat = (((s * 13.1) % 1) - 0.5) * widthAt(at * 0.4) * 0.75;
        const x = p.x + (p1.x - p.x) * f + sd.x * lat;
        const z = p.z + (p1.z - p.z) * f + sd.z * lat;
        const bounce = Math.abs(Math.sin(time * 9 + s * 40)) * 0.05;
        gpos.set([x, duneHeight(x, z) + 0.02 + bounce, z], gi * 3);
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
