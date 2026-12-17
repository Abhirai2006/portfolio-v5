/**
 * Chapter 08 of the Sahara (V60), "Built from what's around": a mud-brick granary by the oasis, the
 * kind the old fortified villages (ksour) of the northern Sahara kept their grain in. Earth from the
 * ground it stands on, palm trunks for its beams. Drawn in code: softly bulging walls that lean in a
 * little, the beam ends sticking out of them, a low door, small vents and a crenellated top.
 */
import * as THREE from "three";
import { duneHeight } from "./dunes";

export const GRANARY_AT = new THREE.Vector2(-141, 25);
/** It faces the walk (east), so the low sun sets behind it. */
const FACING = Math.PI / 2;

function mudMaterial(baseY: number) {
  const mat = new THREE.MeshStandardMaterial({ color: "#b07a4c", roughness: 0.97 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vWP; varying vec3 vWN;
float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  // Brick courses (about 10 cm) showing faintly through worn plaster.
  vec2 uv = vec2(dot(vWP.xz, normalize(vec2(-vWN.z, vWN.x) + 1e-4)), vWP.y);
  float row = floor(uv.y / 0.11);
  float off = mod(row, 2.0) * 0.17;
  vec2 cell = vec2(fract((uv.x + off) / 0.34), fract(uv.y / 0.11));
  float mortar = smoothstep(0.0, 0.06, cell.x) * smoothstep(1.0, 0.94, cell.x) * smoothstep(0.0, 0.12, cell.y) * smoothstep(1.0, 0.88, cell.y);
  float worn = smoothstep(0.35, 0.75, hh(floor(vWP.xz * 1.3) + floor(vWP.y * 1.1)));
  float brickTone = hh(vec2(floor((uv.x + off) / 0.34), row));
  vec3 brick = vec3(0.92 + 0.12 * brickTone, 0.88 + 0.08 * brickTone, 0.84);
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.8, 0.74, 0.7), brick, mortar), worn * 0.8);
  // Rain streaks and the darker damp foot of the wall.
  diffuseColor.rgb *= 1.0 - 0.12 * smoothstep(0.7, 1.0, sin(vWP.x * 4.0 + vWP.z * 3.0) * 0.5 + 0.5) * step(0.5, abs(vWN.x) + abs(vWN.z));
  diffuseColor.rgb *= mix(0.8, 1.0, smoothstep(0.0, 0.6, vWP.y - ${baseY.toFixed(3)}));
}`,
      );
  };
  return mat;
}

/** A box with many segments, its walls bulging softly and leaning in towards the top. */
function wallBox(w: number, h: number, d: number, seed: number) {
  const g = new THREE.BoxGeometry(w, h, d, 16, 18, 14);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i);
    const y = p.getY(i);
    let z = p.getZ(i);
    const t = (y + h / 2) / h; // 0 bottom .. 1 top
    const lean = 1 - 0.07 * t;
    const bulge = 1 + 0.025 * Math.sin(t * Math.PI) + 0.012 * Math.sin(x * 3 + z * 2.4 + seed);
    x *= lean * bulge;
    z *= lean * bulge;
    p.setXYZ(i, x, y + 0.03 * Math.sin(x * 2.7 + z * 1.9 + seed), z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildGranary(scene: THREE.Scene) {
  const base = duneHeight(GRANARY_AT.x, GRANARY_AT.y);
  const mat = mudMaterial(base);
  const group = new THREE.Group();

  // The main block and a lower wing.
  const main = new THREE.Mesh(wallBox(6.4, 7.2, 5.2, 1), mat);
  main.position.y = 3.6 - 0.3;
  const wing = new THREE.Mesh(wallBox(4.2, 4.4, 4.6, 2), mat);
  wing.position.set(-4.7, 2.2 - 0.3, 0.6);
  group.add(main, wing);

  // Crenellations along the top edges.
  const merlon = new THREE.BoxGeometry(0.42, 0.5, 0.42);
  const tops: [THREE.Mesh, number, number, number][] = [
    [main, 6.4 * 0.93, 5.2 * 0.93, 7.2 - 0.3],
    [wing, 4.2 * 0.93, 4.6 * 0.93, 4.4 - 0.3],
  ];
  for (const [blk, w, d, y] of tops) {
    const n = Math.round(w / 0.85);
    const m = Math.round(d / 0.85);
    for (let i = 0; i <= n; i++) {
      for (const sz of [-1, 1]) {
        const b = new THREE.Mesh(merlon, mat);
        b.position.set(
          blk.position.x - w / 2 + (i * w) / n,
          y + 0.25,
          blk.position.z + (sz * d) / 2,
        );
        group.add(b);
      }
    }
    for (let j = 1; j < m; j++) {
      for (const sx of [-1, 1]) {
        const b = new THREE.Mesh(merlon, mat);
        b.position.set(
          blk.position.x + (sx * w) / 2,
          y + 0.25,
          blk.position.z - d / 2 + (j * d) / m,
        );
        group.add(b);
      }
    }
  }

  // Palm-trunk beam ends in rows, on the front (+x local after turning: faces the walk) and sides.
  const beamGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.7, 8);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshStandardMaterial({ color: "#4f3a27", roughness: 1 });
  for (const y of [2.4, 4.6, 6.4]) {
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(beamGeo, beamMat);
      const z = -2.1 + i * 0.84;
      const inset = 3.2 * (1 - 0.07 * ((y + 0.3) / 7.2));
      b.position.set(inset + 0.15, y, z);
      b.rotation.x = (i % 3) * 0.6;
      b.castShadow = true;
      group.add(b);
    }
  }

  // A low door and small vents, dark.
  const dark = new THREE.MeshStandardMaterial({ color: "#1c120b", roughness: 1 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.7, 1.0), dark);
  door.position.set(3.08, 0.85 - 0.3 + 0.3, 0.4);
  group.add(door);
  for (const [y, z] of [
    [3.4, -1.4],
    [3.4, 1.3],
    [5.4, -0.2],
  ] as const) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.22), dark);
    v.position.set(3.05 - 0.07 * (y / 7.2) * 3.2, y, z);
    group.add(v);
  }

  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  group.position.set(GRANARY_AT.x, base, GRANARY_AT.y);
  // Local +x is the front: turn it to face east.
  group.rotation.y = FACING - Math.PI / 2;
  group.userData.keep = true;
  scene.add(group);
  return group;
}
