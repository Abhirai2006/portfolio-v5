import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { CONTENTS, JOURNAL } from "@/lib/journal";
import { MAIN_ARCS } from "@/lib/projects";
import { sceneFor } from "@/lib/scenes";
import { STILL, stillSrc } from "@/lib/still";

describe("the field journal (V108)", () => {
  test("is a book: a cover on the right, a back on the left, an even number of pages", () => {
    expect(JOURNAL.length % 2).toBe(0);
    expect(JOURNAL[0].kind).toBe("cover");
    expect(JOURNAL.at(-1)!.kind).toBe("back");
  });

  test("each world opens on a pair of pages: its picture on the left, its words on the right", () => {
    const pictures = JOURNAL.flatMap((p, i) => (p.kind === "picture" ? [i] : []));
    expect(pictures.length).toBe(Object.keys(STILL).length);
    for (const i of pictures) {
      expect(i % 2).toBe(1);
      expect(JOURNAL[i + 1].kind).toBe("words");
    }
  });

  test("every main project has a page, and the contents point at real pages", () => {
    const slugs = JOURNAL.flatMap((p) => (p.kind === "project" ? [p.slug] : []));
    expect(slugs).toEqual(MAIN_ARCS.map((p) => p.slug));
    for (const c of CONTENTS) expect(c.page).toBeGreaterThan(2);
  });

  test("every picture is there", () => {
    for (const p of JOURNAL) {
      if (p.kind === "picture")
        expect(fs.existsSync(`public${stillSrc(p.world, 0, "tall")}`)).toBe(true);
      if (p.kind === "sights")
        for (const k of p.chapters)
          expect(fs.existsSync(`public${stillSrc(p.world, k, "wide")}`)).toBe(true);
      if (p.kind === "project")
        expect(fs.existsSync(`public${sceneFor(p.slug)?.still}`)).toBe(true);
    }
  });
});
