import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import { films, progressOf, series, shelf, stateOf, totalEpisodes } from "@/data/anime";
import { PERSONAL_CONTEXT, RESUME_CONTEXT } from "@/lib/assistant-context";
import { CREDIT_GROUPS } from "@/lib/credits";
import { ITEMS } from "@/shop/items";
import { STOPS, TOTAL } from "@/shop/layout";

describe("the anime shelf (V95, V96)", () => {
  test("nobody has watched more episodes than there are", () => {
    for (const a of shelf) {
      if (!a.film && a.episodes !== null) expect(a.watched).toBeLessThanOrEqual(a.episodes);
      if (stateOf(a) === "finished" && !a.film && a.episodes !== null)
        expect(a.watched).toBe(a.episodes);
      expect(progressOf(a).length).toBeGreaterThan(3);
    }
    expect(new Set(shelf.map((a) => a.id)).size).toBe(shelf.length);
    expect(series.length + films.length).toBe(shelf.length);
    expect(series.reduce((n, a) => n + a.watched, 0)).toBe(totalEpisodes);
  });
  test("every entry has a whole description of its own", () => {
    for (const a of shelf) expect(a.line).toMatch(/[.!?]$/);
    expect(new Set(shelf.map((a) => a.line)).size).toBe(shelf.length);
  });
  test("the site's assistant quotes the same numbers", () => {
    const all = RESUME_CONTEXT + PERSONAL_CONTEXT;
    expect(all).toContain(`${shelf.length} anime on his shelf`);
    expect(all).toContain(totalEpisodes.toLocaleString("en-US"));
  });
  test("everything in the shop belongs to a title on the shelf, and its file exists", () => {
    const ids = new Set(shelf.map((a) => a.id));
    for (const i of ITEMS) {
      expect(ids.has(i.anime)).toBe(true);
      expect(fs.existsSync(`public/3d/shop/${i.file}.glb`)).toBe(true);
      expect(i.stop).toBeLessThan(STOPS);
    }
    expect(TOTAL).toBe(STOPS - 1);
  });
  test("no file is shipped unused, and every model and sound is credited", () => {
    const code = fs
      .readdirSync("src/shop")
      .map((f) => fs.readFileSync(`src/shop/${f}`, "utf8"))
      .join("\n");
    const files = fs.readdirSync("public/3d/shop");
    for (const f of files) expect(code).toContain(f.replace(/^toy-|\.(glb|webp)$/g, ""));
    for (const f of fs.readdirSync("public/audio/shop")) expect(code).toContain(f);
    const shop = CREDIT_GROUPS.find((g) => g.title === "The anime shop")!;
    // (Luffy stands in the window and in the middle of the room: one model, two sizes.)
    // The toy- files are smaller copies of models that stand on the shelves.
    const models = files.filter((f) => f.endsWith(".glb") && !f.startsWith("toy-")).length - 1;
    expect(shop.items.filter((c) => c.url.includes("sketchfab.com")).length).toBe(models);
    expect(new Set(shop.items.map((c) => c.url)).size).toBe(shop.items.length);
  });
});
