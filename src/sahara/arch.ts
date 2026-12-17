/**
 * Chapter 06 of the Sahara (V60), "A house you walk into": a sandstone arch standing out of the sand,
 * like those the wind has carved in the Sahara's plateaus (Tassili n'Ajjer, Ennedi). The camera walks
 * through it on the way to the oasis. Drawn in code: a thick tube along an arched curve, roughened,
 * with sandstone layers in the shader, and a few fallen blocks at its feet.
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

const STONE_GLSL = /* glsl */ `
varying vec3 vWP;
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
`;

function stoneMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: "#b8683a",
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${STONE_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  // Bedding layers, a few centimetres to half a metre thick, paler and redder by turns.
  float y = vWP.y + 0.4 * sin(vWP.x * 0.3 + vWP.z * 0.2);
  float band = sin(y * 7.0) * 0.5 + sin(y * 2.3 + 1.1) * 0.5;
  vec3 tint = mix(vec3(0.82, 0.66, 0.58), vec3(1.08, 1.0, 0.92), band * 0.5 + 0.5);
  float speck = h3(floor(vWP * 40.0));
  diffuseColor.rgb *= tint * (0.92 + 0.12 * speck);
  // Desert varnish: darker where rain once ran down.
  diffuseColor.rgb *= 1.0 - 0.18 * smoothstep(0.6, 1.0, sin(vWP.x * 2.0 + vWP.z * 1.3) * 0.5 + 0.5);
}`,
      );
  };
  return mat;
}

export function buildArch(scene: THREE.Scene, { lite }: { lite: boolean }) {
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
  const stone = stoneMaterial();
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
