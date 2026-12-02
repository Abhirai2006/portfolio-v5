/**
 * The emerald tree boa's resting coil (the centre line its scanned body is posed along, see
 * snake.ts) and the bark branch it rests on. Used by descent.ts (chapter 02).
 */
import * as THREE from "three";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The body's centre line in the branch's frame (branch axis = +X through the origin, radius rb):
 * tail along the branch, saddle coils, then the neck back to the middle with the head on top.
 */
export function bodyPath(rb: number, rbody: number, loops = 4) {
  const pts: THREE.Vector3[] = [];
  const pitch = rbody * 2.05; // coils lie against each other
  const a = rb + rbody; // a coil just touches the branch
  const sag = 0.07; // each coil hangs a little below the branch
  const x0 = -((loops - 1) / 2) * pitch;
  // Tail: lies along the top of the branch, then drops into the first coil.
  for (let i = 0; i <= 8; i++)
    pts.push(new THREE.Vector3(x0 - 0.32 + i * 0.035, a * 0.96, -0.004 * i));
  // Each coil is a little different, as in life: its own sag, tilt and looseness.
  const jitter = [0.0, 0.6, -0.4, 0.9, -0.7, 0.3];
  for (let k = 0; k < loops; k++) {
    const j = jitter[k % jitter.length];
    const sagK = sag * (1 + 0.45 * j);
    const tilt = 0.22 * jitter[(k + 2) % jitter.length];
    const aK = a * (1 + 0.06 * Math.abs(j));
    for (let i = 0; i < 24; i++) {
      const th = (i / 24) * Math.PI * 2;
      const x = x0 + k * pitch + (i / 24) * pitch + Math.sin(th) * tilt * 0.05;
      const y = aK * Math.cos(th) - (sagK * (1 - Math.cos(th))) / 2;
      const z = (aK + 0.012) * Math.sin(th) + Math.max(0, -Math.cos(th)) * tilt * 0.04;
      pts.push(new THREE.Vector3(x, y, z));
    }
  }
  // Neck: from the last coil's top back over the coils to the middle, the head resting on top.
  const xe = x0 + loops * pitch;
  const top = a + rbody * 1.7;
  pts.push(new THREE.Vector3(xe + 0.02, a + 0.01, 0.02));
  pts.push(new THREE.Vector3(xe - 0.03, top, 0.05));
  pts.push(new THREE.Vector3(pitch * 0.6, top + 0.004, 0.06));
  pts.push(new THREE.Vector3(0.0, top + 0.006, 0.08));
  pts.push(new THREE.Vector3(-0.04, top + 0.006, 0.12)); // the head points out over the front of the coils
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
}

/** A living branch for the boa to rest on: a gently curving, tapering limb with real bark. */
export function buildBranch(
  tex: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture },
  length = 3.2,
) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-length * 0.55, -0.12, 0),
    new THREE.Vector3(-length * 0.2, 0.02, 0.02),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(length * 0.25, -0.03, -0.03),
    new THREE.Vector3(length * 0.45, -0.1, 0.02),
  ]);
  const geo = new THREE.TubeGeometry(curve, 80, 1, 16, false);
  // Taper from the trunk end (thick) to the tip.
  const p = geo.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / 17);
    const u = seg / 80;
    curve.getPointAt(u, c);
    // A branch a boa can wrap: ~15 cm thick at the trunk, ~9 cm where the boa rests, thinner at the tip.
    const r = THREE.MathUtils.lerp(0.075, 0.025, u);
    p.setXYZ(
      i,
      c.x + (p.getX(i) - c.x) * r,
      c.y + (p.getY(i) - c.y) * r,
      c.z + (p.getZ(i) - c.z) * r,
    );
  }
  geo.computeVertexNormals();
  for (const t of [tex.map, tex.normalMap, tex.roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 1);
  }
  const mat = new THREE.MeshStandardMaterial({
    map: tex.map,
    normalMap: tex.normalMap,
    roughnessMap: tex.roughnessMap,
    color: 0x9a8f7c,
  });
  return { mesh: new THREE.Mesh(geo, mat), curve };
}
