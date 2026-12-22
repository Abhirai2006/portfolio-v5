/** What stands round each chapter's subject (V83), set down by hand on the level places of ground.ts. */
import * as THREE from "three";
import type { CoralName, Garden } from "./garden";
import { AT } from "./journey";
import { growWeed, scatterRubble, setDown } from "./dwellers";
import { HOLE } from "./ground";

export function dressSets(scene: THREE.Scene, garden: Garden, lite: boolean) {
  const near = (p: THREE.Vector3, x: number, z: number) => ({ x: p.x + x, z: p.z + z });
  const { ledge, brain, burrow, anemone, crab, sand } = AT;

  // 02: a table coral over a hole between rocks.
  setDown(garden, "table8", {
    ...near(ledge, -0.32, -0.3),
    size: 0.82,
    turn: 0.7,
    tint: 0x8c7442,
    sink: 0.05,
  });
  setDown(garden, "gardineroseris", {
    ...near(ledge, -0.78, 0.2),
    size: 0.7,
    turn: 1.9,
    sink: 0.12,
  });
  setDown(garden, "porites-live", {
    ...near(ledge, -0.05, -0.95),
    size: 0.75,
    turn: 2.6,
    sink: 0.06,
  });
  setDown(garden, "fingers", {
    ...near(ledge, -0.42, 0.52),
    size: 0.8,
    turn: 0.4,
    sink: 0.03,
  });
  setDown(garden, "pocillopora", {
    ...near(ledge, 0.3, -0.42),
    size: 0.9,
    turn: 2,
    tint: 0x9a6a62,
    sink: 0.03,
  });

  // 04: other corals of the ledge, out of focus behind the one we look at.
  setDown(garden, "formosa", {
    ...near(brain, -0.62, -0.42),
    size: 1.1,
    turn: 0.3,
    tint: 0x8a7046,
    sink: 0.03,
  });
  setDown(garden, "seriatopora", {
    ...near(brain, 0.42, -0.55),
    size: 1.1,
    turn: 1.3,
    tint: 0xb47a86,
    sink: 0.05,
  });

  // 05: a lump of old rock over the burrow, and rubble on the sand.
  setDown(garden, "gardineroseris", {
    x: HOLE.x - 0.13,
    z: HOLE.z - 0.17,
    size: 0.27,
    turn: 2.4,
    tint: 0x9a8f7c,
    sink: 0.52,
  });
  setDown(garden, "boulders", {
    x: HOLE.x + 0.17,
    z: HOLE.z - 0.12,
    size: 0.24,
    turn: 0.4,
    tint: 0xa89a86,
    sink: 0.1,
  });
  setDown(garden, "pocillopora", {
    x: HOLE.x - 0.36,
    z: HOLE.z - 0.02,
    size: 0.55,
    turn: 1,
    tint: 0xa0707a,
    sink: 0.05,
  });

  // 06
  setDown(garden, "table12", {
    ...near(anemone, -0.85, -0.7),
    size: 0.75,
    turn: 2.6,
    tint: 0x7a7a50,
    sink: 0.12,
  });
  setDown(garden, "formosa", {
    ...near(anemone, -0.25, -0.95),
    size: 1.2,
    turn: 1.6,
    tint: 0x6c7484,
    sink: 0.03,
  });
  setDown(garden, "fingers", {
    ...near(anemone, 0.5, -0.38),
    size: 0.75,
    turn: 2.2,
    sink: 0.03,
  });
  setDown(garden, "valenciennesi", {
    ...near(anemone, -0.5, 0.28),
    size: 0.75,
    turn: 0.9,
    tint: 0x86744a,
    sink: 0.05,
  });
  setDown(garden, "seriatopora", {
    ...near(anemone, 0.12, -0.62),
    size: 1,
    turn: 0.3,
    tint: 0xc08a90,
    sink: 0.05,
  });

  // 08
  setDown(garden, "fingers", {
    ...near(crab, -0.24, -0.13),
    size: 0.42,
    turn: 1.7,
    sink: 0.04,
  });
  setDown(garden, "gardineroseris", {
    ...near(crab, 0.22, -0.32),
    size: 0.34,
    turn: 0.2,
    sink: 0.22,
  });
  setDown(garden, "seriatopora", {
    ...near(crab, -0.42, -0.42),
    size: 0.7,
    turn: 2,
    tint: 0xa9824f,
    sink: 0.05,
  });

  // 09 and the night: branching and table corals (the ones that spawn in bundles) round the open sand.
  const thicket: [CoralName, number, number, number, number, number][] = [
    ["formosa", -2.1, -2.0, 1.9, 0.4, 0x8a7046],
    ["valenciennesi", -1.35, -2.9, 1.7, 1.2, 0x7d6a3c],
    ["table8", -3.4, -3.6, 1.2, 2.0, 0x86744a],
    ["formosa", 2.5, -2.4, 2.0, 2.2, 0x7d7080],
    ["valenciennesi", 3.3, -3.5, 1.9, 0.1, 0x9a7a4a],
    ["formosa", 1.0, -4.2, 1.8, 3.0, 0x8f7a4e],
    ["table8", 3.9, -5.0, 1.35, 0.8, 0x6f7a52],
    ["pocillopora", 0.0, -3.1, 1.6, 0.8, 0x9a6a62],
    ["formosa", -0.6, -5.6, 2.1, 5.0, 0x6f5a3a],
  ];
  const sources = thicket.map(([n, x, z, size, turn, tint]) => {
    const g = setDown(garden, n, { ...near(sand, x, z), size, turn, tint, sink: 0.04 });
    return g.clone().add(new THREE.Vector3(0, 0.16 * size, 0));
  });

  garden.finish();

  const hole = { x: HOLE.x, z: HOLE.z, r: 0.05 };
  // Clear sand between the burrow and the lens.
  const front = [0.07, 0.15, 0.24, 0.33].map((d) => ({
    x: HOLE.x + 0.1 * (d / 0.33),
    z: HOLE.z + d,
    r: 0.05 + d * 0.16,
  }));
  scatterRubble(
    scene,
    garden,
    [
      { x: burrow.x, z: burrow.z, r: 0.75, n: 420, size: [0.006, 0.034], clear: [hole, ...front] },
      { x: burrow.x, z: burrow.z, r: 0.16, n: 90, size: [0.004, 0.014], clear: [hole, ...front] },
      {
        x: ledge.x + 0.2,
        z: ledge.z + 0.3,
        r: 0.8,
        n: 220,
        size: [0.008, 0.045],
        clear: [0, 0.15, 0.3, 0.45, 0.6].map((d) => ({
          x: ledge.x + d * 0.83,
          z: ledge.z + d,
          r: 0.15,
        })),
      },
      {
        x: crab.x,
        z: crab.z,
        r: 0.6,
        n: 260,
        size: [0.005, 0.045],
        clear: [
          { x: crab.x, z: crab.z, r: 0.07 },
          { x: crab.x + 0.02, z: crab.z + 0.14, r: 0.07 },
          { x: crab.x + 0.04, z: crab.z + 0.25, r: 0.09 },
        ],
      },
      { x: sand.x, z: sand.z, r: 4.5, n: 420, size: [0.02, 0.09] },
      { x: 2.6, z: -8, r: 5, n: 300, size: [0.02, 0.1] },
    ],
    lite,
  );
  growWeed(
    scene,
    [
      { x: ledge.x, z: ledge.z, r: 1.0, n: 420 },
      { x: brain.x, z: brain.z, r: 1.0, n: 420, clear: [{ x: brain.x, z: brain.z, r: 0.2 }] },
      {
        x: anemone.x,
        z: anemone.z,
        r: 1.0,
        n: 420,
        clear: [{ x: anemone.x, z: anemone.z, r: 0.2 }],
      },
      { x: crab.x, z: crab.z, r: 0.8, n: 520, clear: [{ x: crab.x, z: crab.z, r: 0.05 }] },
    ],
    lite,
  );
  return { sources };
}
