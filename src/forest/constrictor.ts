/**
 * Chapter 02's snake (V81): a big constrictor wound round a dead limb 9 m up, its head held out over the
 * broken end. "ANACONDA" by Cenker Turhan (CC BY): the model's own coiled pose, frozen; its net pattern
 * is a python's, so the caption names no species.
 *
 * The limb is drawn here, through the middle of the coils: the pose's own numbers are below, measured
 * on the model. The snake breathes, slowly, and now and then its tongue comes out.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng } from "./physics";

/** The line its coils go round, in the model's units: a point on it, and its direction (tail end). */
const AXIS_AT = new THREE.Vector3(-270, 143, 21.8);
const AXIS = new THREE.Vector3(0.914, -0.397, 0.084).normalize();
/** The model is 1458 units along the body; the snake is 3.4 m. */
const SCALE = 3.4 / 1458;
/** The coils leave this much room (radius), and the limb breaks off here, just under the neck. */
const LIMB_R = 18.5;
const BREAK = -90;

/**
 * Where the snake goes: the middle of its coils `at`, and the way the limb runs `inward`, level, to its
 * tree. Gives the matrix from the model's units to the world, so a lens can be placed by the model
 * before it has loaded (its head is at about [-385, 228, 45], facing +z).
 */
export function constrictorFrame(at: THREE.Vector3, inward: THREE.Vector3) {
  const up = new THREE.Vector3(0, 1, 0);
  return new THREE.Matrix4()
    .makeBasis(inward, up, new THREE.Vector3().crossVectors(inward, up))
    .setPosition(at)
    .scale(new THREE.Vector3(SCALE, SCALE, SCALE))
    .multiply(new THREE.Matrix4().makeTranslation(-AXIS_AT.x, -AXIS_AT.y, -AXIS_AT.z));
}

/**
 * It lies in a gap in the leaves, with more of the sky on it than the shade behind: a wide, soft light
 * from over the lens's left shoulder, on the snake and its limb only.
 */
const SKY_FILL = `#include <lights_fragment_end>
{ vec3 L = normalize(vec3(-0.55, 0.62, 0.55)); float d = max(dot(normal, L) * 0.7 + 0.3, 0.0);
  vec3 H = normalize(L + normalize(vViewPosition)); float h = pow(max(dot(normal, H), 0.0), 26.0);
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.92, 1.0, 0.95) * d * d * 1.25;
  reflectedLight.directSpecular += vec3(0.86, 0.96, 1.0) * h * 0.1; }`;

export function buildConstrictor(
  scene: THREE.Scene,
  gltf: GLTF,
  bark: { map: THREE.Texture; normal: THREE.Texture },
  o: { frame: THREE.Matrix4; reach: number },
) {
  const root = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  root.matrixAutoUpdate = false;
  root.matrix.copy(o.frame);
  root.add(gltf.scene);
  root.updateMatrixWorld(true);
  const breath = { value: 0 };
  let tongue: THREE.Object3D | null = null;
  gltf.scene.traverse((n) => {
    const m = n as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    const mat = m.material as THREE.MeshStandardMaterial;
    mat.side = THREE.FrontSide;
    if (/TONGUE/.test(mat.name)) {
      tongue = m;
      mat.color.set(0x5a3038);
    } else if (/BODY/.test(mat.name)) {
      mat.roughness = 1.2;
      const s = m.getWorldScale(new THREE.Vector3()).x;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uBreath = breath;
        sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_end>", SKY_FILL);
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uBreath;")
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>\ntransformed += objectNormal * uBreath * ${(0.0016 / s).toFixed(5)};`,
          );
      };
    }
  });

  // ── The limb: a dead one, from its tree out through the coils to where it snapped ───────────────
  const toWorld = (t: number) => AXIS_AT.clone().addScaledVector(AXIS, t).applyMatrix4(root.matrix);
  const a = toWorld(BREAK);
  const dir = toWorld(100).sub(a).normalize();
  const len = o.reach;
  const held = 0.46; // metres of it inside the coils: straight, and as thick as they leave room for
  const rand = rng(77);
  const u = new THREE.Vector3().crossVectors(dir, up).normalize();
  const v = new THREE.Vector3().crossVectors(dir, u);
  const rows = 60;
  const around = 18;
  const P: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  const splinter = Array.from({ length: around + 1 }, () => rand());
  splinter[around] = splinter[0];
  for (let j = 0; j <= rows; j++) {
    const s = Math.pow(j / rows, 1.25) * len;
    const past = Math.max(0, s - held);
    const r = LIMB_R * SCALE * (1 + Math.min(1.6, past * 0.8));
    // Past the coils it bends as real limbs do.
    const bx = 0.05 * Math.sin(past * 2.1) * Math.min(1, past * 2);
    const by = 0.04 * Math.sin(past * 1.3 + 0.6) * Math.min(1, past * 2);
    for (let i = 0; i <= around; i++) {
      const th = (i / around) * Math.PI * 2;
      const knot = 1 + 0.05 * Math.sin(th * 3 + s * 5) + 0.04 * Math.sin(th * 5 - s * 11);
      const q = a
        .clone()
        // The break is a ring of splinters, not a cut.
        .addScaledVector(dir, s - (j === 0 ? 0.006 + splinter[i] * 0.022 : 0))
        .addScaledVector(u, Math.cos(th) * r * knot + bx)
        .addScaledVector(v, Math.sin(th) * r * knot + by);
      P.push(q.x, q.y, q.z);
      U.push(s * 2.2, (i / around) * 1);
      if (i < around && j < rows) {
        const k = j * (around + 1) + i;
        I.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
      }
    }
  }
  // Pale, torn wood inside the break, its picture laid on flat.
  const tone = new Array((P.length / 3) * 3).fill(1);
  const ringN = P.length / 3;
  for (let i = 0; i <= around; i++) {
    P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const th = (i / around) * Math.PI * 2;
    U.push(0.5 + Math.cos(th) * 0.003, 0.5 + Math.sin(th) * 0.012);
    tone.push(1.7, 1.42, 1.1);
  }
  const heart = P.length / 3;
  P.push(...a.clone().addScaledVector(dir, 0.012).toArray());
  U.push(0.5, 0.5);
  tone.push(1.2, 0.98, 0.74);
  for (let i = 0; i < around; i++) I.push(heart, ringN + i + 1, ringN + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(tone, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const wood = new THREE.MeshStandardMaterial({
    map: bark.map,
    normalMap: bark.normal,
    roughness: 0.95,
    color: 0xcfc3ae,
    side: THREE.DoubleSide,
    vertexColors: true,
  });
  wood.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <lights_fragment_end>", SKY_FILL);
  };
  const limb = new THREE.Mesh(g, wood);
  limb.castShadow = limb.receiveShadow = true;
  limb.userData.keep = true;
  root.userData.keep = true;
  scene.add(root, limb);

  const rest = tongue ? (tongue as THREE.Object3D).position.clone() : null;
  const step = new THREE.Vector3();
  if (tongue) {
    // The head points along the model's z; how far that is in the tongue's own parent.
    const parent = (tongue as THREE.Object3D).parent!;
    parent.updateMatrixWorld(true);
    step
      .set(-3, -1, 27)
      .applyMatrix4(new THREE.Matrix4().extractRotation(root.matrix))
      .multiplyScalar(SCALE)
      .applyMatrix4(new THREE.Matrix4().extractRotation(parent.matrixWorld).invert())
      .divideScalar(parent.getWorldScale(new THREE.Vector3()).x);
  }
  return {
    update(time: number) {
      // About one breath in seven seconds, and a pause.
      breath.value = Math.pow(0.5 + 0.5 * Math.sin(time * 0.9), 2) - 0.3;
      if (tongue && rest) {
        const c = time % 6.5;
        const outT = c < 1.1 ? Math.sin((c / 1.1) * Math.PI) : 0;
        const wave = outT > 0 ? Math.sin(time * 26) * 0.12 : 0;
        (tongue as THREE.Object3D).position.copy(rest).addScaledVector(step, outT * (1 + wave));
      }
    },
  };
}
