/**
 * The cosmos at the start of the site (V26–V34). The title card is real text, visible before any
 * script runs (V28, V29); with WebGL, a point of light sits under it and scrolling sets off the Big
 * Bang (V27). Without WebGL or with reduced motion, the title stays on a still night-sky panel.
 *
 * Debug / screenshots: ?p=0.3 pins the cosmos at that progress; ?tier=lite|static forces a tier.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CosmosStage } from "@/cosmos/CosmosStage";
import { CosmosSound } from "@/cosmos/sound";
import { PERSON } from "@/lib/facts";
import { COSMIC_NOTES } from "@/cosmos/timeline";

/** "Penumbra" by Scott Buckley (CC BY 4.0), V39; streamed only once sound is on. */
const MUSIC = "/audio/cosmos/penumbra.mp3";
const SOUND_KEY = "aw-sound";

/** Scroll length of the Big Bang, in viewport heights. */
const BANG_VH = 7;

function pickTier(): "high" | "lite" | "static" {
  const q = new URLSearchParams(location.search).get("tier");
  if (q === "static" || q === "lite" || q === "high") return q;
  try {
    if (!document.createElement("canvas").getContext("webgl2")) return "static";
  } catch {
    return "static";
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = matchMedia("(max-width: 820px)").matches || matchMedia("(pointer: coarse)").matches;
  return small || (nav.deviceMemory ?? 8) <= 4 ? "lite" : "high";
}

export function CosmosExperience() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  // "off": silent; "on": playing; "waiting": they chose sound last time, it starts at the first tap/key.
  const [sound, setSound] = useState<"off" | "on" | "waiting">("off");
  const stageRef = useRef<CosmosStage | null>(null);
  const soundRef = useRef<CosmosSound | null>(null);

  // Must run inside a click/tap/key handler: browsers only let sound start there (V36).
  const startSound = useCallback(() => {
    if (!soundRef.current) {
      const snd = new CosmosSound(MUSIC);
      soundRef.current = snd;
      if (stageRef.current) stageRef.current.onFrame = (c, dt) => snd.update(c, dt);
    } else soundRef.current.setMuted(false);
    setSound("on");
    try {
      localStorage.setItem(SOUND_KEY, "on");
    } catch {}
  }, []);
  const stopSound = useCallback(() => {
    soundRef.current?.setMuted(true);
    setSound("off");
    try {
      localStorage.setItem(SOUND_KEY, "off");
    } catch {}
  }, []);

  // Remembered from the last visit: wait for their first tap, click or key, then start.
  useEffect(() => {
    let remembered = false;
    try {
      remembered = localStorage.getItem(SOUND_KEY) === "on";
    } catch {}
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
    if (tier === "static" || !canvas.current || !section.current) return;
    let alive = true;
    let cleanup = () => {};
    (async () => {
      const [{ CosmosStage }, { gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
        import("@/cosmos/CosmosStage"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("lenis"),
      ]);
      if (!alive || !canvas.current || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const p = new URLSearchParams(location.search).get("p");
      const pinned = p === null ? undefined : Math.min(1, Math.max(0, Number(p)));
      const stage = new CosmosStage(canvas.current, { tier, pinned });
      (window as unknown as { __cosmos: unknown }).__cosmos = stage;
      stageRef.current = stage;
      const snd = soundRef.current;
      if (snd) stage.onFrame = (c, dt) => snd.update(c, dt);
      await stage.ready;
      if (!alive) return stage.dispose();
      setOn(true);

      const lenis = pinned === undefined ? new Lenis({ lerp: 0.09, smoothWheel: true }) : null;
      const tick = (t: number) => lenis?.raf(t * 1000);
      if (lenis) {
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }
      // The title fades as the blast begins (V28); the hint leaves on the first scroll.
      const q = (s: string) => section.current!.querySelectorAll(s);
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      tl.set({}, {}, 1)
        .to(q(".cz-hint, .cz-sound-pill"), { autoAlpha: 0, y: -10, duration: 0.02 }, 0.004)
        .to(q(".cz-title"), { autoAlpha: 0, y: -24, filter: "blur(8px)", duration: 0.04 }, 0.03)
        .to(q(".cz-sub"), { autoAlpha: 0, y: -12, duration: 0.03 }, 0.028);
      // Side notes (V35): one at a time, each while its stage is on screen.
      const notes = q(".cz-note");
      COSMIC_NOTES.forEach((n, i) => {
        tl.fromTo(notes[i], { autoAlpha: 0, x: -14 }, { autoAlpha: 1, x: 0, duration: 0.02 }, n.from);
        if (n.to < 1) tl.to(notes[i], { autoAlpha: 0, x: 8, duration: 0.015 }, n.to - 0.015);
      });
      const drive = (c: number) => {
        stage.setProgress(c);
        tl.progress(c);
      };
      (window as unknown as { __cosmosDrive: unknown }).__cosmosDrive = drive;
      if (pinned !== undefined) drive(pinned);
      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => pinned === undefined && drive(s.progress),
      });
      cleanup = () => {
        trigger.kill();
        tl.kill();
        if (lenis) {
          gsap.ticker.remove(tick);
          lenis.destroy();
        }
        stageRef.current = null;
        stage.dispose();
      };
    })();
    return () => {
      alive = false;
      cleanup();
    };
  }, []);

  return (
    <section
      ref={section}
      className="cosmos"
      data-on={on ? "1" : "0"}
      style={{ height: on ? `${100 + BANG_VH * 100}vh` : undefined }}
    >
      <div className="cz-sticky">
        <canvas ref={canvas} className="cz-canvas" aria-hidden="true" />
        <div className="cz-titlewrap">
          <h1 className="cz-title">
            <span className="script-a">Abhishek's</span> <span className="script-b">World</span>
          </h1>
          <p className="cz-sub">
            {PERSON.name} · aspiring machine learning engineer · {PERSON.city} · looking for{" "}
            {PERSON.seeking}
          </p>
        </div>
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
        title={sound === "on" ? "Mute" : sound === "waiting" ? "Sound starts when you tap" : "Sound on"}
        onClick={sound === "on" ? stopSound : startSound}
      >
        <SpeakerIcon on={sound === "on"} />
      </button>
    </section>
  );
}

function HeadphonesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" strokeLinecap="round" />
      <rect x="3" y="14" width="4" height="6" rx="1.5" />
      <rect x="17" y="14" width="4" height="6" rx="1.5" />
    </svg>
  );
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" strokeLinejoin="round" />
      {on ? (
        <>
          <path d="M15.5 9a4 4 0 0 1 0 6" strokeLinecap="round" />
          <path d="M18 6.5a7.5 7.5 0 0 1 0 11" strokeLinecap="round" />
        </>
      ) : (
        <path d="M16 9.5l5 5m0-5l-5 5" strokeLinecap="round" />
      )}
    </svg>
  );
}
