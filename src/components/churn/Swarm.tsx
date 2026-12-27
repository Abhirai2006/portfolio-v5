/**
 * The customer swarm (V104). Every dot is one real customer from the held-out test data, placed by the
 * score the model gave them. Colour says who left; a filled dot was flagged, a ring was not.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { describe } from "@/lib/churn/lab";
import {
  BOTTOM,
  grid,
  heightFor,
  piles,
  SWARM_COUNTS as N,
  type SwarmView,
} from "@/lib/churn/swarm";
import type { TestRow } from "@/lib/churn/types";

const STEPS: { view: SwarmView; name: string }[] = [
  { view: "all", name: "Everyone" },
  { view: "score", name: "By risk score" },
  { view: "truth", name: "Who really left" },
];
const LEFT = "#d3ea62";
const STAYED = "#7fa6e6";
const PLAIN = "#d9d2c4";
const MOVE = 1500;
const n = (v: number) => v.toLocaleString("en-US");
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Props = { rows: TestRow[]; line: number; onPick: (i: number) => void };

export function Swarm({ rows, line, onPick }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<SwarmView>("all");
  const [who, setWho] = useState<number | null>(null);
  const [size, setSize] = useState({ w: 0, h: 460, middle: 160 });
  const api = useRef<{ go(v: SwarmView): void; near(x: number, y: number): number | null }>(null);
  const mark = useRef<number | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const { height, middle } = heightFor(rows, w);
      setSize((s) => (s.w === w ? s : { w, h: height, middle }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [rows]);

  const shown = useRef<SwarmView>("all");
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    const { w, h, middle } = size;
    if (!c || !ctx || !w) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const { cols, pitch } = grid(w);
    const r = pitch * 0.39;
    const place = {
      score: piles(rows, cols, "score"),
      truth: piles(rows, cols, "truth"),
    };
    const count = rows.length;
    const from = new Float32Array(count * 2);
    const now = new Float32Array(count * 2);
    const order = new Float32Array(count);
    for (let i = 0; i < count; i++) order[i] = (i * 0.618034) % 1;

    // The crowd: people milling about, thicker in the middle, turning slowly, never quite still.
    const crowd = (i: number, t: number, out: Float32Array) => {
      const luck = (Math.sin(i * 127.1) * 43758.5453) % 1;
      const luck2 = (Math.sin(i * 311.7) * 24634.6345) % 1;
      const q = Math.pow(order[i], 0.62) * (1 + luck * 0.16);
      const a = luck2 * Math.PI * 2 + t * (0.05 + 0.13 * (1 - Math.min(1, q)));
      const wx = Math.sin(t * 0.7 + i * 1.7) * 5;
      const wy = Math.cos(t * 0.6 + i * 2.3) * 5;
      out[0] = w / 2 + Math.cos(a) * q * Math.min(w * 0.42, h * 0.95) + wx;
      out[1] = h / 2 + Math.sin(a) * q * h * 0.4 + wy;
    };
    const target = (i: number, v: SwarmView, t: number, out: Float32Array) => {
      if (v === "all") return crowd(i, t, out);
      const d = place[v][i];
      out[0] = (d.col + 0.5) * pitch;
      out[1] =
        v === "score"
          ? h - BOTTOM - (d.row - 0.5) * pitch
          : middle - (d.row > 0 ? d.row - 0.5 : d.row + 0.5) * pitch + (d.row > 0 ? -3 : 3);
    };

    let to: SwarmView = shown.current;
    let began = -1e9;
    let raf = 0;
    let seen = false;
    const tmp = new Float32Array(2);

    const draw = (ms: number) => {
      raf = 0;
      const t = still ? 0 : ms / 1000;
      const part = still ? 1 : Math.min(1, (ms - began) / MOVE);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const lit = to === "truth" ? Math.max(0, Math.min(1, part * 1.6 - 0.6)) : 0;
      const flags = to === "all" ? 0 : to === "truth" ? 1 : Math.max(0, Math.min(1, part * 2 - 1));
      // The line the model drew.
      if (flags > 0) {
        const x = line * w;
        ctx.globalAlpha = flags;
        ctx.fillStyle = "rgb(255 255 255 / 0.045)";
        ctx.fillRect(x, 26, w - x, h - 26 - BOTTOM + 8);
        ctx.fillStyle = "rgb(255 255 255 / 0.75)";
        ctx.fillRect(x - 0.5, 26, 1, h - 26 - BOTTOM + 8);
        ctx.globalAlpha = 1;
      }
      for (let i = 0; i < count; i++) {
        target(i, to, t, tmp);
        const k = ease(Math.max(0, Math.min(1, part * 1.35 - order[i] * 0.35)));
        const bend = Math.sin(k * Math.PI) * 26 * (order[i] - 0.5);
        now[i * 2] = from[i * 2] + (tmp[0] - from[i * 2]) * k + bend;
        now[i * 2 + 1] = from[i * 2 + 1] + (tmp[1] - from[i * 2 + 1]) * k - bend;
      }
      // Four groups, so the pen changes colour four times and not 1,409.
      for (const left of [0, 1] as const)
        for (const flagged of [false, true]) {
          ctx.beginPath();
          const hollow = to !== "all" && !flagged;
          const rad = hollow ? r - 0.45 : r;
          for (let i = 0; i < count; i++) {
            if (rows[i].y !== left || rows[i].p >= line !== flagged) continue;
            const x = now[i * 2];
            const y = now[i * 2 + 1];
            ctx.moveTo(x + rad, y);
            ctx.arc(x, y, rad, 0, Math.PI * 2);
          }
          const pen = (colour: string, alpha: number) => {
            if (alpha <= 0) return;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = ctx.strokeStyle = colour;
            ctx.lineWidth = 0.9;
            if (hollow) ctx.stroke();
            else ctx.fill();
          };
          pen(PLAIN, (hollow ? 0.62 : 0.85) * (1 - lit));
          pen(left ? LEFT : STAYED, (left ? 1 : hollow ? 0.78 : 0.9) * lit);
        }
      ctx.globalAlpha = 1;
      if (mark.current !== null) {
        const i = mark.current;
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(now[i * 2], now[i * 2 + 1], r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (seen && !still && (to === "all" || part < 1)) raf = requestAnimationFrame(draw);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const go = (v: SwarmView) => {
      from.set(now);
      to = shown.current = v;
      began = performance.now();
      wake();
    };
    api.current = {
      go,
      near: (x, y) => {
        let best = 16 * 16;
        let at: number | null = null;
        for (let i = 0; i < count; i++) {
          const d = (now[i * 2] - x) ** 2 + (now[i * 2 + 1] - y) ** 2;
          if (d < best) {
            best = d;
            at = i;
          }
        }
        wake();
        return at;
      },
    };
    // First look: begin as a crowd, then line up, then show what happened. A tap on a step takes over.
    let timers: ReturnType<typeof setTimeout>[] = [];
    let told = shown.current !== "all" || touched.current;
    const watch = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (!seen) return;
        wake();
        if (told) return;
        told = true;
        const step = (v: SwarmView) => () => {
          if (touched.current) return;
          setView(v);
          go(v);
        };
        timers = still
          ? [setTimeout(step("truth"), 0)]
          : [setTimeout(step("score"), 1800), setTimeout(step("truth"), 5200)];
      },
      { threshold: 0.35 },
    );
    watch.observe(c);
    wake();
    return () => {
      watch.disconnect();
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      api.current = null;
    };
  }, [size, rows, line]);

  const choose = useCallback((v: SwarmView) => {
    touched.current = true;
    setView(v);
    api.current?.go(v);
  }, []);
  const point = (i: number | null) => {
    mark.current = i;
    setWho(i);
    api.current?.near(-99, -99); // draws again
  };
  const at = (e: React.PointerEvent | React.MouseEvent) => {
    const b = canvas.current!.getBoundingClientRect();
    return api.current?.near(e.clientX - b.left, e.clientY - b.top) ?? null;
  };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const line = rows.map((_, i) => i).sort((a, b) => rows[a].p - rows[b].p);
    const here = who === null ? (step > 0 ? -1 : line.length) : line.indexOf(who);
    point(line[Math.max(0, Math.min(line.length - 1, here + step))]);
  };

  const words: Record<SwarmView, string> = {
    all: `Each dot is one of the ${n(N.all)} customers kept aside to test the model. It never saw them while it was learning.`,
    score: `The model scores everyone, low risk on the left and high on the right. It flags the ${N.flagged} customers past the line.`,
    truth: `Then the truth. Above the middle are the ${N.left} who really left. The model caught ${N.caught} of them and missed ${N.missed}. Below are the ones who stayed, with ${N.falseAlarms} false alarms.`,
  };
  const c = who === null ? null : rows[who];
  const mark57 = Math.round(line * 100);

  return (
    <div className="swarm">
      <div className="filters swarm-steps" role="group" aria-label="How the customers are arranged">
        {STEPS.map((s) => (
          <button
            key={s.view}
            type="button"
            aria-pressed={view === s.view}
            onClick={() => choose(s.view)}
          >
            {s.name}
          </button>
        ))}
      </div>
      <p className="swarm-say" aria-live="polite">
        {words[view]}
      </p>
      <div className="swarm-room" ref={wrap} data-view={view} style={{ height: size.h }}>
        <canvas
          ref={canvas}
          role="img"
          tabIndex={0}
          aria-label={`${words.truth} Use the left and right arrow keys to go through the customers.`}
          onPointerMove={(e) => e.pointerType === "mouse" && point(at(e))}
          onPointerDown={(e) => point(at(e))}
          onKeyDown={keys}
        />
        <span className="swarm-line" style={{ left: `${line * 100}%` }}>
          Flagged above {mark57}
        </span>
        <span className="swarm-tag swarm-left" style={{ top: 34 }}>
          Left
        </span>
        <span className="swarm-tag swarm-stay" style={{ top: size.middle + 76 }}>
          Stayed
        </span>
        <span className="swarm-axis">
          <i>0</i>
          <i>Risk score</i>
          <i>100</i>
        </span>
      </div>
      <ul className="swarm-key" data-on={view === "truth"}>
        <li>
          <i style={{ background: LEFT }} /> left, flagged ({N.caught})
        </li>
        <li>
          <i style={{ boxShadow: `inset 0 0 0 1.5px ${LEFT}` }} /> left, missed ({N.missed})
        </li>
        <li>
          <i style={{ background: STAYED }} /> stayed, flagged ({N.falseAlarms})
        </li>
        <li>
          <i style={{ boxShadow: `inset 0 0 0 1.5px ${STAYED}` }} /> stayed, not flagged (
          {N.all - N.flagged - N.missed})
        </li>
      </ul>
      <div className="swarm-who">
        {c ? (
          <>
            <p>
              {describe(c.x, "Contract").replace(/^./, (a) => a.toUpperCase())} contract,{" "}
              {describe(c.x, "tenure")} as a customer, {describe(c.x, "MonthlyCharges")} a month.
              Score {Math.round(c.p * 100)}. {c.y ? "Left." : "Stayed."}
            </p>
            <button type="button" className="btn-ink" onClick={() => onPick(who!)}>
              Open this customer below
            </button>
          </>
        ) : (
          <p>Point at a dot, or tap one, to see who it is.</p>
        )}
      </div>
    </div>
  );
}
