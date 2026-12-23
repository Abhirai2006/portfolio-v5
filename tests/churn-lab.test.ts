import { describe, expect, test } from "bun:test";
import modelJson from "@/data/churn/model.json";
import testSet from "@/data/churn/test-set.json";
import { testRows } from "@/lib/churn/data";
import { change, firstCustomer, likeThese } from "@/lib/churn/lab";
import { predictProba } from "@/lib/churn/model";
import type { ModelJson } from "@/lib/churn/types";

const model = modelJson as unknown as ModelJson;
const rows = testRows(testSet as never);

describe("the churn page", () => {
  test("starts with a flagged customer who really left", () => {
    const r = rows[firstCustomer(rows)];
    expect(r.p).toBeGreaterThan(model.threshold);
    expect(r.y).toBe(1);
  });

  test("the total paid follows the time and the bill; other answers leave it alone", () => {
    const c = rows[firstCustomer(rows)].x;
    const longer = change(c, "tenure", 40);
    expect(longer.TotalCharges).toBeCloseTo(40 * c.MonthlyCharges, 1);
    expect(change(c, "Contract", "Two year").TotalCharges).toBe(c.TotalCharges);
  });

  test("without internet there are no internet extras, and they come back as No", () => {
    const c = rows[firstCustomer(rows)].x;
    const off = change(c, "InternetService", "No");
    expect(off.TechSupport).toBe("No internet service");
    expect(change(off, "InternetService", "DSL").TechSupport).toBe("No");
  });

  test("the score is not a percentage chance: every group left less often than its score", () => {
    let count = 0;
    for (let k = 0; k < 10; k++) {
      const g = likeThese(rows, k / 10 + 0.05);
      count += g.count;
      expect(g.left / g.count).toBeLessThan((g.from + 5) / 100);
    }
    expect(count).toBe(rows.length);
  });

  test("a two-year contract lowers the first customer's score", () => {
    const c = rows[firstCustomer(rows)].x;
    expect(predictProba(model, change(c, "Contract", "Two year"))).toBeLessThan(
      predictProba(model, c),
    );
  });
});
