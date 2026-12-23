import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import zlib from "node:zlib";
import { NEAR, sample, unpack } from "@/everest/heights";
import {
  CHAPTERS,
  cloudAt,
  FINALE_AT,
  placeAt,
  progressAt,
  sunAt,
  SWITCH,
  TOTAL,
} from "@/everest/layout";
import { hourAt, PLACES } from "@/everest/places";
import { WORLDS } from "@/cosmos/worlds";

const PAGE = [
  "src/components/everest/EverestStory.tsx",
  "src/components/everest/EverestExperience.tsx",
];
const land = unpack(
  new Uint8Array(zlib.inflateSync(fs.readFileSync("public/3d/everest/near.bin"))),
  NEAR,
);
const height = (name: string) => {
  const p = PLACES.find((q) => q.name === name)!;
  return sample(land, NEAR, p.e, p.n);
};

describe("Mount Everest (V85)", () => {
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
    for (const f of [...fs.readdirSync("src/everest").map((x) => `src/everest/${x}`), ...PAGE])
      expect(fs.readFileSync(f, "utf8")).not.toMatch(/salary|\bLPA\b|lakh|package of|\bCTC\b/i);
  });

  test("the altimeter tells the truth: the survey's heights are the known ones", () => {
    // 8,849 m: the height Nepal and China announced together in December 2020.
    expect(Math.round(height("The summit"))).toBe(8849);
    // Base Camp is given as 5,364 m, the South Col as about 7,900 m: within 100 m of where we stand.
    expect(Math.abs(height("Base Camp") - 5364)).toBeLessThan(100);
    expect(Math.abs(height("The South Col") - 7900)).toBeLessThan(100);
  });

  test("the climb ends on top, higher than every place before it", () => {
    expect(FINALE_AT).toBe(1 + CHAPTERS);
    expect(PLACES.length).toBe(TOTAL);
    expect(progressAt(0, 800)).toBe(0);
    const h = PLACES.map((p) => sample(land, NEAR, p.e, p.n));
    expect(Math.max(...h)).toBe(h[10]);
    // The ice, the ridge and the col each stand above the last place; the valleys before go up and down.
    for (const k of [7, 8]) expect(h[k]).toBeGreaterThan(h[k - 1]);
    // No two places look the same way at the same mountains: each stands somewhere of its own.
    for (let a = 1; a < PLACES.length; a++)
      for (let b = 0; b < a; b++)
        expect(Math.hypot(PLACES[a].e - PLACES[b].e, PLACES[a].n - PLACES[b].n)).toBeGreaterThan(
          300,
        );
  });

  test("one place gives way to the next only in the thick of the cloud", () => {
    let last = placeAt(0);
    for (let g = 0; g < TOTAL; g += 0.002) {
      const k = placeAt(g);
      if (k !== last) {
        expect(k).toBe(last + 1);
        expect(cloudAt(g)).toBeGreaterThan(0.99);
      }
      last = k;
    }
    expect(last).toBe(10);
    // And the caption is always read in clear air.
    for (let k = 1; k <= 10; k++) expect(cloudAt(k + 0.5)).toBe(0);
  });

  test("the sun rises on the summit, and nowhere before its hour", () => {
    const up = (g: number) => Math.asin(sunAt(hourAt(10, g))[1]) * (180 / Math.PI);
    expect(up(FINALE_AT + SWITCH)).toBeLessThan(3);
    expect(up(TOTAL)).toBeGreaterThan(up(FINALE_AT + SWITCH));
    // Before dawn at the South Col it is still below the horizon.
    expect(sunAt(hourAt(9, 9.5))[1]).toBeLessThan(0);
    // It comes up in the east-north-east in the middle of May.
    const [e, , s] = sunAt(hourAt(10, 10.5));
    expect(e).toBeGreaterThan(0);
    expect(s).toBeLessThan(0);
  });

  test("the globe opens it", () => {
    expect(WORLDS.find((w) => w.id === "everest")?.href).toBe("/everest");
    expect(WORLDS.every((w) => w.href)).toBe(true);
  });

  test("every model, picture and sound it ships is credited on the credits page", () => {
    const page = fs.readFileSync("src/lib/credits.ts", "utf8");
    const dem = "copernicus-dem-30m";
    const sentinel = "Contains modified Copernicus Sentinel data 2020";
    const from: Record<string, string> = {
      "near.bin": dem,
      "wide.bin": dem,
      "relief_2k.webp": dem,
      "relief_4k.webp": dem,
      "ground_2k.webp": sentinel,
      "ground_4k.webp": sentinel,
      "rock_tint.webp": sentinel,
      "tahr.glb": "a99b96b33ce144ce83d5bafbbe6f1819",
      "stupa.glb": "558fac1fa00c43a49f131327ea7f0245",
      "spider.glb": "9d4bb174b87c4abe8fd2c1f3a54ab8cf",
      "yak.glb": "f04e827e94d048d2a72116faf0f67988",
      "goose.glb": "f229b7a1e58544158488a00c1bbca8fc",
      "leopard.glb": "9dd099d283e54f99b7cbd40b531b1a29",
      "bells.mp3": "Astounded/sounds/517468",
      "raven.glb": "ec9c0ac738fd4495af334ea2092e8d89",
      "ice_a.glb": "293eff95dafc409f8d203374e0ff45be",
      "ice_b.glb": "293eff95dafc409f8d203374e0ff45be",
      "rock_diff.webp": "polyhaven.com/a/rock_face_03",
      "rock_nor.webp": "polyhaven.com/a/rock_face_03",
      "gravel_diff.webp": "polyhaven.com/a/gray_rocks",
      "gravel_nor.webp": "polyhaven.com/a/gray_rocks",
      "snow_nor.webp": "polyhaven.com/a/snow_02",
      "fir.webp": "polyhaven.com/a/fir_sapling_medium",
      "hymn.mp3": "scottbuckley.com.au/library/hymn-to-the-dawn",
      "wind.mp3": "kyles/sounds/454092",
      "flags.mp3": "felix.blume/sounds/187364",
    };
    for (const f of [
      ...fs.readdirSync("public/3d/everest"),
      ...fs.readdirSync("public/audio/everest"),
    ]) {
      expect(Object.keys(from)).toContain(f);
      expect(page).toContain(from[f]);
    }
    // The survey asks for its notice word for word.
    expect(page).toContain(
      "roduced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved",
    );
  });
});
