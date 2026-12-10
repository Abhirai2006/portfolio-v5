import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { COSMIC_NOTES } from "@/cosmos/timeline";

describe("the cosmos is honest", () => {
  test("the page writes no number of its own (facts come from facts.ts and timeline.ts)", () => {
    const src = fs.readFileSync("src/components/cosmos/CosmosExperience.tsx", "utf8");
    const text = [...src.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).join(" ");
    expect(text.match(/\d+(?:[.,]\d+)?/g) ?? []).toEqual([]);
  });

  test("the side notes use only the sourced figures", () => {
    // 13.8 billion years (Planck), 380,000 years (recombination), 100–200 million years (first stars).
    // 100 billion stars and 100,000 light-years across, the Sun 26,000 light-years out (NASA).
    const allowed = new Set(["13.8", "380,000", "100", "200", "100,000", "26,000"]);
    const numbers = COSMIC_NOTES.flatMap((n) => `${n.when} ${n.line}`.match(/\d+(?:[.,]\d+)?/g) ?? []);
    expect(numbers.filter((n) => !allowed.has(n))).toEqual([]);
  });

  test("the notes follow the scroll in order without overlapping", () => {
    for (let i = 0; i < COSMIC_NOTES.length; i++) {
      const n = COSMIC_NOTES[i];
      expect(n.to).toBeGreaterThan(n.from);
      if (i > 0) expect(n.from).toBeGreaterThanOrEqual(COSMIC_NOTES[i - 1].to);
    }
  });
});

describe("the cosmos sound is credited", () => {
  test("every music file shipped is credited visibly in the footer", () => {
    const footer = fs.readFileSync("src/components/site/Chrome.tsx", "utf8");
    const files = fs.existsSync("public/audio/cosmos") ? fs.readdirSync("public/audio/cosmos") : [];
    // Penumbra by Scott Buckley, CC BY 4.0: the licence asks for a visible credit.
    for (const f of files) {
      expect(f).toBe("penumbra.mp3");
      expect(footer).toContain("Penumbra");
      expect(footer).toContain("Scott Buckley");
      expect(footer).toContain("scottbuckley.com.au/library/penumbra");
    }
  });

  test("the Milky Way photograph is credited visibly in the footer", () => {
    const footer = fs.readFileSync("src/components/site/Chrome.tsx", "utf8");
    const sky = fs.readdirSync("public/3d/cosmos").filter((f) => f.startsWith("milky-way-eso"));
    // eso0932a by ESO/S. Brunier, CC BY 4.0.
    expect(sky.length).toBeGreaterThan(0);
    expect(footer).toContain("ESO/S. Brunier");
    expect(footer).toContain("eso.org/public/images/eso0932a");
  });

  test("sound only starts from a click, tap or key (never on load or scroll)", () => {
    const page = fs.readFileSync("src/components/cosmos/CosmosExperience.tsx", "utf8");
    const made = [...page.matchAll(/new CosmosSound\(/g)];
    expect(made.length).toBe(1);
    expect(page).toMatch(/const startSound = useCallback\(\(\) => \{\s*if \(!soundRef\.current\) \{\s*const snd = new CosmosSound/);
    expect(page).not.toMatch(/addEventListener\("(scroll|wheel|load)"/);
  });
});
