/**
 * Chapter 07 of the Sahara (V60), "Nothing hidden": an oasis at the lowest point of a basin, where
 * the ground water comes up into a spring pool, clear enough to see its sandy floor, ringed by date
 * palms ("Date Palm" by evolveduk, CC BY). The water is drawn in code (lib/water.ts).
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { duneHeight, GLSL_HEIGHT, OASIS } from "./dunes";
import { makeWater } from "@/lib/water";
import { sways } from "./grass";

export const POOL_AT = new THREE.Vector2(OASIS.x, OASIS.z);
/** Rough radius of the water, for placing things round it. */
const POOL_R = 8;

export type Oasis = {
  update: (o: {
    time: number;
    sunDir: THREE.Vector3;
    sunCol: THREE.Color;
    light: THREE.Color;
    fog: THREE.FogExp2 | null;
  }) => void;
};

export function buildOasis(scene: THREE.Scene, palm: GLTF, { lite }: { lite: boolean }): Oasis {
  // The water: a level surface in the hollow (dunes.ts digs it); the shore is wherever the sand
  // meets it. Clear desert spring water, a little green with depth.
  const water = makeWater({
    geometry: new THREE.CircleGeometry(16, 96),
    level: OASIS.level,
    depthGLSL: `${GLSL_HEIGHT}\nfloat waterDepth(vec2 p){ return ${OASIS.level.toFixed(3)} - duneHeight(p); }`,
    size: lite ? [512, 256] : [1024, 512],
    ripple: 0.05,
    absorb: [0.55, 0.16, 0.2],
    shore: 0.12,
  });
  water.mesh.position.x = OASIS.x;
  water.mesh.position.z = OASIS.z;
  scene.add(water.mesh);
  const floor = new THREE.Color();
  const deep = new THREE.Color();

  // Date palms round the pool: 9 to 14 m, leaning a little, each turned differently.
  const proto = palm.scene;
  const box = new THREE.Box3().setFromObject(proto);
  const k0 = 1 / box.getSize(new THREE.Vector3()).y;
  proto.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.alphaTest = 0.5;
      mat.transparent = false;
      mat.side = THREE.DoubleSide;
      // The crowns stir in the evening wind; the trunks hardly give.
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!;
      const tall = b.max.y - b.min.y;
      sways(
        mat,
        `(position.y - ${b.min.y.toFixed(4)}) / ${tall.toFixed(4)}`,
        `${(tall * 0.012).toFixed(5)}`,
        "sahara-palm",
      );
    }
  });
  // Angle round the pool (0 = east, towards the walk), distance, height. None on the east side, so the
  // way in stays open.
  const spots: [number, number, number][] = [
    [1.0, 10.5, 13],
    [1.6, 9.2, 11],
    [2.2, 12.5, 14],
    [2.8, 9.8, 10],
    [3.3, 13.5, 12.5],
    [3.9, 10.2, 9],
    [4.4, 11.8, 13.5],
    [4.9, 9.6, 11.5],
    [5.3, 14.0, 10.5],
    [1.3, 15.0, 12],
  ];
  /** Out along angle a from the pool until the sand is dry (well above the water). */
  const dry = (a: number, r: number) => {
    while (
      duneHeight(POOL_AT.x + Math.cos(a) * r, POOL_AT.y + Math.sin(a) * r) <
      OASIS.level + 0.25
    )
      r += 0.5;
    return r;
  };
  for (const [a, r0, hgt] of lite ? spots.filter((_, i) => i % 2 === 0) : spots) {
    const r = dry(a, r0);
    const x = POOL_AT.x + Math.cos(a) * r;
    const z = POOL_AT.y + Math.sin(a) * r;
    const p = proto.clone(true);
    p.scale.setScalar(k0 * hgt);
    p.position.set(x, duneHeight(x, z) - 0.1, z);
    p.rotation.set(Math.sin(a * 3) * 0.06, a * 2.3, Math.cos(a * 2) * 0.06);
    scene.add(p);
  }

  return {
    update({ time, sunDir, sunCol, light, fog }) {
      // The floor: wet sand, lit like everything else; the deep water's own colour, dark green-blue.
      floor.set("#7d5b3c").multiply(light).multiplyScalar(0.3);
      deep.set("#0b2a26").multiply(light).multiplyScalar(0.35);
      water.update({ time, sunDir, sunCol, floor, deep, fog });
    },
  };
}
