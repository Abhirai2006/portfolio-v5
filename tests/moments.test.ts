import { describe, expect, test } from "bun:test";
import fs from "node:fs";

// Key moments (V71): every recording they play is credited, and the impact frames stay retired.
describe("key moments (V71)", () => {
  test("every moment recording is credited on the credits page", () => {
    const page = fs.readFileSync("src/lib/credits.ts", "utf8");
    const authors: Record<string, string> = {
      "boom.mp3": "Qvantor",
      "swell.mp3": "jordivburgel",
      "whoosh.mp3": "xkeril",
      "drop.mp3": "mattfinarelli",
      "thunder.mp3": "Fission9",
      "camel.mp3": "craigsmith",
      "shimmer.mp3": "Dasgoat",
      "plunge.mp3": "bruno.auzet",
      "strike.mp3": "SpinOpel",
    };
    for (const f of fs.readdirSync("public/audio/moments")) {
      expect(Object.keys(authors)).toContain(f);
      expect(page).toContain(authors[f]);
    }
  });

  test("the moments' sound files are the ones the code asks for", () => {
    const code = fs.readFileSync("src/lib/moments.ts", "utf8");
    for (const f of fs.readdirSync("public/audio/moments"))
      expect(code).toContain(`/audio/moments/${f}`);
  });

  test("the impact frames are gone", () => {
    expect(fs.existsSync("src/lib/impact.ts")).toBe(false);
    expect(fs.readFileSync("src/styles.css", "utf8")).not.toContain("data-impact");
  });
});
