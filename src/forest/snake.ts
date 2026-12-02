/**
 * The emerald tree boa of chapter 02 (DECISIONS V19, V20): a real scanned snake (the "Black Mamba"
 * model by Animal Animator, CC BY 4.0: every scale modelled, a 105-bone skeleton and a tongue
 * animation) made into a true Corallus caninus:
 *  - its skeleton is posed bone by bone along the boa's resting coil over the branch (saddle loops,
 *    head on top), so the real scales follow the pose;
 *  - recoloured in the shader from each vertex's place on the body: emerald back with white bars and
 *    a broken white spine line, lighter flanks, a pale yellow belly, the scale detail kept;
 *  - the head is widened into a boa's triangle, with heat-sensing pits along the upper lip and eyes
 *    with vertical slit pupils;
 *  - the model's own idle animation flicks the tongue; the body breathes.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

const basis = (d: THREE.Vector3, up: THREE.Vector3) => {
  const x = d.clone().normalize();
  const y = up.clone().addScaledVector(x, -up.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeBasis(x, y, z);
};

/** Iris with a vertical slit pupil (emerald tree boas: grey-green to golden iris, slit pupil). */
function eyeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, "#c9b35a");
  grd.addColorStop(0.55, "#8f8a3c");
  grd.addColorStop(0.9, "#4c5a25");
  grd.addColorStop(1, "#1d2410");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  // Radial fibres in the iris.
  g.strokeStyle = "rgba(40,30,10,0.25)";
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14);
    g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60);
    g.stroke();
  }
  // The vertical slit.
  g.fillStyle = "#050403";
  g.beginPath();
  g.ellipse(64, 64, 7, 46, 0, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type SnakePose = {
  /** The coil's centre line, in branch-local metres, tail (u = 0) to snout (u = 1). */
  curve: THREE.Curve<THREE.Vector3>;
  /** "Up" for the back at u: away from the branch. */
  upAt: (u: number, out: THREE.Vector3) => THREE.Vector3;
};

export function buildSnake(gltf: GLTF, pose: SnakePose) {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const bones: Record<string, THREE.Bone> = {};
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name.replace(/_\d+$/, "")] = o as THREE.Bone;
  });
  // The body chain, neck to tail tip.
  const chain: THREE.Bone[] = [];
  const pad = (i: number) => String(i).padStart(2, "0");
  for (let i = 1; bones[`spine_${pad(i)}`]; i++) chain.push(bones[`spine_${pad(i)}`]);
  for (let i = 1; bones[`tail_${pad(i)}`]; i++) chain.push(bones[`tail_${pad(i)}`]);
  const head = bones.head;
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bind = (b: THREE.Object3D) => new THREE.Matrix4().multiplyMatrices(rootInv, b.matrixWorld);
  const bindM = chain.map(bind);
  const headBind = bind(head);
  const pos = bindM.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  // Arc length along the body from the neck, in model units; the head reaches ahead of the neck.
  const s: number[] = [0];
  for (let i = 1; i < pos.length; i++) s.push(s[i - 1] + pos[i].distanceTo(pos[i - 1]));
  // Skinned vertices live in bind space (bindMatrix: the loader binds before placing the model), the
  // same space as the bones here; never apply the mesh's own world matrix to them.
  const headMeshes: THREE.SkinnedMesh[] = [];
  const bodyMeshes: THREE.SkinnedMesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const name = (m.material as THREE.Material).name;
    if (/Head/i.test(name)) headMeshes.push(m);
    else if (/Body/i.test(name)) bodyMeshes.push(m);
  });
  // Vertex → snake space. The compressed file stores positions in a quantised range and folds the
  // scale-back into the skin's bind matrices, so: rest bone world × its inverse bind × bindMatrix.
  const toRoot = new Map<THREE.SkinnedMesh, THREE.Matrix4>();
  for (const m of [...headMeshes, ...bodyMeshes]) {
    const b0 = m.skeleton.bones[0];
    const d = new THREE.Matrix4().multiplyMatrices(rootInv, b0.matrixWorld).multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix);
    toRoot.set(m, d);
  }
  const UP = new THREE.Vector3(0, 1, 0);
  const headFwd = pos[0].clone().sub(pos[1]).setY(0).normalize();
  const lat = new THREE.Vector3().crossVectors(headFwd, UP).normalize();
  let headLen = 0;
  {
    const v = new THREE.Vector3();
    for (const m of headMeshes) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 5) {
        v.fromBufferAttribute(p, i).applyMatrix4(toRoot.get(m)!);
        headLen = Math.max(headLen, v.sub(pos[0]).dot(headFwd));
      }
    }
  }
  const modelLen = headLen + s[s.length - 1];
  const L = pose.curve.getLength();
  const k = L / modelLen; // model units → metres
  root.scale.setScalar(k);

  // Per-vertex body coordinates for the colouring: distance from the snout (m), how "dorsal" the
  // vertex is (+1 back, −1 belly) and which side it is on.
  const tagVertices = (m: THREE.SkinnedMesh, isHead: boolean) => {
    const p = m.geometry.attributes.position;
    const aS = new Float32Array(p.count);
    const aD = new Float32Array(p.count);
    const aL = new Float32Array(p.count);
    const v = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const c = new THREE.Vector3();
    const out = new THREE.Vector3();
    const side = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(toRoot.get(m)!);
      let bs = 0;
      let dir = headFwd;
      if (isHead) {
        const along = out.copy(v).sub(pos[0]).dot(headFwd);
        bs = headLen - along;
        c.copy(pos[0]).addScaledVector(headFwd, along);
      } else {
        let best = 1e9;
        let bj = 0;
        let bt = 0;
        for (let j = 0; j < pos.length - 1; j++) {
          ab.copy(pos[j + 1]).sub(pos[j]);
          const t = Math.min(1, Math.max(0, out.copy(v).sub(pos[j]).dot(ab) / ab.lengthSq()));
          const d = out.copy(pos[j]).addScaledVector(ab, t).distanceToSquared(v);
          if (d < best) {
            best = d;
            bj = j;
            bt = t;
          }
        }
        ab.copy(pos[bj + 1]).sub(pos[bj]);
        c.copy(pos[bj]).addScaledVector(ab, bt);
        dir = ab.clone().normalize();
        bs = headLen + s[bj] + bt * (s[bj + 1] - s[bj]);
      }
      out.copy(v).sub(c);
      out.addScaledVector(dir, -out.dot(dir));
      const len = out.length() || 1;
      side.crossVectors(dir, UP);
      aS[i] = bs * k;
      aD[i] = out.dot(UP) / len;
      aL[i] = out.dot(side) / len;
    }
    m.geometry.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
    m.geometry.setAttribute("aD", new THREE.BufferAttribute(aD, 1));
    m.geometry.setAttribute("aL", new THREE.BufferAttribute(aL, 1));
  };
  headMeshes.forEach((m) => tagVertices(m, true));
  bodyMeshes.forEach((m) => tagVertices(m, false));

  const uBreath = { value: 0 };
  const recolour = (m: THREE.SkinnedMesh, isHead: boolean) => {
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    mat.roughness = 0.42;
    mat.metalness = 0;
    mat.envMapIntensity = 0.5;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uBreath = uBreath;
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float aS; attribute float aD; attribute float aL; varying float vS; varying float vD; varying float vL; uniform float uBreath;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
vS = aS; vD = aD; vL = aL;
// Breathing: the mid-body swells a little about 15 times a minute (model units: radius ≈ 0.03).
transformed += objectNormal * uBreath * 0.0005 * smoothstep(0.25, 0.5, aS) * (1.0 - smoothstep(0.9, 1.3, aS));`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vS; varying float vD; varying float vL;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
{
  // Keep the scan's scale detail as light and shade; replace the mamba's colours with a boa's.
  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  float detail = clamp(lum / 0.42, 0.55, 1.45);
  vec3 emerald = vec3(0.012, 0.26, 0.045);
  vec3 flank = vec3(0.06, 0.42, 0.07);
  vec3 belly = vec3(0.62, 0.62, 0.12);
  vec3 white = vec3(0.86, 0.9, 0.82);
  vec3 c = mix(flank, emerald, smoothstep(0.1, 0.85, vD));
  c = mix(c, belly, smoothstep(-0.35, -0.75, vD));
  ${
    isHead
      ? `// Head: green above, yellow-white lips; dark heat pits in a row along the upper lip.
  float lip = 1.0 - smoothstep(0.0, 0.18, abs(vD + 0.05));
  c = mix(c, vec3(0.7, 0.72, 0.35), lip * 0.6);
  float pits = smoothstep(0.35, 0.0, abs(fract(vS / 0.0045) - 0.5)) * (1.0 - smoothstep(0.0, 0.06, abs(vD + 0.12))) * step(0.006, vS) * step(vS, 0.034);
  c *= 1.0 - pits * 0.75;`
      : `// White dorsal bars: irregular, about every 12 cm, some missing.
  float sp = vS / 0.12;
  float cell = floor(sp);
  float f = fract(sp + 0.3 * sin(cell * 1.7));
  float w = 0.035 + 0.035 * fract(sin(cell * 12.9) * 43758.5);
  // A bar narrows as it runs down the flank (a triangle seen from above), and some cells have none.
  // Marks stay high on the back (a real boa's white is along the spine), and about half the cells have one.
  float reach = 0.22 + 0.2 * fract(sin(cell * 7.3) * 9137.1);
  float bar = (1.0 - smoothstep(w, w + 0.012, abs(f - 0.5))) * smoothstep(1.0 - reach, 1.0 - reach * 0.55, vD) * step(0.5, fract(sin(cell * 3.1) * 2741.7));
  float spine = 0.0; // (a drawn spine line read as road paint: the bars alone match the species)
  c = mix(c, white, max(bar, spine) * step(0.06, vS));`
  }
  diffuseColor.rgb = c * detail;
}`,
        );
    };
    mat.customProgramCacheKey = () => (isHead ? "boa-head" : "boa-body");
    m.material = mat;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
  };
  headMeshes.forEach((m) => recolour(m, true));
  bodyMeshes.forEach((m) => recolour(m, false));

  // ── Pose: every chain bone onto the coil ──────────────────────────────────────
  const T = new THREE.Vector3();
  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const target: THREE.Matrix4[] = [];
  for (let i = 0; i < chain.length; i++) {
    // Arc length from the snout (m) → curve parameter (the curve runs tail → snout).
    const u = Math.min(1, Math.max(0, 1 - ((headLen + s[i]) * k) / L));
    pose.curve.getPointAt(u, P);
    pose.curve.getTangentAt(u, T);
    pose.upAt(u, N);
    const dBind = i < chain.length - 1 ? pos[i + 1].clone().sub(pos[i]) : pos[i].clone().sub(pos[i - 1]);
    const rot = new THREE.Matrix4().multiplyMatrices(basis(T.clone().negate(), N), basis(dBind, UP).invert());
    // Keep each bone's own bind scale (this rig's bones are scaled): rotate the full bind matrix.
    const m = new THREE.Matrix4().copy(bindM[i]).setPosition(0, 0, 0).premultiply(rot);
    m.setPosition(P.x / k, P.y / k, P.z / k);
    target.push(m);
  }
  const setWorld = (b: THREE.Object3D, w: THREE.Matrix4, parentW: THREE.Matrix4) => {
    const local = new THREE.Matrix4().copy(parentW).invert().multiply(w);
    local.decompose(b.position, b.quaternion, b.scale);
  };
  const parentWorld = (b: THREE.Object3D) => {
    const i = chain.indexOf(b.parent as THREE.Bone);
    return i >= 0 ? target[i] : bind(b.parent!);
  };
  chain.forEach((b, i) => setWorld(b, target[i], parentWorld(b)));
  // The head lies along the end of the coil, resting flat on top of it (the rest pose holds it raised).
  const headPosed = new THREE.Matrix4();
  {
    pose.curve.getPointAt(1, P);
    pose.curve.getTangentAt(0.985, T);
    pose.upAt(0.985, N);
    const rot = new THREE.Matrix4().multiplyMatrices(basis(T, N), basis(headFwd, UP).invert());
    const headW = headPosed.copy(headBind).setPosition(0, 0, 0).premultiply(rot);
    headW.setPosition(new THREE.Vector3().setFromMatrixPosition(target[0]));
    setWorld(head, headW, parentWorld(head));
  }
  // A boa's head: broad and triangular behind the eyes, a little flatter than a mamba's.
  {
    const inv = new THREE.Matrix4().extractRotation(headBind).invert();
    const latLocal = lat.clone().applyMatrix4(inv);
    const upLocal = UP.clone().applyMatrix4(inv);
    const axis = (v: THREE.Vector3) => {
      const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
      return a.indexOf(Math.max(...a));
    };
    const sc = [1, 1, 1];
    sc[axis(latLocal)] = 1.38;
    sc[axis(upLocal)] = 0.9;
    head.scale.multiply(new THREE.Vector3(sc[0], sc[1], sc[2]));
  }

  // Eyes with slit pupils, set where the scan's eyes are: ~62% of the way from the neck to the snout,
  // a little above the head's mid-line, at the side of the head; parented to the head bone.
  {
    const v = new THREE.Vector3();
    const near = new THREE.Vector3();
    let halfW = 0;
    let midY = 0;
    let n = 0;
    for (const m of headMeshes) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(toRoot.get(m)!);
        near.copy(v).sub(pos[0]);
        const along = near.dot(headFwd) / headLen;
        if (along < 0.55 || along > 0.7) continue;
        halfW = Math.max(halfW, Math.abs(near.dot(lat)));
        midY += near.dot(UP);
        n++;
      }
    }
    midY = n ? midY / n : 0;
    if (!halfW) halfW = headLen * 0.17;
    const pick = [1, -1].map((sd) =>
      pos[0].clone().addScaledVector(headFwd, headLen * 0.62).addScaledVector(UP, midY + halfW * 0.35).addScaledVector(lat, sd * halfW * 0.82),
    );
    const headInv = new THREE.Matrix4().copy(headBind).invert();
    const eyeR = headLen * 0.05; // ~4 mm on an 8 cm head, as in a real boa
    // A sphere's texture centre faces +X; turn it to +Z so the pupil looks outwards.
    const eyeGeo = new THREE.SphereGeometry(eyeR, 24, 16).rotateY(-Math.PI / 2);
    const iris = new THREE.MeshPhysicalMaterial({ map: eyeTexture(), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
    // Bind space → the posed head: the head's new pose, with the same widening as the head (×1.38
    // sideways, ×0.9 in height), so the eyes sit on the posed head's surface. They hang off the
    // snake's root (uniform scale), not off the bone, whose world scale is not uniform.
    const toPosed = new THREE.Matrix4().multiplyMatrices(headPosed, headInv);
    pick.forEach((pt, i) => {
      const outward = lat.clone().multiplyScalar(i === 0 ? 1 : -1).addScaledVector(UP, 0.35).normalize();
      const rel = pt.clone().addScaledVector(outward, -eyeR * 0.45).sub(pos[0]);
      const a2 = rel.dot(headFwd);
      const l2 = rel.dot(lat) * 1.38;
      const u2 = rel.dot(UP) * 0.9;
      const c = pos[0].clone().addScaledVector(headFwd, a2).addScaledVector(lat, l2).addScaledVector(UP, u2).applyMatrix4(toPosed);
      const out2 = outward.clone().transformDirection(toPosed);
      const up2 = UP.clone().transformDirection(toPosed);
      const ball = new THREE.Mesh(eyeGeo, iris);
      // The sphere's +Z (the texture's centre: the pupil) faces outwards; the slit stays upright.
      const look = new THREE.Matrix4().lookAt(new THREE.Vector3(), out2.clone().negate(), up2);
      ball.quaternion.setFromRotationMatrix(look);
      ball.position.copy(c);
      ball.castShadow = false;
      root.add(ball);
    });
  }

  // The model's own idle animation, for the tongue only (the body keeps the coil).
  const mixer = new THREE.AnimationMixer(root);
  const idle = gltf.animations.find((a) => /Idle/i.test(a.name));
  if (idle) {
    const clip = idle.clone();
    // A snake flicks its tongue through a notch in the lip: the jaws stay closed.
    clip.tracks = clip.tracks.filter((t) => /^tongue/.test(t.name));
    mixer.clipAction(clip).play();
  }

  function update(dt: number, time: number) {
    mixer.update(dt);
    uBreath.value = Math.sin(time * 1.6);
  }
  return { object: root, update, head };
}
