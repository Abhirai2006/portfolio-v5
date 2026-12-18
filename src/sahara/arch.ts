/**
 * Chapter 06 of the Sahara (V60), "A house you walk into": a sandstone arch standing out of the sand,
 * like those the wind has carved in the Sahara's plateaus (Tassili n'Ajjer, Ennedi). The camera walks
 * through it on the way to the oasis. Its shape is drawn in code (a thick tube along an arched curve,
 * roughened, and a few fallen blocks at its feet); its surface is a real rock scan (V68, see RockMaps).
 */
import * as THREE from "three";
import { duneHeight } from "./dunes";

/** Where it stands, and the way through it (the walk's direction from chapter 06 to 07). */
export const ARCH_AT = new THREE.Vector2(-108.8, -11.6);
const THROUGH = new THREE.Vector2(-0.72, 0.69).normalize();

/** Smooth bumpy noise from sums of sines (no lattice: cheap and the same everywhere). */
function bumps(x: number, y: number, z: number) {
  return (
    Math.sin(x * 1.7 + y * 0.6) * 0.5 +
    Math.sin(y * 2.3 - z * 1.1 + 1.2) * 0.3 +
    Math.sin(z * 3.1 + x * 1.9 + 2.4) * 0.2 +
    Math.sin(x * 5.3 + y * 4.1 + z * 3.7) * 0.12
  );
}

/** Real rock on a drawn shape: Poly Haven's "Cliff Side" photo-scan (CC0), 1.83 m across, laid on in
 *  world space from three sides (triplanar), so it needs no UVs and never stretches over the curve. */
export type RockMaps = { diff: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture };
const ROCK_METRES = 1.83;

const STONE_GLSL = /* glsl */ `
varying vec3 vWP;
varying vec3 vWN;
uniform sampler2D rockDiff;
uniform sampler2D rockNor;
uniform sampler2D rockArm;
vec3 triW(vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
vec4 tri(sampler2D t, vec3 p, vec3 w){
  return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
}
`;

function stoneMaterial(rock: RockMaps) {
  const mat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 1,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rockDiff = { value: rock.diff };
    sh.uniforms.rockNor = { value: rock.nor };
    sh.uniforms.rockArm = { value: rock.arm };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${STONE_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec3 rw = triW(normalize(vWN));
vec3 rp = vWP / ${ROCK_METRES.toFixed(2)};
vec3 rArm = tri(rockArm, rp, rw).rgb;
{
  // The scanned rock, warmed toward the Sahara's red sandstone, with faint bedding layers so the
  // repeat of the 1.83 m scan does not show.
  vec3 rock = tri(rockDiff, rp, rw).rgb;
  float y = vWP.y + 0.4 * sin(vWP.x * 0.3 + vWP.z * 0.2);
  float band = sin(y * 2.3 + 1.1) * 0.5 + 0.5;
  vec3 tint = mix(vec3(1.36, 0.98, 0.74), vec3(1.5, 1.14, 0.88), band);
  diffuseColor.rgb *= rock * tint * mix(1.0, rArm.r, 0.7);
  // Desert varnish: darker where rain once ran down.
  diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.6, 1.0, sin(vWP.x * 2.0 + vWP.z * 1.3) * 0.5 + 0.5);
}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor *= clamp(rArm.g, 0.55, 1.0);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  // Triplanar normals (whiteout blend), from the scan's OpenGL-style normal map, into view space.
  vec3 n = normalize(vWN);
  vec3 tx = texture2D(rockNor, rp.zy).xyz * 2.0 - 1.0;
  vec3 ty = texture2D(rockNor, rp.xz).xyz * 2.0 - 1.0;
  vec3 tz = texture2D(rockNor, rp.xy).xyz * 2.0 - 1.0;
  tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);
  ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
  tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
  vec3 wn = normalize(tx.zyx * rw.x + ty.xzy * rw.y + tz.xyz * rw.z);
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz) * (gl_FrontFacing ? 1.0 : -1.0);
}`,
      );
  };
  return mat;
}

export function buildArch(scene: THREE.Scene, { lite, rock }: { lite: boolean; rock: RockMaps }) {
  const group = new THREE.Group();
  const side = new THREE.Vector2(-THROUGH.y, THROUGH.x); // across the way through
  const base = duneHeight(ARCH_AT.x, ARCH_AT.y);
  // The arch's centre line, in its own plane: across (u) and up (y). Feet sink into the sand.
  const SPAN = 4.3;
  const RISE = 7.4;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (i / 24);
    const u = -Math.cos(a) * SPAN;
    const y = Math.sin(a) * RISE - 1.2;
    pts.push(new THREE.Vector3(u, y, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  // Rings along the curve: thick in the arch's plane at the feet, thinner at the top, and deep through
  // the way (a slab of rock more than a rope), roughened.
  const along = lite ? 60 : 110;
  const around = lite ? 14 : 22;
  const pos: number[] = [];
  const idx: number[] = [];
  const C = new THREE.Vector3();
  const T = new THREE.Vector3();
  const B = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= along; i++) {
    const s = i / along;
    curve.getPointAt(s, C);
    curve.getTangentAt(s, T);
    const N = new THREE.Vector3().crossVectors(B, T).normalize();
    const lift = Math.sin(Math.PI * s);
    const rN = 1.6 - 0.75 * lift;
    const rB = 2.4 - 0.7 * lift;
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const v = C.clone()
        .addScaledVector(N, Math.cos(a) * rN)
        .addScaledVector(B, Math.sin(a) * rB);
      const n = bumps(v.x * 0.8, v.y * 0.8, v.z * 0.8);
      v.addScaledVector(N, Math.cos(a) * n * 0.28).addScaledVector(B, Math.sin(a) * n * 0.35);
      pos.push(v.x, v.y, v.z);
      if (i < along && k < around) {
        const r0 = i * (around + 1) + k;
        const r1 = r0 + around + 1;
        idx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
      }
    }
  }
  const tube = new THREE.BufferGeometry();
  tube.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  tube.setIndex(idx);
  tube.computeVertexNormals();
  const stone = stoneMaterial(rock);
  const arch = new THREE.Mesh(tube, stone);
  arch.castShadow = true;
  arch.receiveShadow = true;
  group.add(arch);

  // Fallen blocks at its feet.
  const blocks: [number, number, number][] = [
    [-5.6, 1.1, 0.9],
    [5.8, -0.6, 0.7],
    [3.9, 2.4, 0.45],
    [-3.2, -2.6, 0.55],
  ];
  for (const [u, w, s] of blocks) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const q = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(q, i);
      v.multiplyScalar(1 + bumps(v.x * 2 + u, v.y * 2, v.z * 2 + w) * 0.18);
      v.y *= 0.62;
      q.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, stone);
    m.scale.setScalar(s);
    const x = ARCH_AT.x + side.x * u + THROUGH.x * w;
    const z = ARCH_AT.y + side.y * u + THROUGH.y * w;
    m.position.set(x - ARCH_AT.x, duneHeight(x, z) - base - s * 0.25, z - ARCH_AT.y);
    m.rotation.y = u * 1.7;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  // Turn the arch's plane across the way through.
  arch.rotation.y = Math.atan2(-side.y, side.x);
  group.position.set(ARCH_AT.x, base, ARCH_AT.y);
  group.userData.keep = true;
  scene.add(group);
  return group;
}
