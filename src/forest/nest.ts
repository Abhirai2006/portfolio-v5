/**
 * Chapter 08 · the nest (V74). In the Amazon's forests most termites do not raise tall mounds: the
 * common sight is a dark, lumpy carton nest on a tree (Nasutitermes), chewed wood and soil glued
 * together, with covered runways leading down the trunk. This one hangs on the flank of the giant kapok.
 *
 * The shape is drawn in code; its surface is a real mud scan ("Brown Mud 02", Poly Haven, CC0). The nest
 * and its runways are laid on the tree's own bark by casting rays at it, so nothing floats.
 */
import * as THREE from "three";
import { rng } from "./physics";

export type NestMaps = { diff: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture };

const h3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, y: number, z: number) {
  const i = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const f = [x - i[0], y - i[1], z - i[2]].map((t) => t * t * (3 - 2 * t));
  let v = 0;
  for (let k = 0; k < 8; k++) {
    const a = k & 1;
    const b = (k >> 1) & 1;
    const c = k >> 2;
    v +=
      h3(i[0] + a, i[1] + b, i[2] + c) *
      (a ? f[0] : 1 - f[0]) *
      (b ? f[1] : 1 - f[1]) *
      (c ? f[2] : 1 - f[2]);
  }
  return v;
}

/** The mud scan laid on from three sides (in metres), so the lumps carry no stretched texture. */
function cartonMaterial(maps: NestMaps) {
  for (const t of [maps.diff, maps.nor, maps.arm]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    vertexColors: true,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tD = { value: maps.diff };
    sh.uniforms.tN = { value: maps.nor };
    sh.uniforms.tA = { value: maps.arm };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWn;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D tD, tN, tA; varying vec3 vW; varying vec3 vWn;
vec3 triW(){ vec3 w = pow(abs(normalize(vWn)), vec3(4.0)); return w / (w.x + w.y + w.z); }
vec3 tri(sampler2D t, float s){ vec3 w = triW(); return texture2D(t, vW.zy * s).rgb * w.x + texture2D(t, vW.xz * s).rgb * w.y + texture2D(t, vW.xy * s).rgb * w.z; }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{ vec3 c = tri(tD, 1.9); float ao = tri(tA, 1.9).r;
  // Carton: chewed wood, dark brown, greyer where it is old and dry.
  diffuseColor.rgb *= mix(c, vec3(dot(c, vec3(0.333))), 0.25) * vec3(1.25, 1.02, 0.84) * mix(0.5, 1.0, ao) * 0.62; }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{ vec3 w = triW(); vec3 n0 = normalize(vWn);
  vec3 a = texture2D(tN, vW.zy * 1.9).xyz * 2.0 - 1.0; vec3 b = texture2D(tN, vW.xz * 1.9).xyz * 2.0 - 1.0; vec3 c = texture2D(tN, vW.xy * 1.9).xyz * 2.0 - 1.0;
  vec3 d = vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z;
  normal = normalize((viewMatrix * vec4(normalize(n0 + d * 0.9), 0.0)).xyz); }`,
      );
  };
  return mat;
}

/**
 * The kapok is one model 62 m tall, so its own bark photo is stretched thin at arm's length. Within a
 * few metres of the lens a finer bark scan, laid on in world metres, takes over from it.
 */
function closeBark(
  mat: THREE.MeshStandardMaterial,
  bark: { map: THREE.Texture; normal: THREE.Texture },
) {
  if (mat.userData.closeBark) return;
  mat.userData.closeBark = true;
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    sh.uniforms.tBark = { value: bark.map };
    sh.uniforms.tBarkN = { value: bark.normal };
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D tBark, tBarkN;
vec3 barkN; vec3 barkW; float barkNear;`,
      )
      .replace(
        "#include <map_fragment>",
        `vec4 sampledDiffuseColor = texture2D( map, vMapUv );
barkNear = 1.0 - smoothstep( 6.0, 16.0, vFogDepth );
barkN = normalize( cross( dFdx( vFogWorld ), dFdy( vFogWorld ) ) );
barkW = pow( abs( barkN ), vec3( 3.0 ) ); barkW /= barkW.x + barkW.y + barkW.z;
if ( barkNear > 0.0 ) {
  vec3 b = texture2D( tBark, vFogWorld.zy * 0.55 ).rgb * barkW.x + texture2D( tBark, vFogWorld.xz * 0.55 ).rgb * barkW.y + texture2D( tBark, vFogWorld.xy * 0.55 ).rgb * barkW.z;
  vec3 soft = texture2D( map, vMapUv, 5.0 ).rgb; // the tree's own colour, without the smear
  // Smooth grey kapok bark: the scan gives it grain and cracks, lichen and damp streak it.
  float g = dot( b, vec3( 0.333 ) );
  float blot = 0.5 + 0.5 * sin( vFogWorld.y * 1.7 + sin( vFogWorld.x * 2.3 + vFogWorld.z * 1.9 ) * 1.6 );
  vec3 near = mix( soft, vec3( dot( soft, vec3( 0.333 ) ) ), 0.35 ) * mix( vec3( 1.0 ), vec3( 0.80, 0.96, 0.74 ), blot * 0.6 ) * ( 0.35 + g * 3.4 );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, near, barkNear * 0.92 );
}
diffuseColor *= sampledDiffuseColor;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
if ( barkNear > 0.0 ) {
  vec3 a = texture2D( tBarkN, vFogWorld.zy * 0.55 ).xyz * 2.0 - 1.0; vec3 c = texture2D( tBarkN, vFogWorld.xy * 0.55 ).xyz * 2.0 - 1.0;
  vec3 d = vec3( 0.0, a.y, a.x ) * barkW.x + vec3( c.x, c.y, 0.0 ) * barkW.z;
  normal = normalize( normal + ( viewMatrix * vec4( d, 0.0 ) ).xyz * 0.8 * barkNear );
}`,
      );
  };
  mat.customProgramCacheKey = () => `kapok-close-${mat.name}`;
  mat.needsUpdate = true;
}

export function buildNest(
  scene: THREE.Scene,
  tree: THREE.Object3D,
  maps: NestMaps,
  bark: { map: THREE.Texture; normal: THREE.Texture },
  opts: { from: THREE.Vector3; aim: THREE.Vector3; lite: boolean },
) {
  // ── The bark near the nest, copied out of the big tree once, so rays are quick ──────────────────
  const dir = opts.aim.clone().sub(opts.from).normalize();
  tree.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(opts.from, dir, 0, 30);
  const barks: THREE.Mesh[] = [];
  tree.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && /bark|branch/i.test((m.material as THREE.Material).name)) barks.push(m);
  });
  for (const m of barks) closeBark(m.material as THREE.MeshStandardMaterial, bark);
  const first = ray.intersectObjects(barks, false)[0];
  if (!first) return null;
  const center = first.point.clone();
  const tri: number[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const m of barks) {
    const p = m.geometry.getAttribute("position");
    const ix = m.geometry.index;
    const n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++)
        v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
      if (v.some((q) => q.distanceTo(center) < 3.4)) for (const q of v) tri.push(q.x, q.y, q.z);
    }
  }
  const patchGeo = new THREE.BufferGeometry();
  patchGeo.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
  patchGeo.computeVertexNormals();
  const patch = new THREE.Mesh(patchGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  patch.updateMatrixWorld(true);
  // Outward: from the bark back towards the viewer, level with the ground.
  const out = dir.clone().negate().setY(0).normalize();
  /** The bark's surface under a point near it, seen from outside. */
  const onBark = (p: THREE.Vector3) => {
    ray.set(p.clone().addScaledVector(out, 1.6), out.clone().negate());
    ray.far = 4;
    const hit = ray.intersectObject(patch, false)[0];
    if (!hit) return null;
    const n = hit.face!.normal.clone();
    if (n.dot(out) < 0) n.negate();
    return { p: hit.point, n };
  };

  const mat = cartonMaterial(maps);
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(up, out).normalize();

  // ── The nest: a lumpy, upright egg pressed against the bark ─────────────────────────────────────
  const W = 0.36;
  const H = 0.55;
  const D = 0.34;
  const geo = new THREE.IcosahedronGeometry(1, opts.lite ? 24 : 48);
  const pos = geo.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const lump = noise(p.x * 2.1 + 5, p.y * 2.4, p.z * 2.1) - 0.5;
    const knob = noise(p.x * 6.5, p.y * 6.5 + 3, p.z * 6.5) - 0.5;
    const grit = noise(p.x * 19, p.y * 19, p.z * 19) - 0.5;
    const r = 1 + lump * 0.42 + knob * 0.2 + grit * 0.055;
    // Heavier below the middle, like a drop.
    const w = 1 - 0.16 * p.y;
    pos.setXYZ(i, p.x * W * r * w, p.y * H * r, p.z * D * r * w);
    const shade = 0.7 + 0.42 * (knob + 0.5) + lump * 0.3;
    col.set([shade, shade, shade], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const nest = new THREE.Mesh(geo, mat);
  const basis = new THREE.Matrix4().makeBasis(side, up, out);
  nest.quaternion.setFromRotationMatrix(basis);
  nest.position.copy(center).addScaledVector(out, D * 0.42);
  nest.castShadow = nest.receiveShadow = true;
  nest.userData.keep = true;
  scene.add(nest);

  // ── Runways: covered ways of the same carton, winding along the bark, up and down ────────────────
  const rand = rng(88);
  const V: number[] = [];
  const I: number[] = [];
  const C: number[] = [];
  const RING = 7;
  const run = (start: THREE.Vector3, heading: number, len: number, wide: number, depth: number) => {
    let a = heading;
    let at = start.clone();
    let prev = -1;
    const steps = Math.floor(len / 0.028);
    for (let i = 0; i < steps; i++) {
      a += (rand() - 0.5) * 0.42 + (heading - a) * 0.09;
      at = at
        .clone()
        .addScaledVector(side, Math.sin(a) * 0.028)
        .addScaledVector(up, -Math.cos(a) * 0.028);
      const hit = onBark(at);
      if (!hit || hit.p.y < 0.12 || hit.p.distanceTo(at) > 0.35) break;
      at.copy(hit.p);
      const t = new THREE.Vector3()
        .addScaledVector(side, Math.sin(a))
        .addScaledVector(up, -Math.cos(a));
      const b = new THREE.Vector3().crossVectors(hit.n, t).normalize();
      const end = Math.min(1, (steps - i) / 6);
      const w = wide * (0.85 + rand() * 0.4) * (0.4 + 0.6 * end);
      const base = V.length / 3;
      for (let k = 0; k < RING; k++) {
        const th = (k / (RING - 1)) * Math.PI;
        const q = hit.p
          .clone()
          .addScaledVector(b, Math.cos(th) * w)
          .addScaledVector(hit.n, Math.sin(th) * w * 0.62 - 0.003);
        V.push(q.x, q.y, q.z);
        const s = 0.95 + rand() * 0.35;
        C.push(s, s, s);
      }
      if (prev >= 0)
        for (let k = 0; k < RING - 1; k++)
          I.push(prev + k, prev + k + 1, base + k, base + k, prev + k + 1, base + k + 1);
      prev = base;
      if (depth > 0 && i > 14 && rand() < 0.03)
        run(
          at,
          a + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.4),
          len * 0.45,
          wide * 0.75,
          depth - 1,
        );
    }
  };
  const from = (x: number, y: number) =>
    center.clone().addScaledVector(side, x).addScaledVector(up, y);
  run(from(-0.08, -0.42), -0.12, 2.4, 0.017, 1);
  run(from(0.12, -0.4), 0.3, 2.0, 0.014, 1);
  run(from(0.05, 0.42), Math.PI - 0.15, 1.8, 0.015, 1);
  run(from(-0.22, 0.2), Math.PI + 0.7, 1.1, 0.012, 0);
  if (V.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(V, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const m = mat.clone();
    m.onBeforeCompile = mat.onBeforeCompile;
    m.side = THREE.DoubleSide;
    const ways = new THREE.Mesh(g, m);
    ways.userData.keep = true;
    scene.add(ways);
  }
  patchGeo.dispose();
  return { center: nest.position.clone(), out };
}
