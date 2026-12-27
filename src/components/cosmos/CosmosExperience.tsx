/**
 * The cosmos at the start of the site (V26–V34). The title card is real text, visible before any
 * script runs (V28, V29); with WebGL, a point of light sits under it and scrolling sets off the Big
 * Bang (V27). Without WebGL or with reduced motion, the title stays on a still night-sky panel.
 *
 * Debug / screenshots: ?p=0.3 pins the journey there (0..1 the Big Bang, 1..2 the flight into our
 * galaxy, 2..3 the Sun to Earth); ?tier=lite|static forces a tier.
 */
import { pickTier } from "@/lib/tier";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import type { CosmosStage } from "@/cosmos/CosmosStage";
import { CosmosSound } from "@/cosmos/sound";
import { PERSON } from "@/lib/facts";
import { SKIP_TO_WORLDS } from "@/components/site/QuickBar";
import { NameDust } from "@/cosmos/nameDust";
import { BANG_VH, COSMIC_NOTES, GALAXY_VH, SOLAR_VH } from "@/cosmos/timeline";
import { SpeakerIcon } from "@/components/site/Chrome";
import { WORLDS, type World } from "@/cosmos/worlds";
import { cinemaBars, crossing } from "@/lib/moments";

/** "Penumbra" by Scott Buckley (CC BY 4.0), V39; streamed only once sound is on. */
const MUSIC = "/audio/cosmos/penumbra.mp3";
const SOUND_KEY = "aw-sound";

const LEGS = [BANG_VH, GALAXY_VH, SOLAR_VH];
const TOTAL_VH = LEGS.reduce((a, b) => a + b, 0);

/** Scroll progress (0..1 over the whole section) → journey (each part is one unit: 0..1, 1..2, 2..3). */
function journey(s: number) {
  let vh = s * TOTAL_VH;
  for (let i = 0; i < LEGS.length; i++) {
    if (vh <= LEGS[i] || i === LEGS.length - 1) return i + Math.min(1, vh / LEGS[i]);
    vh -= LEGS[i];
  }
  return LEGS.length;
}

export function CosmosExperience() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const dustCanvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  // "off": silent; "on": playing; "waiting": they chose sound last time, it starts at the first tap/key.
  const [sound, setSound] = useState<"off" | "on" | "waiting">("off");
  const stageRef = useRef<CosmosStage | null>(null);
  const soundRef = useRef<CosmosSound | null>(null);
  // The Earth chooser: markers follow the globe each frame (set directly, no re-render).
  const worldsRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const fadeRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState<World["id"] | null>(null);
  const [diving, setDiving] = useState(false);
  const navigate = useNavigate();
  // The loader (V55): what share of the start-up work is done (0..1). Only real steps count.
  const [loaded, setLoaded] = useState(0);

  // Must run inside a click/tap/key handler: browsers only let sound start there (V36).
  const startSound = useCallback(() => {
    if (!soundRef.current) {
      const snd = new CosmosSound(MUSIC);
      soundRef.current = snd;
      if (stageRef.current) stageRef.current.onFrame = feed(snd, stageRef.current);
    } else soundRef.current.setMuted(false);
    setSound("on");
    try {
      localStorage.setItem(SOUND_KEY, "on");
    } catch {
      /* Not available here: carry on without it. */
    }
  }, []);
  const stopSound = useCallback(() => {
    soundRef.current?.setMuted(true);
    setSound("off");
    try {
      localStorage.setItem(SOUND_KEY, "off");
    } catch {
      /* Not available here: carry on without it. */
    }
  }, []);

  // Remembered from the last visit: wait for their first tap, click or key, then start.
  useEffect(() => {
    let remembered = false;
    try {
      remembered = localStorage.getItem(SOUND_KEY) === "on";
    } catch {
      /* Not available here: carry on without it. */
    }
    if (!remembered) return;
    setSound("waiting");
    const go = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".cz-sound-toggle, .cz-sound-pill")) return;
      off();
      startSound();
    };
    const off = () => {
      removeEventListener("pointerdown", go);
      removeEventListener("keydown", go);
    };
    addEventListener("pointerdown", go);
    addEventListener("keydown", go);
    return off;
  }, [startSound]);
  useEffect(() => () => soundRef.current?.dispose(), []);

  useEffect(() => {
    const tier = pickTier();
    if (tier === "static" || !canvas.current || !section.current) {
      document.documentElement.classList.remove("cosmos-on");
      return;
    }
    let alive = true;
    let cleanup = () => {};
    (async () => {
      // Start-up steps: the four code chunks, the fonts, the scene built, and its first frames drawn.
      const STEPS = 7;
      let done = 0;
      const step = <T,>(x: T) => {
        done++;
        if (alive) setLoaded(done / STEPS);
        return x;
      };
      const [{ CosmosStage }, { gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
        import("@/cosmos/CosmosStage").then(step),
        import("gsap").then(step),
        import("gsap/ScrollTrigger").then(step),
        import("lenis").then(step),
        document.fonts.ready.then(step),
      ]);
      if (!alive || !canvas.current || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const p = new URLSearchParams(location.search).get("p");
      const pinned = p === null ? undefined : Math.min(LEGS.length, Math.max(0, Number(p)));
      const stage = new CosmosStage(canvas.current, { tier, pinned });
      (window as unknown as { __cosmos: unknown }).__cosmos = stage;
      stageRef.current = stage;
      const snd = soundRef.current;
      if (snd) stage.onFrame = feed(snd, stage);
      stage.onWorlds = (w) => {
        const box = worldsRef.current;
        if (!box) return;
        box.dataset.show = w.show > 0.02 ? "1" : "0";
        box.style.opacity = String(w.show);
        const W = section.current?.querySelector(".cz-sticky")?.clientWidth ?? innerWidth;
        const H = section.current?.querySelector(".cz-sticky")?.clientHeight ?? innerHeight;
        for (const p of w.pts) {
          const el = markersRef.current.get(p.id);
          if (!el) continue;
          const o = w.show * p.front;
          el.style.opacity = String(o);
          el.style.visibility = o > 0.02 ? "visible" : "hidden";
          el.style.transform = `translate(${((p.x + 1) / 2) * W}px, ${((1 - p.y) / 2) * H}px)`;
        }
        if (fadeRef.current) fadeRef.current.style.opacity = String(w.fade);
      };
      await stage.ready;
      step(0);
      // Two frames: the first compiles the shaders (the long one), the second shows the result.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      step(0);
      if (!alive) return stage.dispose();
      // The name gathers out of stardust as the loader clears (V107), and is blown away by the blast.
      const dust = NameDust.for(title.current, dustCanvas.current, tier);
      if (pinned === undefined && location.hash !== "#worlds") dust?.gather();
      // Commit the section's full height now: the scroll trigger below measures it straight away.
      flushSync(() => setOn(true));
      // The planet and Earth maps were fetched only near the end of the galaxy; fetch them now,
      // once the first frames are out, so they are in place long before the visitor gets there.
      setTimeout(() => alive && stage.preloadWorlds(), 1200);

      const lenis = pinned === undefined ? new Lenis({ lerp: 0.09, smoothWheel: true }) : null;
      const tick = (t: number) => lenis?.raf(t * 1000);
      if (lenis) {
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }
      // The hint leaves on the first scroll; the line under the name as the blast begins (V28).
      const q = (s: string) => section.current!.querySelectorAll(s);
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      tl.set({}, {}, 1)
        .to(q(".cz-hint, .cz-sound-pill"), { autoAlpha: 0, y: -10, duration: 0.02 }, 0.004)
        .to(q(".cz-sub"), { autoAlpha: 0, y: -12, duration: 0.03 }, 0.028);
      // The notes are drawn in space by the stage (V40, words.ts); the list below stays as text.
      // Key moment (V71): the Big Bang. Wide-screen bars, the sound hushes, a deep boom, then a swell.
      const bang = crossing(
        0.095,
        () => {
          cinemaBars(1.8);
          const m = soundRef.current?.moments;
          m?.hush(0.25, 1.6);
          m?.play("boom");
          m?.play("swell", { gain: 0.55, delay: 0.35 });
        },
        0.06,
      );
      const drive = (j: number) => {
        stage.setProgress(j);
        tl.progress(Math.min(1, j));
        dust?.blow(j);
        bang(j);
      };
      (window as unknown as { __cosmosDrive: unknown }).__cosmosDrive = drive;
      if (pinned !== undefined) drive(pinned);
      // Coming back from a world ("/#worlds"): land on the chooser, already at the end of the journey.
      const arrive = () => {
        const sec = section.current;
        if (!sec) return;
        const land = () => {
          const end = sec.offsetTop + sec.offsetHeight - innerHeight;
          if (Math.abs(scrollY - end) < 2) return;
          scrollTo(0, end);
          lenis?.scrollTo(end, { immediate: true, force: true });
        };
        stage.jump(LEGS.length);
        drive(LEGS.length);
        // The router restores scroll after navigation, so land again once it has.
        land();
        return land;
      };
      if (pinned === undefined && location.hash === "#worlds") {
        const land = arrive();
        if (land) for (const ms of [60, 250, 600, 1200]) setTimeout(land, ms);
      }
      // "Skip to the worlds" (V92).
      addEventListener(SKIP_TO_WORLDS, arrive);
      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => pinned === undefined && drive(journey(s.progress)),
      });
      // Measure again once layout has settled (fonts, the loader leaving), and whenever the page grows.
      requestAnimationFrame(() => ScrollTrigger.refresh());
      cleanup = () => {
        removeEventListener(SKIP_TO_WORLDS, arrive);
        trigger.kill();
        tl.kill();
        dust?.dispose();
        if (lenis) {
          gsap.ticker.remove(tick);
          lenis.destroy();
        }
        stageRef.current = null;
        stage.dispose();
      };
    })().catch((e) => {
      // If the scene cannot start, drop the loader and leave the title on its still night sky.
      console.warn("cosmos failed to start", e);
      document.documentElement.classList.remove("cosmos-on");
    });
    return () => {
      alive = false;
      cleanup();
    };
  }, []);

  // Hover, focus or tap a world: the globe turns to it. The Amazon dives in; the others are not
  // built yet and only say so.
  const hover = (id: World["id"] | null) => {
    if (diving) return;
    setFocused(id);
    stageRef.current?.focusWorld(id);
  };
  const choose = (w: World, e: { preventDefault(): void }) => {
    if (!w.href) {
      e.preventDefault();
      hover(w.id);
      return;
    }
    const stage = stageRef.current;
    if (!stage || diving) return; // no WebGL: the link simply goes there
    e.preventDefault();
    setDiving(true);
    setFocused(w.id);
    // Key moment (V71): the dive. Bars, a hush, the air rushing past.
    cinemaBars(1.2);
    soundRef.current?.moments.hush(0.15, 1.4);
    soundRef.current?.moments.play("whoosh", { gain: 0.9 });
    stage.diveTo(w.id).then(() => navigate({ to: w.href! }));
  };

  return (
    <section
      ref={section}
      className="cosmos"
      data-on={on ? "1" : "0"}
      style={{ height: on ? `${100 + TOTAL_VH * 100}vh` : undefined }}
    >
      <div className="cz-sticky">
        <canvas ref={canvas} className="cz-canvas" aria-hidden="true" />
        {/* The loader (V55): the point of light gathers where the Big Bang will start; then it hands over. */}
        <div className={`cz-loader ${on ? "is-done" : ""}`} aria-hidden="true">
          <span className="cz-loader-point" style={{ opacity: 0.25 + 0.75 * loaded }} />
          <span className="cz-loader-word">Before the beginning</span>
          <span className="cz-loader-bar">
            <i style={{ transform: `scaleX(${loaded.toFixed(3)})` }} />
          </span>
        </div>
        <div className="cz-titlewrap">
          <h1 className="cz-title" ref={title}>
            <span className="script-a">Abhishek's</span> <span className="script-b">World</span>
          </h1>
          <p className="cz-sub">
            {PERSON.name} · aspiring machine learning engineer · {PERSON.city} · looking for{" "}
            {PERSON.seeking}
          </p>
        </div>
        <canvas ref={dustCanvas} className="cz-dust" aria-hidden="true" />
        <ol className="cz-notes" aria-label="What happens as you scroll">
          {COSMIC_NOTES.map((n) => (
            <li key={n.when} className="cz-note">
              <span className="cz-when">{n.when}</span>
              <span className="cz-line">{n.line}</span>
            </li>
          ))}
        </ol>
        {sound !== "on" && (
          <button type="button" className="cz-sound-pill" onClick={startSound}>
            <HeadphonesIcon />
            Sound on
          </button>
        )}
        <div className="cz-markers" aria-hidden="true">
          {WORLDS.map((w) => (
            <button
              key={w.id}
              type="button"
              tabIndex={-1}
              className="cz-marker"
              data-open={w.href ? "1" : "0"}
              data-focus={focused === w.id ? "1" : "0"}
              ref={(el) => {
                if (el) markersRef.current.set(w.id, el);
                else markersRef.current.delete(w.id);
              }}
              onPointerEnter={() => hover(w.id)}
              onPointerLeave={() => hover(null)}
              onClick={(e) => choose(w, e)}
            >
              <i />
              <span className="cz-marker-name">{w.name}</span>
              {!w.href && <span className="cz-soon">Coming soon</span>}
            </button>
          ))}
        </div>
        <nav
          id="worlds"
          className="cz-worlds"
          ref={worldsRef}
          data-show="0"
          aria-label="Choose a world"
        >
          <p className="cz-worlds-title">Choose a world</p>
          <ul>
            {WORLDS.map((w) => (
              <li key={w.id} data-focus={focused === w.id ? "1" : "0"}>
                {w.href ? (
                  <a
                    href={w.href}
                    onPointerEnter={() => hover(w.id)}
                    onPointerLeave={() => hover(null)}
                    onFocus={() => hover(w.id)}
                    onBlur={() => hover(null)}
                    onClick={(e) => choose(w, e)}
                  >
                    {w.name}
                  </a>
                ) : (
                  <button
                    type="button"
                    aria-disabled="true"
                    onPointerEnter={() => hover(w.id)}
                    onPointerLeave={() => hover(null)}
                    onFocus={() => hover(w.id)}
                    onBlur={() => hover(null)}
                    onClick={(e) => choose(w, e)}
                  >
                    {w.name} <span className="cz-soon">Coming soon</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <div className="cz-fade" ref={fadeRef} aria-hidden="true" />
        <p className="cz-hint" aria-hidden="true">
          <span>Scroll</span>
          <i />
        </p>
      </div>
      <button
        type="button"
        className="cz-sound-toggle"
        data-state={sound}
        aria-pressed={sound === "on"}
        aria-label={sound === "on" ? "Mute sound" : "Turn sound on"}
        title={
          sound === "on" ? "Mute" : sound === "waiting" ? "Sound starts when you tap" : "Sound on"
        }
        onClick={sound === "on" ? stopSound : startSound}
      >
        <SpeakerIcon on={sound === "on"} />
      </button>
    </section>
  );
}

/** Each frame: the sound follows the picture, and the dive's fall. */
function feed(snd: CosmosSound, stage: CosmosStage) {
  return (c: number, dt: number) => {
    snd.fall = stage.fall;
    snd.update(c, dt);
  };
}

function HeadphonesIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" strokeLinecap="round" />
      <rect x="3" y="14" width="4" height="6" rx="1.5" />
      <rect x="17" y="14" width="4" height="6" rx="1.5" />
    </svg>
  );
}
