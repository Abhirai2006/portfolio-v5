/**
 * The bark limb the pit viper rests on (chapter 02, see viper.ts). Used by descent.ts.
 */
import * as THREE from "three";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A living limb for the snake to rest on: a gently curving, tapering limb with real bark. */
export function buildBranch(
  tex: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture },
  length = 3.2,
  rTrunk = 0.2,
  rTip = 0.09,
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
    // A limb a pit viper can coil on: ~40 cm thick at the trunk, ~28 cm where it rests, thinner at the tip.
    const r = THREE.MathUtils.lerp(rTrunk, rTip, u);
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
  const radiusAt = (u: number) => THREE.MathUtils.lerp(rTrunk, rTip, u);
  return { mesh: new THREE.Mesh(geo, mat), curve, radiusAt };
}
