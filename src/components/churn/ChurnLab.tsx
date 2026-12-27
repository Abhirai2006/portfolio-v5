/**
 * The capstone's model, running in the visitor's own browser (V93). The trees come from the Python model
 * (ml/export_churn.py) and are checked against it in tests/churn-model.test.ts. Nothing is sent anywhere.
 */
import { useId, useMemo, useRef, useState } from "react";
import modelJson from "@/data/churn/model.json";
import testSet from "@/data/churn/test-set.json";
import { testRows } from "@/lib/churn/data";
import { change, describe, firstCustomer, label, likeThese, months } from "@/lib/churn/lab";
import { metricsAt } from "@/lib/churn/metrics";
import { explain, predictProba } from "@/lib/churn/model";
import { Swarm } from "./Swarm";
import type { Column, Customer, ModelJson, TestSetJson } from "@/lib/churn/types";

const MODEL = modelJson as unknown as ModelJson;
const ROWS = testRows(testSet as unknown as TestSetJson);
const SCORED = ROWS.map((r) => ({ y: r.y, p: r.p, monthly: r.x.MonthlyCharges }));
const LINE = MODEL.threshold;
const LEFT = SCORED.filter((r) => r.y === 1).length;
const score = (p: number) => Math.round(p * 100);
const n = (v: number) => v.toLocaleString("en-US");

const optionsFor = (col: Column, c: Customer) => {
  const all = MODEL.categorical.find((k) => k.name === col)?.categories ?? [];
  const none = (o: string) => o === "No internet service" || o === "No phone service";
  const value = String(c[col]);
  return none(value) ? [value] : all.filter((o) => !none(o));
};

const MAIN: Column[] = [
  "Contract",
  "InternetService",
  "OnlineSecurity",
  "TechSupport",
  "PaymentMethod",
];
const MORE: Column[] = [
  "OnlineBackup",
  "DeviceProtection",
  "StreamingTV",
  "StreamingMovies",
  "PhoneService",
  "MultipleLines",
  "PaperlessBilling",
  "Partner",
  "Dependents",
  "gender",
];

export default function ChurnLab() {
  const id = useId();
  const [at, setAt] = useState(() => firstCustomer(ROWS));
  const [c, setC] = useState<Customer>(ROWS[at].x);
  const [line, setLine] = useState(LINE);

  const real = ROWS[at];
  const p = predictProba(MODEL, c);
  const flagged = p >= LINE;
  const changed = c !== real.x;
  const same = likeThese(SCORED, p);
  const why = useMemo(
    () =>
      explain(MODEL, c)
        .parts.filter((q) => Math.abs(q.value) > 0.02)
        .slice(0, 6),
    [c],
  );
  const widest = Math.max(...why.map((q) => Math.abs(q.value)), 0.01);
  const team = useMemo(() => metricsAt(SCORED, line), [line]);

  const set = (col: Column, v: string | number) => setC((was) => change(was, col, v));
  const show = (next: number) => {
    setAt(next);
    setC(ROWS[next].x);
  };
  const another = () =>
    show((at + 1 + Math.floor(Math.random() * (ROWS.length - 1))) % ROWS.length);
  const one = useRef<HTMLHeadingElement>(null);
  // A dot from the swarm: put that customer in the form and go there.
  const open = (next: number) => {
    show(next);
    one.current?.focus({ preventScroll: true });
    one.current?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  const pick = (col: Column) => {
    const options = optionsFor(col, c);
    return (
      <div className="lab-field" key={col}>
        <label htmlFor={id + col}>{label(col)}</label>
        <select
          id={id + col}
          value={String(c[col])}
          disabled={options.length < 2}
          onChange={(e) => set(col, e.target.value)}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="lab">
      <Swarm rows={ROWS} line={LINE} onPick={open} />
      <h3 id="one-customer" ref={one} tabIndex={-1}>
        Now try one customer
      </h3>
      <p>Change their details and watch the score move.</p>
      <div className="lab-two">
        <form className="lab-form" onSubmit={(e) => e.preventDefault()}>
          <div className="lab-field">
            <label htmlFor={id + "t"}>
              Time as a customer <output htmlFor={id + "t"}>{months(c.tenure)}</output>
            </label>
            <input
              id={id + "t"}
              type="range"
              min={0}
              max={72}
              value={c.tenure}
              aria-valuetext={months(c.tenure)}
              onChange={(e) => set("tenure", +e.target.value)}
            />
          </div>
          <div className="lab-field">
            <label htmlFor={id + "m"}>
              Monthly bill <output htmlFor={id + "m"}>${Math.round(c.MonthlyCharges)}</output>
            </label>
            <input
              id={id + "m"}
              type="range"
              min={18}
              max={120}
              value={c.MonthlyCharges}
              aria-valuetext={`$${Math.round(c.MonthlyCharges)}`}
              onChange={(e) => set("MonthlyCharges", +e.target.value)}
            />
          </div>
          {MAIN.map(pick)}
          <details className="lab-more">
            <summary>The other answers</summary>
            {MORE.map(pick)}
            <div className="lab-field">
              <label htmlFor={id + "s"}>{label("SeniorCitizen")}</label>
              <select
                id={id + "s"}
                value={c.SeniorCitizen}
                onChange={(e) => set("SeniorCitizen", +e.target.value)}
              >
                <option value={0}>No</option>
                <option value={1}>Yes</option>
              </select>
            </div>
          </details>
          <div className="lab-buttons">
            <button type="button" className="btn-ink" onClick={another}>
              Show another customer
            </button>
            <button
              type="button"
              className="btn-ink"
              disabled={!changed}
              onClick={() => setC(real.x)}
            >
              Undo my changes
            </button>
          </div>
        </form>

        <div className="lab-head">
          <p className="lab-score">
            <b>{score(p)}</b> <span>risk score, out of 100</span>
          </p>
          <div className="lab-bar" aria-hidden="true">
            <i style={{ width: `${p * 100}%` }} />
            <em style={{ left: `${LINE * 100}%` }} />
          </div>
        </div>
        <div className="lab-answer">
          <p className="lab-verdict" aria-live="polite">
            {flagged
              ? `Flagged: the model would tell the team to call this customer (score ${score(p)}). It flags anyone above ${score(LINE)}.`
              : `Not flagged. The score is ${score(p)}, and the model flags anyone above ${score(LINE)}.`}
            {changed && ` Before your changes the score was ${score(real.p)}.`}
          </p>
          <p className="lab-quiet">
            Of the {n(same.count)} test customers who scored {same.from} to {same.to}, {same.left}{" "}
            left ({Math.round((same.left / same.count) * 100)}%). The score runs higher than the
            real chance, because the model was trained to take leavers more seriously.
          </p>
          <h3>Why this score</h3>
          <ul className="lab-why">
            {why.map((q) => (
              <li key={q.column}>
                <span>
                  {label(q.column)}: {describe(c, q.column)}
                </span>
                <span className="lab-push" data-up={q.value > 0 ? "1" : "0"}>
                  <i
                    style={{ width: `${(Math.abs(q.value) / widest) * 100}%` }}
                    aria-hidden="true"
                  />
                  <small>{q.value > 0 ? "raises it" : "lowers it"}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className="lab-quiet">
            {changed
              ? "You have changed this customer, so there is no real answer to compare with."
              : `This is a real record from the test data. This customer ${real.y ? "left" : "stayed"}, and the model ${flagged === (real.y === 1) ? "got it right" : "got it wrong"}.`}
          </p>
        </div>
      </div>

      <h3>Where should the line go?</h3>
      <p>
        A low line catches more people who are about to leave, but the team also calls many who
        would have stayed. Move it and see what happens to all {n(SCORED.length)} test customers.
      </p>
      <div className="lab-field lab-line">
        <label htmlFor={id + "l"}>
          Flag anyone who scores above <output htmlFor={id + "l"}>{score(line)}</output>
        </label>
        <input
          id={id + "l"}
          type="range"
          min={5}
          max={95}
          value={score(line)}
          onChange={(e) => {
            const v = +e.target.value;
            setLine(v === score(LINE) ? LINE : v / 100);
          }}
        />
      </div>
      <p className="lab-team" aria-live="polite">
        The team calls <b>{n(team.flagged)}</b> customers. <b>{n(team.tp)}</b> of them really were
        leaving, and <b>{n(team.fp)}</b> were not. <b>{n(team.fn)}</b> of the {n(LEFT)} who left are
        missed.
      </p>
      <p className="lab-quiet">
        That is {Math.round(team.recall * 100)}% of the leavers caught
        {team.flagged > 0 &&
          `, and ${Math.round(team.precision * 100)}% of the calls well spent`}.{" "}
        {line === LINE ? (
          "This is the capstone's own line, picked for the best balance on these test customers."
        ) : (
          <button type="button" className="lab-reset" onClick={() => setLine(LINE)}>
            Back to the model&apos;s line, {score(LINE)}
          </button>
        )}
      </p>
    </div>
  );
}
