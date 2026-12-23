import { normalizeCustomer } from "./model";
import type { Column, Customer, TestRow } from "./types";

/** Plain words for each column, for the "why" list. */
const NAMES: Record<Column, string> = {
  gender: "Gender",
  SeniorCitizen: "Senior citizen",
  Partner: "Partner",
  Dependents: "Dependents",
  tenure: "Time as a customer",
  PhoneService: "Phone service",
  MultipleLines: "Extra phone lines",
  InternetService: "Internet",
  OnlineSecurity: "Online security",
  OnlineBackup: "Online backup",
  DeviceProtection: "Device protection",
  TechSupport: "Tech support",
  StreamingTV: "Streaming TV",
  StreamingMovies: "Streaming films",
  Contract: "Contract",
  PaperlessBilling: "Paperless billing",
  PaymentMethod: "Payment",
  MonthlyCharges: "Monthly bill",
  TotalCharges: "Total paid so far",
};

export const label = (c: Column) => NAMES[c];

export const months = (n: number) => `${n} month${n === 1 ? "" : "s"}`;

export function describe(c: Customer, col: Column): string {
  const v = c[col];
  if (col === "tenure") return months(c.tenure);
  if (col === "MonthlyCharges" || col === "TotalCharges") return `$${Math.round(Number(v))}`;
  if (col === "SeniorCitizen") return v ? "yes" : "no";
  return String(v)
    .replace("No internet service", "no internet")
    .replace("No phone service", "no phone")
    .replace(" (automatic)", ", automatic")
    .toLowerCase()
    .replace("dsl", "DSL");
}

/**
 * Change one answer and keep the customer possible. When the time or the bill changes, the total paid
 * follows it (time x bill), as it nearly does in the real data.
 */
export function change(c: Customer, col: Column, value: string | number): Customer {
  const next = normalizeCustomer({ ...c, [col]: value } as Customer);
  if (col === "tenure" || col === "MonthlyCharges")
    next.TotalCharges = Math.round(next.tenure * next.MonthlyCharges * 100) / 100;
  return next;
}

/**
 * The score is not a percentage chance: the model was trained to weigh the people who leave more heavily,
 * so it runs high. This says what really happened to test customers with a score in the same ten points.
 */
export function likeThese(rows: { y: 0 | 1; p: number }[], p: number) {
  const from = Math.min(9, Math.floor(p * 10));
  const same = rows.filter((r) => Math.min(9, Math.floor(r.p * 10)) === from);
  const left = same.filter((r) => r.y === 1).length;
  return { from: from * 10, to: from === 9 ? 100 : from * 10 + 9, count: same.length, left };
}

/** A customer to begin with: one the model flags, with room to change every answer. */
export function firstCustomer(rows: TestRow[]): number {
  const i = rows.findIndex(
    (r) =>
      r.p > 0.7 &&
      r.p < 0.85 &&
      r.y === 1 &&
      r.x.Contract === "Month-to-month" &&
      r.x.InternetService !== "No" &&
      r.x.tenure > 3,
  );
  return Math.max(0, i);
}
