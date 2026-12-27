/**
 * Where you are in a case study (V105): a paper plane that flies down the list of sections as you read.
 * Wide screens get the list beside the text; narrower ones get the plane along the foot of the header.
 */
import { useEffect, useRef, useState } from "react";
import "./rail.css";

export type RailItem = { id: string; label: string };

function Plane() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M25 13 2 3l4.6 9L25 13Z" fill="#fffdf5" />
      <path d="M25 13 2 23l4.6-9L25 13Z" fill="#cfd3c4" />
      <path d="M25 13 6.6 12v2L25 13Z" fill="#7d8474" />
    </svg>
  );
}

export function SectionRail({ items }: { items: RailItem[] }) {
  const rail = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const list = rail.current;
    const top = bar.current;
    const nav = document.querySelector<HTMLElement>(".page-nav");
    if (!list || !top) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heads = items.map((i) => document.getElementById(i.id));
    const links = [...list.querySelectorAll("a")];
    let at = -1; // the plane, in sections (1.5 = halfway from the second to the third)
    let turn = 0;
    let raf = 0;

    const goal = () => {
      const eye = innerHeight * 0.38;
      const ys = heads.map((h) => (h ? h.getBoundingClientRect().top - eye : Infinity));
      const last = ys.length - 1;
      const foot = document.querySelector(".case-close")?.getBoundingClientRect().top;
      setShow(ys[0] < innerHeight * 0.75 && (foot ?? Infinity) > 0);
      if (ys[0] > 0) return 0;
      for (let i = 0; i < last; i++)
        if (ys[i + 1] > 0) return i + -ys[i] / Math.max(1, ys[i + 1] - ys[i]);
      return last;
    };
    const fly = () => {
      raf = 0;
      const to = goal();
      setNow(Math.floor(to + 0.02));
      if (at < 0 || still) at = to;
      const gap = to - at;
      at += Math.abs(gap) < 0.002 ? gap : gap * 0.12;
      const lean = still ? 0 : Math.max(-78, Math.min(78, gap * 260));
      turn += (lean - turn) * 0.18;
      const i = Math.min(links.length - 1, Math.floor(at));
      const a = links[i];
      const b = links[Math.min(links.length - 1, i + 1)];
      const mid = (l: HTMLElement) => l.offsetTop + l.offsetHeight / 2;
      const y = mid(a) + (mid(b) - mid(a)) * (at - i);
      const drift = Math.sin(at * Math.PI) ** 2 * 7;
      list.style.setProperty("--y", `${y.toFixed(1)}px`);
      list.style.setProperty("--x", `${(-drift).toFixed(1)}px`);
      list.style.setProperty("--turn", `${turn.toFixed(1)}deg`);
      const whole = items.length > 1 ? at / (items.length - 1) : 1;
      top.style.setProperty("--go", whole.toFixed(4));
      top.style.setProperty("--turn", gap < -0.04 ? "180deg" : "0deg");
      if (Math.abs(to - at) > 0.001 || Math.abs(turn) > 0.3) raf = requestAnimationFrame(fly);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(fly);
    };
    const size = new ResizeObserver(() => {
      if (nav) {
        top.style.top = `${nav.offsetHeight - 1}px`;
        document.documentElement.style.setProperty("--nav-h", `${nav.offsetHeight}px`);
      }
      wake();
    });
    if (nav) size.observe(nav);
    size.observe(document.body);
    addEventListener("scroll", wake, { passive: true });
    wake();
    return () => {
      removeEventListener("scroll", wake);
      size.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [items]);

  return (
    <>
      <nav className="rail" ref={rail} data-show={show} aria-label="On this page">
        <ol>
          {items.map((i, k) => (
            <li key={i.id}>
              <a href={`#${i.id}`} aria-current={k === now ? "location" : undefined}>
                {i.label}
              </a>
            </li>
          ))}
        </ol>
        <span className="rail-plane">
          <Plane />
        </span>
      </nav>
      <div className="rail-bar" ref={bar} data-show={show} aria-hidden="true">
        <i />
        <span>
          <Plane />
        </span>
      </div>
    </>
  );
}
