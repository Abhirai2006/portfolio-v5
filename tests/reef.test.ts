import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { CHAPTERS, FINALE_AT, nightAt, progressAt, sunHeightAt, TOTAL } from "@/reef/layout";
import { fineBed, PADS, seabed, steepAt } from "@/reef/ground";
import { AT, openingHeight, POSES } from "@/reef/journey";
import { TILE, waveHeight } from "@/reef/sea";
import { crackleAt } from "@/reef/sound";
import { WORLDS } from "@/cosmos/worlds";

const PAGE = ["src/components/reef/ReefStory.tsx", "src/components/reef/ReefExperience.tsx"];

describe("the Great Barrier Reef (V83)", () => {
  test("its text has no numbers of its own beyond the sourced ones", () => {
    for (const file of PAGE) {
      const src = fs.readFileSync(file, "utf8");
      const text = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(" ");
      const numbers = text.match(/\d+(?:[.,]\d+)?/g) ?? [];
      // "10" (10 PM, the same night-shift line as the other worlds) and the labels "01".."09".
      const allowed = new Set([
        "10",
        ...Array.from({ length: 9 }, (_, i) => String(i + 1).padStart(2, "0")),
      ]);
      expect(numbers.filter((n) => !allowed.has(n))).toEqual([]);
    }
  });

  test("no salary or package figure anywhere in it", () => {
    for (const f of [...fs.readdirSync("src/reef").map((x) => `src/reef/${x}`), ...PAGE])
      expect(fs.readFileSync(f, "utf8")).not.toMatch(/salary|\bLPA\b|lakh|package of|\bCTC\b/i);
  });

  test("one dive, in order: the sun only goes down, and it is night for the spawning", () => {
    expect(FINALE_AT).toBe(1 + CHAPTERS);
    expect(progressAt(0, 800)).toBe(0);
    for (let g = 0; g < TOTAL; g += 0.25)
      expect(sunHeightAt(g + 0.25)).toBeLessThan(sunHeightAt(g));
    expect(nightAt(8.9)).toBe(0);
    expect(nightAt(FINALE_AT + 0.3)).toBe(1);
  });

  test("the lens starts in the air, sinks through the surface, and is never inside the ground", () => {
    expect(openingHeight(0, 0)).toBeGreaterThan(0.5);
    // Half in, half out while the title gathers.
    expect(Math.abs(openingHeight(0.5, 0))).toBeLessThan(0.05);
    expect(openingHeight(1, 0)).toBeLessThan(-1);
    for (const p of POSES.slice(1))
      for (const eye of [p.eye, p.narrow?.eye ?? p.eye])
        expect(eye[1] - seabed(eye[0], eye[2])).toBeGreaterThan(0.06);
  });

  test("every close-up stands on level ground, and the fine ground agrees with the coarse", () => {
    for (const c of Object.values(PADS)) expect(steepAt(c.x, c.z, 0.12)).toBeLessThan(0.35);
    for (const k of ["ledge", "brain", "anemone", "crab"] as const)
      expect(Math.abs(fineBed(AT[k].x, AT[k].z) - seabed(AT[k].x, AT[k].z))).toBeLessThan(0.06);
  });

  test("the caustics' waves repeat without a seam", () => {
    // (The swell is not part of the repeating pattern, so compare differences over one tile.)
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

  test("the reef crackles by the rock and falls quiet in open water", () => {
    expect(crackleAt(2.7)).toBeGreaterThan(crackleAt(3.7));
    expect(crackleAt(6.7)).toBeGreaterThan(crackleAt(7.7));
  });

  test("the globe opens it", () => {
    expect(WORLDS.find((w) => w.id === "reef")?.href).toBe("/reef");
  });

  test("every model, picture and sound it ships is credited on the credits page", () => {
    const page = fs.readFileSync("src/lib/credits.ts", "utf8");
    const uid: Record<string, string> = {
      "boat.glb": "f791868a8b5f4996a49a3c8cd99336f6",
      "wreck.glb": "1916420a764c4e73b754755d7f2780ce",
      "manta.glb": "494e827d52dc486db358cae3523b3a2a",
      "blacktip.glb": "a52bb96c5a0c4157b49982471f8902b0",
      "humpback.glb": "bd64878acb0844b2be796ee91855c69e",
      "angler.glb": "5e2f4b2d2e1a4613a008b6caaf40d50c",
      "dumbo.glb": "b798bba56507441fb9abf959128f5f26",
      "nautilus.glb": "e5b5085369674ed28354d2a08f027d91",
      "isopod.glb": "3979c291d1f9454c90851efe291eab60",
      "bottles.glb": "0262aab0829a47d48cae63c21dd6f9bc",
      "net.glb": "cbb4bfc4e5654500a70dfe72ffc0ce0a",
      "flatback.glb": "442372b7f02b4730882d41d959726156",
      "lobster.glb": "d7cc2b585ad943ef81274e014e6f745b",
      "trevally.glb": "cad0abfc668e4e3486e930491ac0d840",
      "fusilier.glb": "92f1087e0876429ab90283351ffe7c7b",
      "goniastrea.glb": "526ede8a83f943ee868d6991a6d5a533",
      "seriatopora.glb": "b6be88ce19e14e5bb038918d111430d5",
      "pocillopora.glb": "925b1db06f1d407f8bbca23d91031049",
      "valenciennesi.glb": "ad2212f48b0047809101354d096a8302",
      "formosa.glb": "a45268ba13fd4397b40a1c36f1554c7c",
      "porites.glb": "4937f33d2ee04d8a97f6fa081bc02ccb",
      "table8.glb": "1364b7bac06544f6972d7b81b5b87542",
      "table12.glb": "9e54ccc0d5ff48e0aa7849fc44d02e11",
      "fingers.glb": "5cae09cc135d4e7dade519c4f9e6c2b9",
      "boulders.glb": "7492db951f764a05bc8c4a9821eed568",
      "gardineroseris.glb": "2fa2dcffadf94afd8b7e6f141ddecda0",
      "porites-live.glb": "408891242fd647309393f80949210278",
      "clownfish.glb": "47ba2679d91a4f14b3fc0bf8e3805af5",
      "jelly.glb": "3d911c511f2744ec9bfb99d46d2d6e14",
      "mantis.glb": "2188d3e3dc3e446590d17eb7bbe67391",
      "decorator.glb": "1fbc15a27b1f4f17880a0286dbd76493",
      // Light versions of the eleven corals above, in one file.
      "corals_far.glb": "1364b7bac06544f6972d7b81b5b87542",
      "rock_diff.webp": "polyhaven.com/a/coral_mud_01",
      "rock_nor.webp": "polyhaven.com/a/coral_mud_01",
      "sand_diff.webp": "polyhaven.com/a/shell_floor_01",
      "sand_nor.webp": "polyhaven.com/a/shell_floor_01",
      "reverie.mp3": "scottbuckley.com.au/library/reverie",
      "crackle.mp3": "KaleidacousticsAudio/sounds/630436",
      "under.mp3": "felix.blume/sounds/705058",
      "shore.mp3": "richwise/sounds/482291",
    };
    for (const f of [...fs.readdirSync("public/3d/reef"), ...fs.readdirSync("public/audio/reef")]) {
      expect(Object.keys(uid)).toContain(f);
      expect(page).toContain(uid[f]);
    }
    for (const needle of ["bruno.auzet/sounds/529794", "SpinOpel/sounds/884068"])
      expect(page).toContain(needle);
  });
});
