/**
 * Chapter 04 (DECISIONS V23): MUSE Students Voice as a chorus of tree frogs. One frog calls first;
 * as the chapter goes on, the others join one by one, until the whole hollow is calling: one voice,
 * then many backing it (a complaint becomes official once enough verified students back it).
 *
 * As in life: leaf frogs climb on twigs over still water; a call is a burst of short notes, each one
 * swelling the vocal sac under the chin and letting it fall back; the flanks pump as air is pushed back
 * and forth. The model is the tiger-striped leaf frog (Callimedusa tomopterna), which lives in the
 * Amazon ("Tiger Striped Leaf Frog" by Peter Linejung, CC BY 4.0), without the branch it came on (V74).
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng } from "./physics";

type Frog = {
  root: THREE.Object3D;
  sac: THREE.Mesh;
  joinAt: number;
  offset: number;
  rate: number;
};

/** The stems the frogs hold (radius, m): the thickness their hands close round in the scan. */
const STEM_R = 0.0115;

export function buildChorus(
  scene: THREE.Scene,
  frogG: GLTF,
  calG: GLTF,
  opts: {
    center: THREE.Vector3;
    count: number;
    bark: { map: THREE.Texture; normal: THREE.Texture };
  },
) {
  const rand = rng(404);
  const { center, count } = opts;

  // Broad Calathea leaves around the hollow (each variant re-centred on its own footprint).
  calG.scene.updateMatrixWorld(true);
  const plants = [...calG.scene.children].map((node) => {
    const box = new THREE.Box3().setFromObject(node);
    const c = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    const inner = node.clone(true);
    inner.position.x -= c.x;
    inner.position.z -= c.z;
    inner.position.y -= box.min.y;
    holder.add(inner);
    holder.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map) {
        mat.alphaTest = Math.max(mat.alphaTest, 0.45);
        mat.side = THREE.DoubleSide;
      }
    });
    return holder;
  });

  // The hollow they call over: a shallow rain pool with an uneven, soaked edge.
  {
    const g = new THREE.PlaneGeometry(1.9, 1.5, 1, 1);
    g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x120d07,
      roughness: 0.12,
      transparent: true,
      depthWrite: false,
      envMapIntensity: 0.55,
    });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPool = position.xz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
{ float a = atan(vPool.y, vPool.x); float r = length(vPool * vec2(1.0, 1.28));
  float R = 0.56 + 0.07 * sin(a * 3.0 + 0.7) + 0.045 * sin(a * 5.0 + 2.1) + 0.03 * sin(a * 9.0) + 0.018 * sin(a * 17.0 + 1.3);
  float water = 1.0 - smoothstep(R - 0.04, R, r);
  // Water inside; round it a rim of soaked, darker litter that dries out over a hand's width.
  roughnessFactor = mix(0.7, 0.1, water);
  diffuseColor.a = mix(0.55 * (1.0 - smoothstep(R - 0.02, R + 0.3, r)), 0.72, water); }`,
        );
    };
    const wet = new THREE.Mesh(g, mat);
    wet.position.copy(center).setY(0.004);
    wet.renderOrder = 1;
    scene.add(wet);
  }

  const frogs: Frog[] = [];
  for (let i = 0; i < count; i++) {
    // A loose arc round the far side of the hollow.
    const a =
      -Math.PI * 0.85 + (i / Math.max(1, count - 1)) * Math.PI * 0.7 + (rand() - 0.5) * 0.15;
    const r = 0.52 + rand() * 0.34;
    // The three big Calathea variants only (the small ones are seedlings).
    const plant = plants[Math.floor(rand() * Math.min(3, plants.length))].clone(true);
    // The arc lies behind the hollow (−Z): a wall of leaves, the frogs' stems in front of it.
    plant.position.set(center.x + Math.cos(a) * r, 0, center.z + Math.sin(a) * r * 0.8);
    plant.scale.setScalar(0.85 + rand() * 0.3);
    plant.rotation.y = rand() * Math.PI * 2;
    scene.add(plant);
    plant.updateMatrixWorld(true);
  }

  // ── Perches: thin mossy stems arching over the hollow. Leaf frogs sleep, call and climb on twigs like
  // these over water, and the scan was made on one, so every hand and foot closes round its stem.
  const barkMat = new THREE.MeshStandardMaterial({
    map: opts.bark.map,
    normalMap: opts.bark.normal,
    color: 0x9aa07a,
    roughness: 0.95,
  });
  const at = (x: number, y: number, z: number) => new THREE.Vector3(center.x + x, y, center.z + z);
  const stems = [
    [
      at(-0.62, -0.05, 0.1),
      at(-0.3, 0.17, 0.06),
      at(0.06, 0.235, 0.05),
      at(0.42, 0.2, 0.0),
      at(0.75, 0.05, -0.12),
    ],
    [
      at(-0.78, -0.05, -0.5),
      at(-0.46, 0.25, -0.3),
      at(-0.08, 0.36, -0.22),
      at(0.28, 0.42, -0.3),
      at(0.6, 0.44, -0.5),
    ],
    [
      at(0.66, -0.05, 0.14),
      at(0.5, 0.2, -0.05),
      at(0.2, 0.33, -0.36),
      at(-0.2, 0.43, -0.55),
      at(-0.6, 0.47, -0.66),
    ],
  ].map((pts) => new THREE.CatmullRomCurve3(pts, false, "centripetal"));
  for (const curve of stems) {
    const g = new THREE.TubeGeometry(curve, 90, STEM_R, 10);
    const p = g.getAttribute("position");
    const uv = g.getAttribute("uv");
    const v = new THREE.Vector3();
    for (let i = 0; i <= 90; i++) {
      const c = curve.getPointAt(i / 90);
      // Its far end thins to a twig; nodes thicken it a little along the way (never under a frog's hold).
      const k = 1 - 0.75 * Math.max(0, (i / 90 - 0.86) / 0.14);
      for (let j = 0; j <= 10; j++) {
        const n = i * 11 + j;
        v.fromBufferAttribute(p, n)
          .sub(c)
          .multiplyScalar(k * (1 + 0.05 * Math.sin(j * 2.1 + i * 0.7)))
          .add(c);
        p.setXYZ(n, v.x, v.y, v.z);
        uv.setXY(n, uv.getX(n) * 5, uv.getY(n) * 0.35);
      }
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, barkMat);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  // Which stem, how far along it, and which way each frog faces; the first caller sits nearest the lens.
  const PERCH: [number, number, 1 | -1][] = [
    [0, 0.52, -1],
    [1, 0.5, -1],
    [0, 0.76, 1],
    [2, 0.42, 1],
    [1, 0.72, 1],
    [2, 0.66, -1],
    [1, 0.3, 1],
    [0, 0.3, -1],
  ];
  frogG.scene.updateMatrixWorld(true);
  for (let i = 0; i < Math.min(count, PERCH.length); i++) {
    const [si, t, way] = PERCH[i];
    const curve = stems[si];
    const fwd = curve.getTangentAt(t).multiplyScalar(way).normalize();
    const upV = new THREE.Vector3(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize();
    const sideV = new THREE.Vector3().crossVectors(upV, fwd);
    const holder = new THREE.Group();
    // The model's origin is on the stem's axis, its head towards +z, a 5 cm body on a stem 23 mm thick.
    holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(sideV, upV, fwd));
    holder.position.copy(curve.getPointAt(t));
    const frog = frogG.scene.clone(true);
    frog.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.metalness = 0;
      mat.roughness = 0.38; // moist skin
    });
    holder.add(frog);
    scene.add(holder);

    // The vocal sac: a small one under the chin, thin-skinned, the colour of the throat.
    const sac = new THREE.Mesh(
      new THREE.SphereGeometry(0.0062, 20, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0xf0c088,
        roughness: 0.25,
        transmission: 0.25,
        thickness: 0.002,
        clearcoat: 0.6,
      }),
    );
    sac.position.set(-0.0012, 0.0178, 0.0205);
    sac.scale.setScalar(0.001);
    holder.add(sac);
    frogs.push({
      root: holder,
      sac,
      joinAt: i === 0 ? 0.25 : 0.42 + ((i - 1) / Math.max(1, count - 2)) * 0.35,
      offset: rand() * 3,
      rate: 3.6 + rand() * 1.2,
    });
  }

  const firstPos = frogs[0].root.position.clone().add(new THREE.Vector3(0, 0.022, 0));

  // Each note's start (frog index, −1..1 across the arc), for the sound to call in time with the sacs.
  const was = frogs.map(() => 0);
  const notes: number[] = [];

  /** u: chapter progress decides who is calling; time drives the calls themselves. */
  function update(_dt: number, time: number, u: number) {
    for (const [i, f] of frogs.entries()) {
      let inflate = 0;
      if (u >= f.joinAt) {
        // Bursts of ~1 s every ~2.6 s; inside a burst, notes at ~4 per second.
        const cyc = (time + f.offset) % 2.6;
        if (cyc < 1.1) inflate = Math.sin(Math.min(1, ((cyc * f.rate) % 1) / 0.55) * Math.PI);
      }
      if (inflate > 0.05 && was[i] <= 0.05)
        notes.push(frogs.length > 1 ? (i / (frogs.length - 1)) * 2 - 1 : 0);
      was[i] = inflate;
      const sc = 0.15 + 0.85 * inflate;
      f.sac.visible = inflate > 0.02;
      // The sac swells more sideways and downwards than forwards.
      f.sac.scale.set(sc * 0.9, sc * 0.85, sc * 1.15);
      // The flanks pump in time with the sac.
      f.root.children[0].scale.set(1, 1 - inflate * 0.03, 1 + inflate * 0.04);
    }
  }
  update(0, 0, 0);
  notes.length = 0;
  /** The notes begun since the last call (each one's place across the arc, −1..1). */
  const takeNotes = () => notes.splice(0, notes.length);
  return { update, firstPos, takeNotes };
}
