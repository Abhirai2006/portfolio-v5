/**
 * The figure shop (V95): the 3D walk at the top of the anime page. Everything it shows is also in the list
 * below it, so nothing here is needed to read the page. Without WebGL it is one still picture.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { films, series, shelf, totalEpisodes, totalMinutes, type Anime } from "@/data/anime";
import { sectionVh } from "@/shop/layout";
import { pickTier } from "@/lib/tier";
import type { Pick, ShopStage } from "@/shop/ShopStage";
import { SpeakerIcon } from "@/components/site/Chrome";
import type { ShopSound } from "@/shop/sound";

const n = (v: number) => v.toLocaleString("en-US");
const get = (id: string) => shelf.find((a) => a.id === id) as Anime;
const ONE_PIECE = get("one-piece");
const NARUTO = get("naruto");
const DS = get("demon-slayer-kimetsu-no-yaiba");
const JJK = get("jujutsu-kaisen");
const FRIEREN = get("frieren-beyond-journeys-end");

/** What the page says at each stop. The numbers come from the data. */
const STOPS: { title: string; line: string }[] = [
  {
    title: "One Piece and Naruto",
    line: `${n(ONE_PIECE.watched)} episodes of One Piece and still sailing. All ${n(NARUTO.watched)} of Naruto.`,
  },
  {
    title: "Demon Slayer, Jujutsu Kaisen, Frieren",
    line: `Every episode so far: ${DS.watched}, ${JJK.watched} and ${FRIEREN.watched}.`,
  },
  { title: "Come in", line: "Tap any figure or box to pick it up." },
  {
    title: "Life-size Luffy",
    line: "One Piece is his all-time favourite, so it gets the middle of the room.",
  },
  {
    title: "Saitama, Denji, Anya and friends",
    line: "The red cards say how many episodes he has seen.",
  },
  { title: "Swords, a slime and a chair", line: "The chair is a boy. It makes sense in Suzume." },
  {
    title: `All ${shelf.length}`,
    line: `One box for each. ${series.length} series and ${films.length} films.`,
  },
  {
    title: "Merch",
    line: "Nothing here is for sale. The shirts and mugs were drawn for this site.",
  },
  {
    title: "Manga and manhwa",
    line: "The same stories on paper, and some well-known manhwa. His favourite is The Beginning After the End.",
  },
];

export function AnimeShop({
  onPick,
}: {
  onPick: (id: string, name: string | null) => (() => void) | void;
}) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const stage = useRef<ShopStage | null>(null);
  const pause = useRef<{ stop(): void; start(): void } | null>(null);
  const [phase, setPhase] = useState<"off" | "loading" | "on">("off");
  const [loaded, setLoaded] = useState(0);
  const [stop, setStop] = useState(0);
  const [sound, setSound] = useState(false);
  const player = useRef<ShopSound | null>(null);

  useEffect(() => {
    const tier = pickTier();
    if (tier === "static" || !canvas.current || !section.current) return;
    setPhase("loading");
    let alive = true;
    let cleanup = () => {};
    (async () => {
      const [{ ShopStage }, { default: Lenis }] = await Promise.all([
        import("@/shop/ShopStage"),
        import("lenis"),
      ]);
      if (!alive || !canvas.current || !section.current) return;
      const pinned = new URLSearchParams(location.search).get("p");
      let last = performance.now();
      const s = new ShopStage(canvas.current, {
        tier,
        onProgress: setLoaded,
        onFrame: (p) => {
          const now = performance.now();
          player.current?.update(p, Math.min(0.1, (now - last) / 1000));
          last = now;
        },
      });
      stage.current = s;
      (window as unknown as { __stage: unknown }).__stage = s;
      await s.ready;
      if (!alive) return s.dispose();
      const lenis = pinned ? null : new Lenis({ lerp: 0.09, smoothWheel: true });
      let raf = 0;
      const tick = (t: number) => {
        lenis?.raf(t);
        raf = requestAnimationFrame(tick);
      };
      if (lenis) raf = requestAnimationFrame(tick);
      pause.current = lenis;
      const read = () => {
        const r = section.current!.getBoundingClientRect();
        const g =
          Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))) * STOPS.length;
        s.setProgress(g);
        // Once the shop scrolls away its last words go with it, before they reach the header.
        setStop(r.bottom < innerHeight * 0.9 ? -1 : Math.round(g));
      };
      if (pinned) {
        s.snap(Number(pinned));
        setStop(Math.round(Number(pinned)));
      } else {
        addEventListener("scroll", read, { passive: true });
        addEventListener("resize", read);
      }
      setPhase("on");
      requestAnimationFrame(() => {
        if (!pinned) {
          read();
          const r = section.current!.getBoundingClientRect();
          s.snap(
            Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))) * STOPS.length,
          );
        }
        s.start();
      });
      cleanup = () => {
        cancelAnimationFrame(raf);
        removeEventListener("scroll", read);
        removeEventListener("resize", read);
        lenis?.destroy();
        s.dispose();
        stage.current = null;
      };
    })().catch((e) => {
      console.error("the shop could not open, showing its picture", e);
      setPhase("off");
    });
    return () => {
      alive = false;
      cleanup();
      player.current?.dispose();
    };
  }, []);

  const under = (e: PointerEvent): Pick | null => {
    const r = canvas.current!.getBoundingClientRect();
    return (
      stage.current?.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) ?? null
    );
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch" || phase !== "on") return;
    const hit = under(e);
    canvas.current!.style.cursor = hit ? "pointer" : "";
    const el = tip.current;
    if (!el) return;
    const r = canvas.current!.getBoundingClientRect();
    const book = hit
      ? null
      : stage.current?.book((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    el.dataset.on = hit || book ? "1" : "0";
    if (hit || book) {
      el.textContent = book ?? hit!.name ?? get(hit!.anime).title;
      el.style.translate = `${Math.min(r.width - 240, e.clientX - r.left + 16)}px ${e.clientY - r.top + 18}px`;
    }
  };
  const down = useRef({ x: 0, y: 0, t: 0 });
  const up = (e: PointerEvent) => {
    const d = down.current;
    if (
      phase !== "on" ||
      Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 ||
      e.timeStamp - d.t > 600
    )
      return;
    const hit = under(e);
    if (!hit) return;
    if (tip.current) tip.current.dataset.on = "0";
    stage.current?.take(hit);
    pause.current?.stop();
    onPick(hit.anime, hit.name);
    const back = () => {
      stage.current?.take(null);
      pause.current?.start();
      removeEventListener("anime-closed", back);
    };
    addEventListener("anime-closed", back);
  };

  const toggleSound = useCallback(async () => {
    if (sound) {
      player.current?.setMuted(true);
      return setSound(false);
    }
    setSound(true);
    if (player.current) return player.current.setMuted(false);
    const { ShopSound } = await import("@/shop/sound");
    player.current ??= new ShopSound();
  }, [sound]);

  const days = Math.round(totalMinutes / 1440);
  return (
    <section
      ref={section}
      className="shop"
      data-phase={phase}
      data-stop={stop}
      style={phase === "off" ? undefined : { height: `${sectionVh()}vh` }}
    >
      <div className="shop-view">
        <img
          className="shop-still"
          src="/media/anime-shop.webp"
          alt="A small Tokyo figure shop at night, its windows lit and its neon sign mirrored in the wet road"
          width={1600}
          height={900}
        />
        <canvas
          ref={canvas}
          className="shop-canvas"
          aria-hidden="true"
          onPointerMove={move}
          onPointerLeave={() => tip.current && (tip.current.dataset.on = "0")}
          onPointerDown={(e) => (down.current = { x: e.clientX, y: e.clientY, t: e.timeStamp })}
          onPointerUp={up}
        />
        <span ref={tip} className="shop-tip" data-on="0" aria-hidden="true" />
        <div className="shop-title" data-on={stop === 0 ? "1" : "0"}>
          <h1 className="page-title">Abhi&apos;s anime shelf</h1>
          <p>
            {series.length} series, {films.length} films, {n(totalEpisodes)} episodes: about {days}{" "}
            days of watching.
          </p>
        </div>
        {STOPS.map((s, i) => (
          <div key={s.title} className="shop-words" data-on={stop === i + 1 ? "1" : "0"}>
            <h2>{s.title}</h2>
            <p>{s.line}</p>
          </div>
        ))}
        <p className="shop-load" role="status" data-on={phase === "loading" ? "1" : "0"}>
          Opening the shop
          <i style={{ transform: `scaleX(${loaded.toFixed(3)})` }} />
        </p>
        <a className="shop-skip" href="#collection">
          Skip to the list
        </a>
        <button
          type="button"
          className="shop-sound"
          aria-pressed={sound}
          aria-label={sound ? "Mute sound" : "Turn sound on"}
          onClick={() => void toggleSound()}
        >
          <SpeakerIcon on={sound} />
        </button>
      </div>
    </section>
  );
}
