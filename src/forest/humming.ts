/**
 * Chapter 05 (DECISIONS V24): Ro-Bio as a hummingbird at a flower: sense (it hovers, looking), decide,
 * act (it reaches in and feeds), then backs off. Ro-Bio's arm moves on minimum-jerk curves, the smooth
 * start-and-stop of a reach; a hummingbird's approach to a flower is the same kind of motion.
 *
 * As in life: a swallow-tailed hummingbird is ~16 cm with its tail; hovering, the body hangs tilted up
 * ~40° and the wings sweep 40–50 times a second, seen as a translucent blur (layered phase-shifted
 * copies of the wings); the head stays still while the body makes tiny corrections. The bird:
 * "Swallow-tailed Hummingbird" by gelmi.com.br (CC BY). The flower is a red tubular bloom built in code.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

/** Minimum-jerk position profile (10τ³ − 15τ⁴ + 6τ⁵): zero velocity and acceleration at both ends. */
export const minJerk = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

function buildFlower(at: THREE.Vector3) {
  const g = new THREE.Group();
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.04, 0.45, 0.01),
    new THREE.Vector3(0.02, 0.85, 0),
    new THREE.Vector3(-0.03, 0.98, 0),
  ]);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6b28, roughness: 0.6 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 40, 0.0042, 8, false), stemMat));
  // Five tubular blooms hanging out and down from the top, each ~4.5 cm, flared at the mouth.
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    prof.push(new THREE.Vector2(0.0035 + 0.0025 * t + Math.pow(t, 6) * 0.007, t * 0.045));
  }
  const tubeGeo = new THREE.LatheGeometry(prof, 18);
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8161e,
    roughness: 0.45,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xff6a5a),
    side: THREE.DoubleSide,
  });
  const top = new THREE.Vector3(-0.03, 0.98, 0);
  const mouths: THREE.Vector3[] = [];
  const dirs: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const dir = new THREE.Vector3(Math.cos(a) * 0.75, -0.55, Math.sin(a) * 0.75).normalize();
    const m = new THREE.Mesh(tubeGeo, tubeMat);
    m.position.copy(top);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(m);
    mouths.push(top.clone().addScaledVector(dir, 0.045).add(at));
    dirs.push(dir);
  }
  const calyx = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), stemMat);
  calyx.position.copy(top);
  g.add(calyx);
  g.position.copy(at);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = m.receiveShadow = true;
  });
  return { group: g, mouths, dirs };
}

export function buildHummingbird(scene: THREE.Scene, birdG: GLTF, flowerAt: THREE.Vector3) {
  const flower = buildFlower(flowerAt);
  scene.add(flower.group);
  // The bloom it feeds at: the one facing the camera side (+Z) most.
  let k = 0;
  flower.dirs.forEach((d, i) => {
    if (d.z > flower.dirs[k].z) k = i;
  });
  const mouth = flower.mouths[k];
  const dirIn = flower.dirs[k].clone().negate().setY(0).normalize(); // the bird faces into the bloom

  const src = birdG.scene;
  src.updateMatrixWorld(true);
  let bodyMesh: THREE.Mesh | null = null;
  let wingMesh: THREE.Mesh | null = null;
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (/WING/i.test(m.name)) wingMesh = m;
    else bodyMesh = m;
  });
  const body = bodyMesh as unknown as THREE.Mesh;
  const wing = wingMesh as unknown as THREE.Mesh;
  const bodyBox = new THREE.Box3().setFromObject(body);
  const wingBox = new THREE.Box3().setFromObject(wing);
  const bs = bodyBox.getSize(new THREE.Vector3()).toArray();
  const ws = wingBox.getSize(new THREE.Vector3()).toArray();
  const longAxis = bs.indexOf(Math.max(...bs));
  const rest = [0, 1, 2].filter((a) => a !== longAxis);
  const spanAxis = ws[rest[0]] - bs[rest[0]] > ws[rest[1]] - bs[rest[1]] ? rest[0] : rest[1];
  const strokeAxis = [0, 1, 2].find((a) => a !== longAxis && a !== spanAxis)!;
  const unit = (i: number) => new THREE.Vector3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
  const center = bodyBox.getCenter(new THREE.Vector3());

  // Wing flap in the wing mesh's own space: each side rotates about its shoulder, mirrored.
  const toLocal = new THREE.Matrix4().copy(wing.matrixWorld).invert();
  const cL = center.clone().applyMatrix4(toLocal);
  const spanL = unit(spanAxis).transformDirection(toLocal);
  // The stroke sweeps the wings through a wide arc about an axis along the body (with the body
  // hanging tilted up, that arc is the near-horizontal hovering stroke).
  const axisL = unit(longAxis).transformDirection(toLocal);
  void strokeAxis;
  const shoulderOff = bs[spanAxis] * 0.25;
  const copies = 5;
  const wingGroup = new THREE.Group();
  const angles: { value: number }[] = [];
  for (let i = 0; i < copies; i++) {
    const uAngle = { value: 0 };
    angles.push(uAngle);
    const mat = (wing.material as THREE.MeshStandardMaterial).clone();
    mat.transparent = true;
    mat.opacity = 0.3;
    mat.depthWrite = false;
    mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uAngle = uAngle;
      sh.uniforms.uC = { value: cL };
      sh.uniforms.uSpan = { value: spanL };
      sh.uniforms.uAxis = { value: axisL };
      sh.uniforms.uOff = { value: shoulderOff };
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uAngle; uniform vec3 uC; uniform vec3 uSpan; uniform vec3 uAxis; uniform float uOff;\nvec3 rotA(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k,v)*sin(a) + k*dot(k,v)*(1.0-cos(a)); }",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
{
  float side = sign(dot(transformed - uC, uSpan));
  vec3 sh = uC + uSpan * side * uOff;
  transformed = sh + rotA(transformed - sh, uAxis, uAngle * side);
}`,
        );
    };
    mat.customProgramCacheKey = () => "hb-wing";
    const m = new THREE.Mesh(wing.geometry, mat);
    m.matrixAutoUpdate = false;
    m.matrix.copy(wing.matrixWorld);
    m.renderOrder = 3;
    wingGroup.add(m);
  }

  const bird = new THREE.Group();
  const inner = new THREE.Group();
  const bodyCopy = new THREE.Mesh(body.geometry, body.material);
  bodyCopy.matrixAutoUpdate = false;
  bodyCopy.matrix.copy(body.matrixWorld);
  bodyCopy.castShadow = true;
  inner.add(bodyCopy, wingGroup);
  inner.position.copy(center).negate();
  bird.add(inner);
  const scale = 0.16 / bs[longAxis]; // ~16 cm long including the tail
  bird.scale.setScalar(scale);
  scene.add(bird);

  // The bill's direction: the end of the long axis that is thinner (the bill is a thin spike).
  const billSign = (() => {
    const v = new THREE.Vector3();
    const p = body.geometry.attributes.position;
    let plus = 0;
    let minus = 0;
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i).applyMatrix4(body.matrixWorld).sub(center);
      const a = v.getComponent(longAxis) / (bs[longAxis] / 2);
      const r = Math.hypot(v.getComponent(rest[0]), v.getComponent(rest[1]));
      if (a > 0.7) plus = Math.max(plus, r);
      if (a < -0.7) minus = Math.max(minus, r);
    }
    return plus < minus ? 1 : -1;
  })();
  const billLocal = unit(longAxis).multiplyScalar(billSign);
  const halfLen = (bs[longAxis] / 2) * scale;

  // Hover spots: away from the bloom (sensing), bill at the mouth (feeding).
  const feedAt = mouth.clone().addScaledVector(dirIn, -halfLen * 0.92);
  const hoverAt = feedAt.clone().addScaledVector(dirIn, -0.2).add(new THREE.Vector3(0, 0.04, 0));
  const pos = new THREE.Vector3();
  const qFace = new THREE.Quaternion().setFromUnitVectors(billLocal, dirIn);
  const tilt = new THREE.Quaternion();
  const sideAxis = new THREE.Vector3().crossVectors(dirIn, new THREE.Vector3(0, 1, 0)).normalize();

  function update(time: number, u: number) {
    // sense (hover) → act (min-jerk reach in) → feed → back off (min-jerk) → hover.
    const reach = minJerk((u - 0.35) / 0.22) - minJerk((u - 0.78) / 0.15);
    pos.copy(hoverAt).lerp(feedAt, reach);
    // Tiny hover corrections; almost none while feeding.
    const j = 1 - 0.8 * reach;
    pos.x += Math.sin(time * 3.1) * 0.004 * j;
    pos.y += Math.sin(time * 4.3 + 1) * 0.003 * j;
    pos.z += Math.sin(time * 2.7 + 2) * 0.003 * j;
    bird.position.copy(pos);
    // Facing into the bloom, the body tilted up ~40° (a little less while reaching in).
    tilt.setFromAxisAngle(sideAxis, -(0.7 - 0.25 * reach));
    bird.quaternion.copy(tilt).multiply(qFace);
    // Wings at 45 Hz; the copies spread over the stroke make the blur a real eye or camera sees.
    for (let i = 0; i < copies; i++) angles[i].value = 1.1 * Math.sin(time * Math.PI * 2 * 45 + (i / copies) * Math.PI * 2);
  }
  update(0, 0);
  return { update, mouth, hoverAt };
}
