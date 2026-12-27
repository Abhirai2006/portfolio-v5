import { describe, expect, test } from "bun:test";
import modelJson from "@/data/churn/model.json";
import testSet from "@/data/churn/test-set.json";
import { testRows } from "@/lib/churn/data";
import { metricsAt } from "@/lib/churn/metrics";
import { grid, heightFor, piles, SWARM_COUNTS as N } from "@/lib/churn/swarm";

const rows = testRows(testSet as never);
const line = modelJson.threshold;

describe("the customer swarm (V104)", () => {
  test("its numbers are the data's own", () => {
    const m = metricsAt(
      rows.map((r) => ({ y: r.y, p: r.p, monthly: 0 })),
      line,
    );
    expect(N).toEqual({
      all: rows.length,
      flagged: m.flagged,
      left: rows.filter((r) => r.y === 1).length,
      caught: m.tp,
      missed: m.fn,
      falseAlarms: m.fp,
    });
  });

  test("no two customers share a place, and leavers stand above the middle", () => {
    for (const width of [328, 358, 980])
      for (const view of ["score", "truth"] as const) {
        const { cols } = grid(width);
        const at = piles(rows, cols, view);
        expect(new Set(at.map((d) => `${d.col},${d.row}`)).size).toBe(rows.length);
        if (view === "truth") at.forEach((d, i) => expect(d.row > 0).toBe(rows[i].y === 1));
      }
  });

  test("the drawing fits a screen", () => {
    for (const width of [328, 358, 980]) {
      const { height, middle } = heightFor(rows, width);
      expect(height).toBeLessThan(520);
      expect(middle).toBeLessThan(height);
    }
  });
});
