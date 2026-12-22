/**
 * Chapter 03 (DECISIONS V19): a leaf-cutter ant trail on the forest floor for the Customer Churn
 * Intelligence System: a column of Atta workers carrying cut leaf pieces home, others hurrying back,
 * and one ant that leaves the trail (who is about to leave).
 *
 * As in life: workers vary a lot in size (polymorphism, 4–12 mm here); laden ants walk ~1.6 cm/s and
 * unladen ones ~3 cm/s; they walk with a tripod gait (three legs swing while three stand); leaf pieces
 * are held upright in the mandibles; tiny minims ride on some pieces; the trail is a cleared strip of
 * bare soil a few centimetres wide. Model: "Ant" by pablocam360 (CC BY), recoloured in code.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "./physics";
import { thinned } from "./economy";

type Ant = {
  s: number;
  dir: 1 | -1;
  speed: number;
  size: number;
  lane: number;
  laden: boolean;
  rider: boolean;
  phase: number;
  seed: number;
};

/** Cleared soil: brown noise, alpha fading at the trail's edges (v = 0 and 1). */
function soilTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  const img = g.createImageData(256, 64);
  const r = rng(5);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 256; x++) {
      const k = (y * 256 + x) * 4;
      const n = r();
      const edge = Math.min(1, Math.min(y, 63 - y) / 16);
      img.data[k] = 70 + n * 40;
      img.data[k + 1] = 48 + n * 28;
      img.data[k + 2] = 30 + n * 16;
      img.data[k + 3] = Math.round(255 * edge * edge * (0.75 + 0.25 * r()));
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A cut leaf piece: a rounded fragment with the ant's curved cut along its base. */
function leafPieceGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.bezierCurveTo(-0.55, 0.55, 0.1, 0.95, 0.55, 0.7);
  s.bezierCurveTo(0.75, 0.45, 0.45, 0.18, 0.5, 0);
  // The cut edge: a shallow arc, as the ant pivots on its hind legs while cutting.
  s.quadraticCurveTo(0, 0.12, -0.5, 0);
  const g = new THREE.ShapeGeometry(s, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.06 * Math.sin(p.getX(i) * 3) * p.getY(i));
  g.computeVertexNormals();
  return g;
}

export function buildAnts(
  scene: THREE.Scene,
  antG: GLTF,
  opts: { center: THREE.Vector3; length: number; count: number; lite: boolean },
) {
  const rand = rng(303);
  // The ant's geometry (head +X, up +Y), scaled to 1 unit = body length, feet at y = 0.
  let found: THREE.BufferGeometry | null = null;
  antG.scene.updateMatrixWorld(true);
  antG.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !found) found = m.geometry.clone().applyMatrix4(m.matrixWorld);
  });
  // An ant is a centimetre long and never fills the frame: a third of the scan's triangles is plenty.
  const antGeo = thinned(found as unknown as THREE.BufferGeometry, 0.35);
  antGeo.computeBoundingBox();
  const bb = antGeo.boundingBox!.clone();
  antGeo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  const len = bb.max.x - bb.min.x;
  antGeo.scale(1 / len, 1 / len, 1 / len);
  const height = (bb.max.y - bb.min.y) / len;
  const bodyY = height * 0.5;

  // ── The trail ─────────────────────────────────────────────────────────────────
  const { center, length } = opts;
  const pts = [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map(
    (t, i) =>
      new THREE.Vector3(
        center.x + t * length,
        0.003,
        center.z + Math.sin(i * 1.3) * 0.08 + t * 0.1,
      ),
  );
  const trail = new THREE.CatmullRomCurve3(pts);
  const L = trail.getLength();
  {
    const segs = 120;
    const w = 0.07; // a cleared strip, ~7 cm wide with soft edges
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const P = new THREE.Vector3();
    const T = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      trail.getPointAt(u, P);
      trail.getTangentAt(u, T);
      const nx = -T.z;
      const nz = T.x;
      pos.push(
        P.x + nx * w * 0.5,
        0.0025,
        P.z + nz * w * 0.5,
        P.x - nx * w * 0.5,
        0.0025,
        P.z - nz * w * 0.5,
      );
      uv.push((u * L) / 0.25, 0, (u * L) / 0.25, 1);
      if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) g.index!.array.reverse();
    g.computeVertexNormals();
    const strip = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({
        map: soilTexture(),
        transparent: true,
        depthWrite: false,
        roughness: 0.95,
        side: THREE.DoubleSide,
      }),
    );
    strip.receiveShadow = true;
    strip.renderOrder = 1;
    scene.add(strip);
  }

  // ── Ants ──────────────────────────────────────────────────────────────────────
  const ants: Ant[] = [];
  for (let i = 0; i < opts.count; i++) {
    const laden = rand() < 0.62;
    const size = laden ? 0.006 + rand() * 0.005 : 0.004 + rand() * 0.006;
    ants.push({
      s: rand() * L,
      dir: laden ? 1 : -1,
      speed: laden ? 0.014 + rand() * 0.005 : 0.026 + rand() * 0.008,
      size,
      lane: (rand() - 0.5) * 0.035 + (laden ? 0.006 : -0.006),
      laden,
      rider: laden && rand() < 0.12,
      phase: rand() * 6.28,
      seed: rand() * 100,
    });
  }
  const total = ants.length + 1; // + the one that leaves
  const aPhase = new Float32Array(total);
  const aFreq = new Float32Array(total);
  ants.forEach((a, i) => {
    aPhase[i] = a.phase;
    // Stride ≈ 0.35 body lengths, so the step frequency follows the walking speed.
    aFreq[i] = a.speed / (a.size * 0.35);
  });
  aPhase[total - 1] = 1.7;
  aFreq[total - 1] = 0.02 / (0.009 * 0.35);
  antGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(aPhase, 1));
  antGeo.setAttribute("aFreq", new THREE.InstancedBufferAttribute(aFreq, 1));
  const uTime = { value: 0 };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x7a2e12,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aPhase; attribute float aFreq; uniform float uTime;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
{
  // Tripod gait. Legs hang below the body; front / middle / hind by where the foot is.
  float w = 1.0 - smoothstep(0.02, ${(bodyY * 0.75).toFixed(3)}, transformed.y);
  float side = sign(transformed.z);
  float leg = transformed.x > 0.06 ? 0.0 : (transformed.x < -0.1 ? 2.0 : 1.0);
  float setA = ((side < 0.0) == (mod(leg, 2.0) < 0.5)) ? 1.0 : 0.0;
  float ph = uTime * aFreq + aPhase + setA * 3.1416;
  transformed.x += sin(ph) * 0.09 * w;
  transformed.y += max(0.0, cos(ph)) * 0.05 * w;
  // Antennae sweep the ground ahead.
  float ant = smoothstep(${(bodyY * 1.2).toFixed(3)}, ${(bodyY * 1.9).toFixed(3)}, transformed.y) * step(0.15, transformed.x);
  transformed.z += sin(uTime * 7.0 + aPhase * 3.0) * 0.05 * ant;
  transformed.y += sin(uTime * 5.0 + aPhase) * 0.03 * ant;
}`,
      );
  };
  mat.customProgramCacheKey = () => "ant-gait";
  const antMesh = new THREE.InstancedMesh(antGeo, mat, total);
  antMesh.castShadow = true;
  antMesh.frustumCulled = false;
  scene.add(antMesh);

  // Leaf pieces (one per laden ant) and minims riding on a few of them.
  const ladenCount = ants.filter((a) => a.laden).length;
  const leafMat = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.7,
    envMapIntensity: 0.5,
  });
  const leafMesh = new THREE.InstancedMesh(leafPieceGeometry(), leafMat, ladenCount);
  leafMesh.castShadow = true;
  leafMesh.frustumCulled = false;
  const col = new THREE.Color();
  for (let i = 0; i < ladenCount; i++) {
    // Real cut pieces: mostly mid to dark leaf greens, some yellowing, a few flower petals.
    const petal = rand() < 0.06;
    if (petal) col.setHSL(0.02 + rand() * 0.06, 0.55, 0.45);
    else col.setHSL(0.2 + rand() * 0.09, 0.28 + rand() * 0.25, 0.14 + rand() * 0.14);
    leafMesh.setColorAt(i, col);
  }
  scene.add(leafMesh);
  const riderCount = Math.max(1, ants.filter((a) => a.rider).length);
  const minimMesh = new THREE.InstancedMesh(antGeo, mat, riderCount);
  minimMesh.frustumCulled = false;
  scene.add(minimMesh);

  // The ant that leaves: walks the trail with the others, then turns off it into the leaf litter.
  const strayStart = 0.42 * L;
  const turnAt = 0.55 * L;

  const m4 = new THREE.Matrix4();
  const lm = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qs = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const lat = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const leafLocal = new THREE.Matrix4().compose(
    // Held upright in the mandibles, tilted back over the body, ~1.4 body lengths across.
    new THREE.Vector3(0.38, bodyY * 1.05, 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.35)),
    new THREE.Vector3(1.4, 1.5, 1.4),
  );
  const riderLocal = new THREE.Matrix4().compose(
    new THREE.Vector3(0.05, 0.45, 0.02),
    new THREE.Quaternion(),
    new THREE.Vector3(0.28, 0.28, 0.28),
  );
  const strayPos = new THREE.Vector3();

  /** u: chapter progress (0..1) drives the ant that leaves; time drives the rest of the column. */
  function update(time: number, u: number) {
    uTime.value = time;
    let li = 0;
    let ri = 0;
    ants.forEach((a, i) => {
      const s = (((a.s + a.dir * a.speed * time) % L) + L) % L;
      trail.getPointAt(s / L, P);
      trail.getTangentAt(s / L, T);
      if (a.dir < 0) T.negate();
      lat.set(-T.z, 0, T.x);
      P.addScaledVector(lat, a.lane + Math.sin(time * 1.3 + a.seed) * 0.004);
      q.setFromUnitVectors(X, T.setY(0).normalize());
      qs.setFromAxisAngle(up, Math.sin(time * 2 + a.seed) * 0.12);
      q.multiply(qs);
      sc.setScalar(a.size);
      m4.compose(P.setY(0.0015), q, sc);
      antMesh.setMatrixAt(i, m4);
      if (a.laden) {
        lm.multiplyMatrices(m4, leafLocal);
        leafMesh.setMatrixAt(li++, lm);
        if (a.rider) minimMesh.setMatrixAt(ri++, lm.multiply(riderLocal));
      }
    });
    // The one that leaves (scrub-safe: its path is a function of the chapter's progress).
    {
      const k = Math.min(1, Math.max(0, (u - 0.3) / 0.5));
      const along = strayStart + (turnAt - strayStart) * Math.min(1, k / 0.45);
      trail.getPointAt(Math.min(1, along / L), P);
      trail.getTangentAt(Math.min(1, along / L), T);
      lat.set(-T.z, 0, T.x);
      const dir = T.clone();
      if (k > 0.45) {
        // It turns off at ~50° and walks away from the column into the litter.
        dir.multiplyScalar(Math.cos(0.9)).addScaledVector(lat, Math.sin(0.9));
        P.addScaledVector(dir, ((k - 0.45) / 0.55) * 0.085);
      }
      strayPos.copy(P);
      q.setFromUnitVectors(X, dir.setY(0).normalize());
      sc.setScalar(0.009);
      m4.compose(P.setY(0.0015), q, sc);
      antMesh.setMatrixAt(total - 1, m4);
    }
    antMesh.instanceMatrix.needsUpdate = true;
    leafMesh.instanceMatrix.needsUpdate = true;
    minimMesh.instanceMatrix.needsUpdate = true;
  }
  // ── The ground at an ant's scale (V82): crumbs of soil, bits of leaf and twig, a few millimetres
  // across. The floor's picture is made for a walker's eye and has nothing to stand on this close.
  {
    const column = trail.getPointAt(0.55);
    update(0, 1); // where the one that leaves ends up: thickest there
    const mid = strayPos.clone();
    const crumb = mergeVertices(
      new THREE.IcosahedronGeometry(1, 0).deleteAttribute("uv").deleteAttribute("normal"),
    );
    const cp = crumb.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const n =
        0.78 + 0.34 * Math.sin(cp.getX(i) * 5 + cp.getY(i) * 3) * Math.cos(cp.getZ(i) * 4 + 1);
      cp.setXYZ(i, cp.getX(i) * n, cp.getY(i) * n * 0.75, cp.getZ(i) * n);
    }
    crumb.computeVertexNormals();
    const flake = leafPieceGeometry().rotateX(-Math.PI / 2);
    const twig = new THREE.CylinderGeometry(0.16, 0.12, 4, 6).rotateZ(Math.PI / 2);
    const tint = new THREE.Color();
    const set = (geo: THREE.BufferGeometry, n: number, lo: number, hi: number, cols: number[]) => {
      const inst = new THREE.InstancedMesh(
        geo,
        new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }),
        n,
      );
      const mm = new THREE.Matrix4();
      const qq = new THREE.Quaternion();
      const e = new THREE.Euler();
      for (let i = 0; i < n; i++) {
        const r = Math.pow(rand(), 0.8) * 0.2;
        const c = rand() < 0.7 ? mid : column;
        const th = rand() * Math.PI * 2;
        const size = lo + (hi - lo) * Math.pow(rand(), 3);
        qq.setFromEuler(e.set((rand() - 0.5) * 0.5, rand() * 6.28, (rand() - 0.5) * 0.5));
        inst.setMatrixAt(
          i,
          mm.compose(
            new THREE.Vector3(c.x + Math.cos(th) * r, 0.0028, c.z + Math.sin(th) * r),
            qq,
            new THREE.Vector3().setScalar(size),
          ),
        );
        inst.setColorAt(
          i,
          tint.set(cols[Math.floor(rand() * cols.length)]).multiplyScalar(0.7 + rand() * 0.6),
        );
      }
      inst.receiveShadow = inst.castShadow = true;
      inst.userData.keep = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    };
    set(crumb, opts.lite ? 5000 : 9000, 0.0003, 0.0021, [0x4a3423, 0x5c422c, 0x6b5138, 0x3a2a1e]);
    set(flake, 420, 0.003, 0.011, [0x5e3f26, 0x6d4d2c, 0x4a3220, 0x56522c]);
    set(twig, 170, 0.0006, 0.0026, [0x6a543c, 0x4d3b2a]);
  }

  update(0, 0);
  return { update, strayPos, column: trail.getPointAt(0.55) };
}
