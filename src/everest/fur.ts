/**
 * Coats of hair (V88). A scanned or modelled animal has a smooth skin with hair painted on it; here the
 * hair stands off that skin. The same mesh is drawn again a few times, each time a little further out,
 * and in every layer only the strands long enough to reach it are kept. Long hair hangs.
 */
import * as THREE from "three";

export type Coat = {
  /** Longest hair, metres in the mesh's own units. */
  length: number;
  layers: number;
  /** GLSL (vec3 p = position in the mesh): where on the body it is long, 0..1. */
  where: string;
  /** GLSL (vec3 p): a flat place on the coat for each point; one strand grows in each whole square. */
  comb: string;
  /** How far it hangs down, as a share of its length. */
  hang: number;
  /** Which way is down in the mesh's own space. */
  down?: string;
  key: string;
};

export function growCoat(skin: THREE.Mesh, o: Coat) {
  const src = skin.geometry;
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = src.index;
  for (const [n, a] of Object.entries(src.attributes)) geo.setAttribute(n, a);
  geo.instanceCount = o.layers;
  geo.setAttribute(
    "aShell",
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: o.layers }, (_, i) => (i + 1) / o.layers),
      1,
    ),
  );
  const base = skin.material as THREE.MeshStandardMaterial;
  const mat = base.clone();
  const before = base.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aShell; varying float vShell, vLong; varying vec2 vComb;",
      )
      .replace(
        "#include <morphtarget_vertex>",
        `{ vec3 p = position; vLong = clamp(${o.where}, 0.0, 1.0); vShell = aShell; vComb = ${o.comb};
  float l = vLong * ${o.length.toFixed(5)}; transformed += normal * l * aShell * ${(1 - o.hang * 0.6).toFixed(3)} + ${o.down ?? "vec3(0.0, -1.0, 0.0)"} * l * ${o.hang.toFixed(3)} * aShell * aShell; }
#include <morphtarget_vertex>`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vShell, vLong; varying vec2 vComb;\nfloat hairOf(vec2 i){ vec3 q = fract(vec3(i.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }",
      )
      .replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
{ vec2 i = floor(vComb); vec2 f = fract(vComb) - 0.5; float h = hairOf(i); float left = 0.3 + 0.7 * h - vShell; f.x += 0.3 * (hairOf(i + 7.0) - 0.5);
  if (vLong < 0.06 || left < 0.0 || abs(f.x) > 0.12 + 0.3 * left) discard;
  diffuseColor.rgb *= (0.62 + 0.62 * vShell) * (0.78 + 0.44 * hairOf(i + 3.0)); }`,
      );
  };
  const key = base.customProgramCacheKey();
  mat.customProgramCacheKey = () => `coat|${o.key}|${key}`;
  let coat: THREE.Mesh;
  if ((skin as THREE.SkinnedMesh).isSkinnedMesh) {
    const s = new THREE.SkinnedMesh(geo, mat);
    s.bind((skin as THREE.SkinnedMesh).skeleton, (skin as THREE.SkinnedMesh).bindMatrix);
    s.bindMode = (skin as THREE.SkinnedMesh).bindMode;
    coat = s;
  } else coat = new THREE.Mesh(geo, mat);
  coat.receiveShadow = true;
  coat.frustumCulled = false;
  coat.position.copy(skin.position);
  coat.quaternion.copy(skin.quaternion);
  coat.scale.copy(skin.scale);
  (skin.parent ?? skin).add(coat);
  return coat;
}
