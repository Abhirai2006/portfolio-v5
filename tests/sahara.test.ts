import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { hourAt, sunAt, sunDirection, CHAPTERS, FINALE_AT, TOTAL } from "@/sahara/layout";
import { duneHeight } from "@/sahara/dunes";

describe("the Sahara (V60)", () => {
  test("its text has no numbers of its own beyond the sourced ones", () => {
    for (const file of [
      "src/components/sahara/SaharaStory.tsx",
      "src/components/sahara/SaharaExperience.tsx",
    ]) {
      // Visible text = what sits between JSX tags (expressions in {…} come from facts.ts / projects.ts).
      const src = fs.readFileSync(file, "utf8");
      const text = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(" ");
      const numbers = text.match(/\d+(?:[.,]\d+)?/g) ?? [];
      // "10" (10 PM, the same night-shift line as the Amazon) and the chapter labels "01".."09".
      const allowed = new Set([
        "10",
        ...Array.from({ length: 9 }, (_, i) => String(i + 1).padStart(2, "0")),
      ]);
      expect(numbers.filter((n) => !allowed.has(n))).toEqual([]);
    }
  });

  test("no salary or package figure anywhere in it", () => {
    const files = fs
      .readdirSync("src/sahara")
      .map((f) => `src/sahara/${f}`)
      .concat([
        "src/components/sahara/SaharaStory.tsx",
        "src/components/sahara/SaharaExperience.tsx",
      ]);
    for (const f of files)
      expect(fs.readFileSync(f, "utf8")).not.toMatch(/salary|LPA|lakh|package of|CTC/i);
  });

  test("one day, in order: dawn first, night last", () => {
    expect(FINALE_AT).toBe(1 + CHAPTERS);
    for (let g = 0; g < TOTAL; g += 0.25) expect(hourAt(g + 0.25)).toBeGreaterThan(hourAt(g));
    // Before dawn the sun is below the horizon; at noon it is high; it is full night (the sun more
    // than 18° down) by the time the "Let's build" card rises, halfway through the finale.
    expect(sunAt(hourAt(0)).elevation).toBeLessThan(0);
    expect(sunAt(hourAt(5.5)).elevation).toBeGreaterThan(1);
    expect(sunAt(hourAt(FINALE_AT + 0.5)).elevation).toBeLessThan((-18 * Math.PI) / 180);
  });

  test("the sun's path at the equinox: east at six, due south at noon, west at six", () => {
    const rise = sunDirection(6);
    expect(rise[0]).toBeCloseTo(1, 6); // +x is east
    expect(rise[1]).toBeCloseTo(0, 6);
    const noon = sunDirection(12);
    expect(noon[0]).toBeCloseTo(0, 6);
    expect(noon[2]).toBeGreaterThan(0); // +z is south
    // Noon height at 23.4° N on the equinox: 90° − 23.4°.
    expect((sunAt(12).elevation * 180) / Math.PI).toBeCloseTo(66.6, 4);
    const set = sunDirection(18);
    expect(set[0]).toBeCloseTo(-1, 6);
  });

  test("no dune face is steeper than dry sand can stand (about 34°, a few degrees over at a brink)", () => {
    let worst = 0;
    for (let x = -170; x < 185; x += 1.3)
      for (let z = -30; z < 92; z += 1.3) {
        const e = 0.3;
        const gx = (duneHeight(x + e, z) - duneHeight(x - e, z)) / (2 * e);
        const gz = (duneHeight(x, z + e) - duneHeight(x, z - e)) / (2 * e);
        worst = Math.max(worst, (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI);
      }
    expect(worst).toBeLessThan(41);
  });

  test("every Sahara sound file shipped is credited on the credits page, linked from every footer", () => {
    const footer = fs.readFileSync("src/components/site/Chrome.tsx", "utf8");
    expect(footer).toContain('<Link to="/credits">Credits</Link>');
    const page = fs.readFileSync("src/lib/credits.ts", "utf8");
    const credits: Record<string, string[]> = {
      // Scott Buckley, CC BY 4.0: the licence asks for a visible credit.
      "and-then-we-rest.mp3": ["And Then We Rest", "scottbuckley.com.au/library/and-then-we-rest"],
      // CC0 recordings, credited as a courtesy.
      "desert-wind.mp3": ["Benbojangles", "freesound.org/people/Benbojangles/sounds/457159"],
      "sand-flow.mp3": ["Vrymaa", "freesound.org/people/Vrymaa/sounds/825860"],
    };
    for (const f of fs.readdirSync("public/audio/sahara")) {
      expect(Object.keys(credits)).toContain(f);
      for (const needle of credits[f]) expect(page).toContain(needle);
    }
  });

  test("every Sahara model is credited on the credits page", () => {
    const page = fs.readFileSync("src/lib/credits.ts", "utf8");
    const authors: Record<string, string> = {
      "fennec.glb": "animalanimator.com",
      "jerboa.glb": "yanix",
      "dromedary.glb": "planeta-elefante",
      "dung_beetle.glb": "Erina eka syaharani",
      "date_palm.glb": "evolveduk",
      "kenadsa.glb": "mtamali",
      // Poly Haven's "Cliff Side" rock scan (CC0), on the arch.
      "cliff_side_diff.webp": "polyhaven.com/a/cliff_side",
      "cliff_side_nor.webp": "polyhaven.com/a/cliff_side",
      "cliff_side_arm.webp": "polyhaven.com/a/cliff_side",
      "cliff_side_disp.webp": "polyhaven.com/a/cliff_side",
      // The plateau round the arch: a mesa scan (CC BY) and Poly Haven's Namaqualand stones (CC0).
      "sandstone_outcrop.glb": "GoochFauxRock",
      "boulder_a.glb": "polyhaven.com/a/namaqualand_boulder_02",
      "boulder_b.glb": "Namaqualand",
      "boulders_c.glb": "Namaqualand",
      "stones.glb": "Namaqualand",
    };
    for (const f of fs.readdirSync("public/3d/sahara")) {
      expect(Object.keys(authors)).toContain(f);
      expect(page).toContain(authors[f]);
    }
  });
});
