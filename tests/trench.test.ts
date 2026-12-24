import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import {
  CHAPTERS,
  depthAt,
  fallOf,
  LEDGES,
  FINALE_AT,
  LENGTHS,
  MARKS,
  progressAt,
  sectionVh,
  STOPS,
  sunHeightAt,
  TOTAL,
} from "@/trench/layout";
import * as THREE from "three";
import { openingHeight, PASS, placeCamera, POSES, stand } from "@/trench/dive";
import { TILE, waveHeight } from "@/trench/sea";
import { WORLDS } from "@/cosmos/worlds";

const PAGE = [
  "src/components/trench/TrenchStory.tsx",
  "src/components/trench/TrenchExperience.tsx",
];

describe("the Mariana Trench (V98)", () => {
  test("its text has no numbers of its own beyond the sourced ones", () => {
    for (const file of PAGE) {
      const src = fs.readFileSync(file, "utf8");
      const text = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(" ");
      const numbers = text.match(/\d+(?:[.,]\d+)?/g) ?? [];
      const allowed = new Set([
        "10", // 10 PM, the same night-shift line as the other worlds
        "10,935", // the Challenger Deep (NOAA)
        "30", // Sequoia: "30+ meter high" (Ocean Exploration Trust)
        ...Array.from({ length: 9 }, (_, i) => String(i + 1).padStart(2, "0")),
      ]);
      expect(numbers.filter((n) => !allowed.has(n))).toEqual([]);
    }
  });

  test("no salary or package figure anywhere in it", () => {
    for (const f of [...fs.readdirSync("src/trench").map((x) => `src/trench/${x}`), ...PAGE])
      expect(fs.readFileSync(f, "utf8")).not.toMatch(/salary|\bLPA\b|lakh|package of|\bCTC\b/i);
  });

  test("one way only: the lens and its gauge go down, never up, to the deepest place there is", () => {
    for (let i = 1; i < STOPS.length; i++) {
      expect(STOPS[i].y).toBeLessThan(STOPS[i - 1].y);
      expect(STOPS[i].depth).toBeGreaterThan(STOPS[i - 1].depth);
    }
    let last = -1;
    for (let y = 0; y > -430; y -= 0.5) {
      expect(depthAt(y)).toBeGreaterThanOrEqual(last);
      last = depthAt(y);
    }
    expect(depthAt(STOPS[STOPS.length - 1].y)).toBe(10935);
    for (let i = 1; i < POSES.length; i++) expect(POSES[i].y).toBeLessThan(POSES[i - 1].y);
    expect(openingHeight(0, 0)).toBeGreaterThan(0.5);
    expect(Math.abs(openingHeight(0.5, 0))).toBeLessThan(0.05);
    expect(openingHeight(1, 0)).toBeLessThan(-1);
  });

  test("nothing sinks through a sea floor: from a ledge the lens backs off first, then goes down", () => {
    for (const aspect of [1.7, 0.46]) {
      const camera = new THREE.PerspectiveCamera(50, aspect, 0.01, 100);
      for (const k of LEDGES) {
        const place = stand(k);
        const p = new THREE.Vector3();
        for (let f = 0; f <= 1; f += 0.01) {
          placeCamera(camera, k + 1 + 0.999 * f * fallOf(k + 1), 0);
          place.worldToLocal(p.copy(camera.position));
          // Below the height it stood at, it must be well out over the edge (the edges lie within 1 to 5 m).
          if (p.y < -0.25) expect(p.z).toBeGreaterThan(k === 8 ? 7 : 3);
        }
      }
    }
  });

  test("each animal is met at a depth where it has been found", () => {
    // [stop, shallowest, deepest] in metres. Sources: WoRMS and the papers named in each scene's notes.
    const lives: [number, number, number][] = [
      [1, 0, 200], // humpback whale
      [3, 0, 1500], // lanternfish
      [4, 0, 1000], // Nanomia
      [5, 600, 1000], // Cystisoma
      [6, 36, 5000], // Euplectella
      [7, 100, 4500], // black seadevil anglerfish
      [10, 0, 10641], // xenophyophores, Sirena Deep
    ];
    for (const [i, a, b] of lives) {
      expect(STOPS[i].depth).toBeGreaterThanOrEqual(a);
      expect(STOPS[i].depth).toBeLessThanOrEqual(b);
    }
    // Sequoia stands at 3,292 m (Hafa Adai); the snailfish lives from 6,198 to 8,076 m.
    expect(STOPS[8].depth).toBe(3292);
    expect(depthAt(PASS.y)).toBe(7966);
  });

  test("the marks on the gauge come in order and one at a time", () => {
    for (let i = 1; i < MARKS.length; i++) expect(MARKS[i].from).toBeGreaterThan(MARKS[i - 1].to);
  });

  test("the scroll covers the whole dive, and the sun only goes down", () => {
    expect(FINALE_AT).toBe(1 + CHAPTERS);
    expect(LENGTHS.length).toBe(TOTAL);
    expect(progressAt(0, 800)).toBe(0);
    expect(progressAt(((sectionVh() - 100) / 100) * 800, 800)).toBeCloseTo(TOTAL, 6);
    for (let g = 0; g < 3; g += 0.25) expect(sunHeightAt(g + 0.25)).toBeLessThan(sunHeightAt(g));
    for (let k = 1; k <= TOTAL; k++) expect(fallOf(k)).toBeLessThan(0.7);
  });

  test("the caustics' waves repeat without a seam", () => {
    const swell = (x: number, z: number, t: number) =>
      0.05 * Math.sin(0.21 * x + 0.33 * z + 1.95 * t + 0.4) +
      0.035 * Math.sin(-0.11 * x + 0.47 * z + 2.18 * t + 2.1);
    for (const [x, z] of [
      [0, 0],
      [1.3, 4.1],
      [7.7, 2.2],
    ])
      expect(waveHeight(x + TILE, z, 3) - swell(x + TILE, z, 3)).toBeCloseTo(
        waveHeight(x, z, 3) - swell(x, z, 3),
        8,
      );
  });

  test("the globe opens it, and old links to the reef arrive here", () => {
    expect(WORLDS.find((w) => w.id === "mariana")?.href).toBe("/mariana");
    expect(fs.readFileSync("src/routes/reef.tsx", "utf8")).toContain('to: "/mariana"');
  });

  test("every model, picture and sound it ships is used, and credited on the credits page", () => {
    const page = fs.readFileSync("src/lib/credits.ts", "utf8");
    const code = fs
      .readdirSync("src/trench")
      .map((f) => fs.readFileSync(`src/trench/${f}`, "utf8"))
      .join("\n");
    const from: Record<string, string> = {
      "boat.glb": "f791868a8b5f4996a49a3c8cd99336f6",
      "humpback.glb": "bd64878acb0844b2be796ee91855c69e",
      "manta.glb": "494e827d52dc486db358cae3523b3a2a",
      "jelly.glb": "3d911c511f2744ec9bfb99d46d2d6e14",
      "vent.glb": "a4d2eac3474e42d095a54478f0f7b038",
      "rov.glb": "def365ad47894a06b5f0fb2876795bf9",
      "nano.glb": "bf0b8d2378914a66a2e1f94f63d63543",
      "cysti.glb": "b893a839c6064e3aa4a7c05b8a4b7c37",
      "colony.glb": "4cd0e97040c9404e90d9645fc0f69aab",
      "sperm.glb": "3076676b30294c119ec2065c3bf3dc47",
      "goblin.glb": "a255e831214845e98070d687456eb09b",
      "gulper.glb": "a255e831214845e98070d687456eb09b",
      "viper.glb": "a255e831214845e98070d687456eb09b",
      "amphi2.glb": "ff7833a6993945baac30ca456c552b08",
      "mite.glb": "ff7833a6993945baac30ca456c552b08",
      "angler.glb": "5e2f4b2d2e1a4613a008b6caaf40d50c",
      "dumbo.glb": "b798bba56507441fb9abf959128f5f26",
      "sand_diff.webp": "polyhaven.com/a/shell_floor_01",
      "sand_nor.webp": "polyhaven.com/a/shell_floor_01",
      "reverie.mp3": "scottbuckley.com.au/library/reverie",
      "under.mp3": "felix.blume/sounds/705058",
      "shore.mp3": "richwise/sounds/482291",
      "whales.mp3": "KEVOY/sounds/82325",
    };
    for (const f of [
      ...fs.readdirSync("public/3d/trench"),
      ...fs.readdirSync("public/audio/trench"),
    ]) {
      expect(Object.keys(from)).toContain(f);
      expect(page.toLowerCase()).toMatch(new RegExp(from[f].toLowerCase()));
      expect(code).toContain(f.replace(/\.(glb|webp|mp3)$/, ""));
    }
  });
});
