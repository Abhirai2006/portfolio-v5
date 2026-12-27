import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { EARLIER_SITE, STILL, stillSrc, type StillWorld } from "@/lib/still";
import { getProject } from "@/lib/projects";
import { WORLDS } from "@/cosmos/worlds";

const FILE: Record<StillWorld, string> = {
  amazon: "forest/Forest",
  sahara: "sahara/Sahara",
  mariana: "trench/Trench",
  everest: "everest/Everest",
};
const flat = (s: string) => s.replace(/&apos;/g, "'").replace(/\s+/g, " ");

describe("the light version (V102)", () => {
  test("every world has one, with nine chapters and all seven projects", () => {
    expect(Object.keys(STILL).sort()).toEqual(WORLDS.map((w) => String(w.id)).sort());
    for (const s of Object.values(STILL)) {
      expect(s.chapters.length).toBe(9);
      const slugs = s.chapters.flatMap((c) => c.slug ?? []);
      expect(new Set(slugs).size).toBe(7);
      for (const slug of slugs) expect(getProject(slug)).toBeDefined();
    }
  });

  test("its titles and captions are the 3D version's own", () => {
    for (const [w, s] of Object.entries(STILL)) {
      const page = flat(
        fs.readFileSync(`src/components/${FILE[w as StillWorld]}Experience.tsx`, "utf8"),
      );
      s.chapters.forEach((c, i) => {
        expect(page).toContain(`${String(i + 1).padStart(2, "0")} · ${c.where}`);
        expect(page).toContain(c.title);
        expect(page).toContain(c.tag);
      });
      expect(page).toContain(s.end);
    }
  });

  test("every picture is there, in both shapes, and light enough for a slow phone", () => {
    for (const w of Object.keys(STILL) as StillWorld[])
      for (const shape of ["wide", "tall"] as const) {
        let all = 0;
        for (let n = 0; n <= 10; n++) {
          const size = fs.statSync(`public${stillSrc(w, n, shape)}`).size;
          expect(size).toBeLessThan(330_000);
          all += size;
        }
        expect(all).toBeLessThan(2_000_000);
      }
  });

  test("it links his earlier portfolio", () => {
    expect(EARLIER_SITE).toBe("https://portfolio.abhirai2006.workers.dev/");
  });
});
