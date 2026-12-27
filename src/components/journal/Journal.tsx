/**
 * The field journal (V108): a book you turn by dragging. A turning page is cut into strips, each hinged to
 * the one before; the ones by the spine follow late, so the paper bends. Without JavaScript, or by choice,
 * the same pages read as a plain list.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { JOURNAL } from "@/lib/journal";
import { stillSrc } from "@/lib/still";
import { sceneFor } from "@/lib/scenes";
import { Page } from "./Page";
import "./journal.css";

const STRIPS = 16;
const LAST = JOURNAL.length - 1;
/** Page proportion, height over width. */
const TALL = 1.4;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** What lies where. `at` is the right-hand page of the open pair, or the only page on a phone. */
type Turn = {
  to: number;
  front: number | null;
  back: number | null;
  left: number | null;
  right: number | null;
  forward: boolean;
};

const pairOf = (page: number) => (page % 2 ? page + 1 : page);

function turnFor(at: number, to: number, wide: boolean): Turn {
  const forward = to > at;
  const [a, b] = forward ? [at, to] : [to, at];
  // The leaf lies on the right before it turns (front up) and on the left after (back up).
  return wide
    ? { to, forward, front: a, back: b - 1, left: a - 1, right: b }
    : { to, forward, front: a, back: null, left: null, right: b };
}

export function Journal() {
  const [mode, setMode] = useState<"waiting" | "book" | "list">("waiting");
  const [wide, setWide] = useState(true);
  const [w, setW] = useState(420);
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [glass, setGlass] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const live = useRef({ t: 0, raf: 0, busy: false });
  const last = wide ? LAST + 1 : LAST;

  useEffect(() => {
    const fit = () => {
      const roomW = desk.current?.clientWidth ?? innerWidth;
      const nav = document.querySelector<HTMLElement>(".page-nav")?.offsetHeight ?? 60;
      const roomH = innerHeight - nav - 132;
      const two = roomW >= 760;
      setWide(two);
      setAt((p) => (two ? pairOf(p) : Math.min(p, LAST)));
      setW(
        Math.floor(
          Math.min(
            two ? (roomW - 72) / 2 : roomW - 36,
            Math.max(two ? 400 : 420, roomH) / TALL,
            620,
          ),
        ),
      );
    };
    fit();
    setMode("book");
    addEventListener("resize", fit);
    const state = live.current;
    return () => {
      removeEventListener("resize", fit);
      cancelAnimationFrame(state.raf);
    };
  }, []);

  // Fetch the pictures of the next pages early, so none arrives while its page is turning.
  useEffect(() => {
    if (mode !== "book") return;
    for (const p of JOURNAL.slice(Math.max(0, at - 2), at + 5)) {
      const srcs =
        p.kind === "picture"
          ? [stillSrc(p.world, 0, "tall")]
          : p.kind === "sights"
            ? p.chapters.map((k) => stillSrc(p.world, k, "wide"))
            : p.kind === "project"
              ? [sceneFor(p.slug)?.still]
              : [];
      for (const s of srcs) if (s) new Image().src = s;
    }
  }, [at, mode]);

  /** Bends the turning leaf: t is 0 flat on the right, 1 flat on the left. */
  const bend = useCallback(
    (t: number) => {
      live.current.t = t;
      const el = leaf.current;
      if (!el) return;
      const lag = 0.32;
      let before = 0;
      const shade = (a: number) => (0.36 * Math.sin((a * Math.PI) / 180) ** 1.5).toFixed(3);
      // On a phone the turned page leaves the screen; let it go softly.
      if (!wide) el.style.opacity = String(clamp((1 - t) / 0.16));
      el.querySelectorAll<HTMLElement>(".leaf-strip").forEach((s, i) => {
        const a = 180 * clamp(t * (1 + lag) - lag * (1 - i / (STRIPS - 1)));
        s.style.transform = `rotateY(${(-(a - before)).toFixed(2)}deg)`;
        // Lit from above the desk: paper standing up is in its own shade.
        s.style.setProperty("--dim-a", shade(before));
        s.style.setProperty("--dim-b", shade(a));
        before = a;
      });
      book.current?.style.setProperty("--lift", Math.sin(Math.PI * t).toFixed(3));
      book.current?.style.setProperty("--t", t.toFixed(3));
    },
    [wide],
  );

  const settle = useCallback(
    (tn: Turn, done: boolean) => {
      const from = live.current.t;
      const end = tn.forward === done ? 1 : 0;
      const ms = 260 + 720 * Math.abs(end - from);
      const began = performance.now();
      const step = (now: number) => {
        const k = clamp((now - began) / ms);
        const e = from === 0 || from === 1 ? k * k * (3 - 2 * k) : 1 - (1 - k) ** 3;
        bend(from + (end - from) * e);
        if (k < 1) live.current.raf = requestAnimationFrame(step);
        else {
          live.current.busy = false;
          if (done) setAt(tn.to);
          setTurn(null);
        }
      };
      live.current.raf = requestAnimationFrame(step);
    },
    [bend],
  );

  const begin = useCallback(
    (to: number) => {
      if (live.current.busy || to === at || to < 0 || to > last) return null;
      const tn = turnFor(at, to, wide);
      live.current.busy = true;
      live.current.t = tn.forward ? 0 : 1;
      setTurn(tn);
      return tn;
    },
    [at, last, wide],
  );
  const go = useCallback(
    (page: number) => {
      const to = wide ? pairOf(page) : page;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        if (to >= 0 && to <= last) setAt(to);
        return;
      }
      const tn = begin(to);
      if (tn) requestAnimationFrame(() => requestAnimationFrame(() => settle(tn, true)));
    },
    [begin, last, settle, wide],
  );
  const by = wide ? 2 : 1;
  const next = useCallback(() => go(at + by), [at, by, go]);
  const back = useCallback(() => go(at - by), [at, by, go]);

  // The leaf is placed as soon as it exists, before it is painted.
  const setLeaf = useCallback(
    (el: HTMLDivElement | null) => {
      leaf.current = el;
      if (el) bend(live.current.t);
    },
    [bend],
  );

  useEffect(() => {
    if (mode !== "book") return;
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.("input, textarea, select")) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") back();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [mode, next, back]);

  const look = (e: React.PointerEvent) => {
    const b = book.current!.getBoundingClientRect();
    const l = lens.current;
    if (!l) return;
    l.style.setProperty("--lx", `${e.clientX - b.left}px`);
    l.style.setProperty("--ly", `${e.clientY - b.top}px`);
    l.dataset.touch = e.pointerType === "mouse" ? "0" : "1";
    l.dataset.on = "1";
  };

  // Drag to turn. Leftwards turns on, rightwards turns back; a plain click turns the page under it.
  const down = (e: React.PointerEvent) => {
    if (glass) return look(e);
    if (e.button || live.current.busy) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const id = e.pointerId;
    const on = (e.target as Element).closest("a, button");
    let tn: Turn | null = null;
    let x = x0;
    let speed = 0;
    let when = performance.now();
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      const dx = m.clientX - x0;
      const now = performance.now();
      speed = 0.6 * speed + (0.4 * (m.clientX - x)) / Math.max(1, now - when);
      x = m.clientX;
      when = now;
      if (!tn) {
        if (Math.abs(dx) < 7) return;
        tn = begin(at + (dx < 0 ? by : -by));
        if (!tn) return end();
        document.body.classList.add("is-turning");
      }
      const reach = w * (wide ? 1 : 0.55);
      const s = tn.forward ? 1 + Math.min(0, dx) / reach : 1 - Math.max(0, dx) / reach;
      const t = Math.acos(clamp(s, -1, 1)) / Math.PI;
      bend(tn.forward ? t : 1 - t);
    };
    const up = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      end();
      if (tn) {
        const t = tn.forward ? live.current.t : 1 - live.current.t;
        const throwing = tn.forward ? -speed : speed;
        settle(
          tn,
          m.type !== "pointercancel" && (throwing > 0.35 || (t > 0.42 && throwing > -0.35)),
        );
      } else if (
        !on &&
        m.type !== "pointercancel" &&
        Math.hypot(m.clientX - x0, m.clientY - y0) < 7
      ) {
        const b = book.current!.getBoundingClientRect();
        if (m.clientX - b.left > b.width * (wide ? 0.5 : 0.3)) next();
        else back();
      }
    };
    const end = () => {
      // A drag that began on a link must not follow it.
      if (tn) {
        const stop = (c: MouseEvent) => {
          c.preventDefault();
          c.stopPropagation();
        };
        addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", stop, { capture: true }), 60);
      }
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      document.body.classList.remove("is-turning");
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };

  const h = Math.round(w * TALL);
  const face = (i: number | null, key?: string) =>
    i !== null && i >= 0 && i <= LAST ? <Page key={key} page={JOURNAL[i]} n={i} onGo={go} /> : null;
  const left = turn ? turn.left : wide ? at - 1 : null;
  const right = turn ? turn.right : at;
  // Closed, the book lies in the middle of the desk; open, the spine does.
  const shift = (p: number) => (wide ? (p === 0 ? -w / 2 : p > LAST ? w / 2 : 0) : 0);
  const sheets = (p: number) => Math.round(clamp(p / LAST) * 7);
  const has = (i: number | null) => i !== null && i >= 0 && i <= LAST;

  const list = (
    <ol className="jr-list">
      {JOURNAL.map((p, i) =>
        p.kind === "blank" || p.kind === "back" ? null : (
          <li key={i} id={`page-${i}`}>
            <Page page={p} n={i} />
          </li>
        ),
      )}
    </ol>
  );

  return (
    <div className="jr" data-mode={mode} ref={desk}>
      {mode !== "book" ? (
        list
      ) : (
        <>
          {/* Every page stays in the document for search engines; the browser neither shows nor loads it. */}
          <div hidden>{list}</div>
          <div className="jr-desk" style={{ height: h + 24 }}>
            <div
              ref={book}
              className="jr-book"
              data-wide={wide}
              data-glass={glass}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={down}
              onPointerMove={(e) => glass && look(e)}
              onPointerLeave={() => lens.current && (lens.current.dataset.on = "0")}
              style={
                {
                  width: wide ? w * 2 : w,
                  height: h,
                  "--w": `${w}px`,
                  "--h": `${h}px`,
                  "--under-l": `${sheets(at)}px`,
                  "--under-r": `${sheets(LAST - at)}px`,
                  transform: `translateX(${shift(turn ? turn.to : at)}px)`,
                } as React.CSSProperties
              }
            >
              {has(left) && (
                <div className="jr-side jr-left">
                  {face(left, `p${left}`)}
                  {turn && <span className="jr-shade" />}
                </div>
              )}
              {has(right) && (
                <div className="jr-side jr-right">
                  {face(right, `p${right}`)}
                  {turn && <span className="jr-shade" />}
                </div>
              )}
              {turn && (
                <div className="jr-leaf" ref={setLeaf} aria-hidden="true" inert>
                  <Strip i={0} w={w} front={face(turn.front)} back={face(turn.back)} />
                </div>
              )}
              {glass && (
                <div className="jr-lens" ref={lens} aria-hidden="true" inert>
                  <div className="jr-lens-in" style={{ width: wide ? w * 2 : w, height: h }}>
                    {has(left) && <div className="jr-side jr-left">{face(left)}</div>}
                    {has(right) && <div className="jr-side jr-right">{face(right)}</div>}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="jr-tools">
            <button type="button" className="btn-ink" onClick={back} disabled={at === 0}>
              Back
            </button>
            <span className="jr-where" aria-live="polite">
              {at === 0
                ? "Cover"
                : at > (wide ? LAST : LAST - 1)
                  ? "The end"
                  : wide
                    ? `Pages ${at - 1} and ${at}`
                    : `Page ${at}`}
            </span>
            <button type="button" className="btn-ink" onClick={next} disabled={at >= last}>
              Turn the page
            </button>
            <button
              type="button"
              className="btn-ink jr-extra"
              aria-pressed={glass}
              onClick={() => setGlass((g) => !g)}
            >
              {glass ? "Put the glass down" : "Magnifying glass"}
            </button>
          </div>
        </>
      )}
      {mode !== "waiting" && (
        <p className="jr-how">
          <button type="button" onClick={() => setMode(mode === "book" ? "list" : "book")}>
            {mode === "book" ? "Read it as a plain list" : "Back to the book"}
          </button>
        </p>
      )}
    </div>
  );
}

/** One strip of the turning leaf, holding the next: nested, so each bends from where the last one ended. */
function Strip({
  i,
  w,
  front,
  back,
}: {
  i: number;
  w: number;
  front: React.ReactNode;
  back: React.ReactNode;
}) {
  const x0 = Math.round((i * w) / STRIPS);
  const x1 = Math.round(((i + 1) * w) / STRIPS);
  const size = x1 - x0;
  return (
    <div
      className="leaf-strip"
      style={{
        left: i === 0 ? 0 : Math.round((i * w) / STRIPS) - Math.round(((i - 1) * w) / STRIPS),
        width: size,
      }}
    >
      <div className="leaf-face">
        <div className="leaf-page" style={{ left: -x0 }}>
          {front}
        </div>
      </div>
      <div className="leaf-face leaf-back">
        <div className="leaf-page" style={{ right: -x0 }}>
          {back}
        </div>
      </div>
      {i < STRIPS - 1 && <Strip i={i + 1} w={w} front={front} back={back} />}
    </div>
  );
}
