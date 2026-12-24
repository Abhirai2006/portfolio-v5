/**
 * The WebGL climb (V85): from the forests under Everest to sunrise on its summit, among the real
 * mountains. Same story as the other worlds. GSAP ScrollTrigger maps the scroll to the global progress
 * g; EverestStage eases towards it. Captions are real DOM text (aria-hidden: the same words are in
 * EverestStory.tsx for readers and crawlers).
 *
 * Debug / screenshots: ?p=5.5 pins the climb at that progress; ?tier=lite|static forces a tier.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { SpeakerIcon } from "@/components/site/Chrome";
import type { EverestSound } from "@/everest/sound";
import { pickTier } from "@/lib/tier";
import { PERSON, QUICK_FACTS } from "@/lib/facts";
import { getProject } from "@/lib/projects";
import { CHAPTERS, FINALE_AT, progressAt, sectionVh } from "@/everest/layout";
import { crossing } from "@/lib/moments";

type Phase = "off" | "loading" | "on";
type SoundState = "off" | "waiting" | "on";
/** Shared with the cosmos and the Amazon: sound turned on anywhere stays on in every world. */
const SOUND_KEY = "aw-sound";

// Every figure is read from the sources (no number about him is written here by hand).
const CHURN = getProject("customer-churn-intelligence-system");
const HELD_OUT_AUC = QUICK_FACTS.join(" ").match(/([\d.]+) ROC-AUC on held-out data/)?.[1];
const RECALL = CHURN?.metrics.find((m) => /recall/i.test(m.label))?.value;
const MUSE = getProject("muse-students-voice");
const VERIFIED = MUSE?.metrics.find((m) => /verified/i.test(m.label));
const EXPOSED = MUSE?.metrics.find((m) => /exposed/i.test(m.label));
const ROBIO = getProject("ro-bio");
const REACH = ROBIO?.metrics.find((m) => /reach/i.test(m.label));
const TESTS = ROBIO?.metrics.find((m) => /tests/i.test(m.label));
const EE = getProject("earth-and-ethos");
const EE_FILES = EE?.metrics.find((m) => /model files/i.test(m.label));
const AR = getProject("arthra");
const AR_TESTS = AR?.metrics.find((m) => /tests/i.test(m.label));
const IT = getProject("ittige");
const IT_STAGES = IT?.metrics.find((m) => /stages/i.test(m.label));
const WL = getProject("wonderland");
const WL_PHOTOS = WL?.metrics.find((m) => /photos/i.test(m.label));

export function EverestExperience() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // (The altimeter goes once the last page slides in.)
  const ending = () =>
    (document.getElementById("contact")?.getBoundingClientRect().top ?? Infinity) <
    innerHeight * 0.9;
  const alti = useRef<HTMLParagraphElement>(null);
  const [phase, setPhase] = useState<Phase>("off");
  const [sound, setSound] = useState("off" as SoundState);
  const soundRef = useRef<EverestSound | null>(null);
  const [loaded, setLoaded] = useState(0);

  // Must run inside a tap, click or key press (or after one on this page): browsers' rule for sound.
  const startSound = useCallback(async () => {
    setSound("on");
    try {
      localStorage.setItem(SOUND_KEY, "on");
    } catch {
      /* Not available here: carry on without it. */
    }
    if (soundRef.current) return soundRef.current.setMuted(false);
    const { EverestSound } = await import("@/everest/sound");
    soundRef.current ??= new EverestSound();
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
  useEffect(() => {
    let remembered = false;
    try {
      remembered = localStorage.getItem(SOUND_KEY) === "on";
    } catch {
      /* Not available here: carry on without it. */
    }
    if (!remembered) return;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
      .userActivation;
    if (ua?.hasBeenActive) {
      void startSound();
      return;
    }
    setSound("waiting");
    const go = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".forest-sound")) return;
      off();
      void startSound();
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
      document.documentElement.classList.remove("forest-on");
      return;
    }
    // "forest-on" is the shared "a 3D world is running" flag (forest.css hides the outline under it).
    document.documentElement.classList.add("forest-on");
    setPhase("loading");
    let alive = true;
    let cleanup = () => {};

    (async () => {
      const [{ EverestStage }, { gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all(
        [
          import("@/everest/EverestStage"),
          import("gsap"),
          import("gsap/ScrollTrigger"),
          import("lenis"),
        ],
      );
      if (!alive || !canvas.current || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const pinned = new URLSearchParams(location.search).get("p");
      let lastFrame = performance.now();
      let height = -1;
      const stage = new EverestStage(canvas.current, {
        tier,
        onProgress: (f) => setLoaded(f),
        onFrame: (info, p) => {
          const now = performance.now();
          soundRef.current?.update(p, Math.min(0.1, (now - lastFrame) / 1000), info);
          // The altimeter shows the lens's own height in the air, and the ground's once we are down.
          const dt = Math.min(0.1, (now - lastFrame) / 1000);
          height =
            height < 0
              ? info.altitude
              : height + (info.altitude - height) * (1 - Math.exp(-dt * 9));
          if (Math.abs(info.altitude - height) < 1) height = info.altitude;
          const el = alti.current?.querySelector("b");
          const read = Math.round(height).toLocaleString("en-US");
          if (el && el.textContent !== read) el.textContent = read;
          if (alti.current) alti.current.dataset.on = p > 0.55 && !ending() ? "1" : "0";
          lastFrame = now;
        },
      });
      (window as unknown as { __everest: unknown }).__everest = stage;
      await stage.ready;
      if (!alive) return stage.dispose();

      const lenis = pinned ? null : new Lenis({ lerp: 0.09, smoothWheel: true });
      const tick = (t: number) => lenis?.raf(t * 1000);
      if (lenis) {
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }

      const c = (sel: string) => section.current!.querySelectorAll(sel);
      const mk = () => gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      // The opening: the title gathers as the summit falls away behind the ranges.
      const open = mk()
        .set({}, {}, 1)
        .to(c(".op-hint"), { autoAlpha: 0, y: -12, duration: 0.05 }, 0.04)
        .fromTo(
          c(".op-title .script-a"),
          { autoAlpha: 0, y: 30, filter: "blur(10px)" },
          { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.14 },
          0.4,
        )
        .fromTo(
          c(".op-title .script-b"),
          { autoAlpha: 0, y: 30, filter: "blur(10px)" },
          { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.14 },
          0.46,
        )
        .fromTo(c(".op-sub"), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.56);
      // Each chapter: the title, the lines one by one, the tag and the link; gone before the next.
      const chapters = Array.from({ length: CHAPTERS }, (_, i) => {
        const k = String(i + 1).padStart(2, "0");
        const t = mk().set({}, {}, 1);
        if (i === 0) t.to(c(".op-titlewrap"), { autoAlpha: 0, y: -30, duration: 0.12 }, 0.02);
        return t
          .fromTo(
            c(`.ch-${k} .ch-kicker, .ch-${k} .ch-title`),
            { autoAlpha: 0, y: 24 },
            { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
            0.4,
          )
          .fromTo(
            c(`.ch-${k} .ch-line`),
            { autoAlpha: 0, y: 18 },
            { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.07 },
            0.48,
          )
          .fromTo(
            c(`.ch-${k} .ch-tag, .ch-${k} .ch-link`),
            { autoAlpha: 0 },
            { autoAlpha: 1, duration: 0.06 },
            0.62,
          )
          .to(c(`.ch-${k}`), { autoAlpha: 0, duration: 0.05 }, 0.96);
      });
      const fin = mk()
        .set({}, {}, 1)
        .fromTo(c(".ch-night .ch-tag"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.3)
        .to(c(".ch-night .ch-tag"), { autoAlpha: 0, duration: 0.06 }, 0.54);

      const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
      // Key moments (V71, V86). The goose that turns out of the line (03): a hush, the lens onto it. The
      // gust on the pass (04). The spider's jump (05), slowed. The first lamps (09): a shimmer. The sun
      // (the finale): a swell.
      const moments = () => soundRef.current?.moments;
      const leaves = crossing(3.46, () => moments()?.hush(0.45, 1.5), 0.2);
      const gust = crossing(
        4.42,
        () => {
          moments()?.hush(0.35, 0.5);
          moments()?.play("whoosh", { gain: 0.5, delay: 0.35, rate: 0.7 });
        },
        0.2,
      );
      const jump = crossing(
        5.56,
        () => {
          stage.leap();
          stage.focus.start(3.4, 1.4);
          moments()?.hush(0.35, 1.4);
          slowUntil = performance.now() + 1700;
        },
        0.2,
      );
      const lamps = crossing(9.32, () => moments()?.play("shimmer", { gain: 0.4 }), 0.3);
      const sunrise = crossing(10.3, () => moments()?.play("swell", { gain: 0.5 }), 0.3);
      let slowUntil = 0;
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const pace = () => {
        // About a quarter of real time while the spider is in the air.
        const left = (slowUntil - performance.now()) / 1000;
        stage.timeScale = calm || left <= 0 ? 1 : left > 0.4 ? 0.28 : 1 - 0.72 * (left / 0.4);
      };
      gsap.ticker.add(pace);
      const drive = (g: number) => {
        leaves(g);
        gust(g);
        jump(g);
        lamps(g);
        sunrise(g);
        stage.setProgress(g);
        open.progress(clamp01(g));
        chapters.forEach((t, i) => t.progress(clamp01(g - 1 - i)));
        fin.progress(clamp01(g - FINALE_AT));
      };
      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => drive(progressAt(s.progress * (s.end - s.start), window.innerHeight)),
      });
      const w = window as unknown as { __everestDrive: unknown; __stage: unknown };
      w.__everestDrive = drive;
      w.__stage = stage;
      const g = pinned
        ? Number(pinned)
        : progressAt(trigger.progress * (trigger.end - trigger.start), window.innerHeight);
      if (pinned) trigger.disable();
      drive(g);
      stage.snap(g);
      stage.start();
      setPhase("on");
      requestAnimationFrame(() => ScrollTrigger.refresh());

      cleanup = () => {
        gsap.ticker.remove(pace);
        trigger.kill();
        open.kill();
        chapters.forEach((t) => t.kill());
        fin.kill();
        if (lenis) {
          gsap.ticker.remove(tick);
          lenis.destroy();
        }
        stage.dispose();
      };
    })().catch((e) => {
      console.error("everest failed, showing the static page", e);
      document.documentElement.classList.remove("forest-on");
      setPhase("off");
    });

    return () => {
      alive = false;
      cleanup();
      document.documentElement.classList.remove("forest-on");
    };
  }, []);

  return (
    <>
      <section
        ref={section}
        className="opening everest-climb"
        data-phase={phase}
        aria-hidden="true"
        style={{ height: `${sectionVh()}vh` }}
      >
        <div className="op-sticky">
          <canvas ref={canvas} className="op-canvas" />
          <div className={`op-loader ${phase === "on" ? "is-done" : ""}`}>
            <span className="op-loader-word">Over the mountains</span>
            <span className="op-loader-bar">
              <i style={{ transform: `scaleX(${loaded.toFixed(3)})` }} />
            </span>
          </div>
          <p className="op-hint">
            <span>Scroll</span>
            <i />
          </p>
          <div className="op-titlewrap">
            <h2 className="op-title">
              <span className="script-a">Abhishek's</span> <span className="script-b">World</span>
            </h2>
            <p className="op-sub">
              {PERSON.name} · aspiring machine learning engineer · {PERSON.city} · looking for{" "}
              {PERSON.seeking}
            </p>
          </div>

          <p ref={alti} className="alti" data-on="0">
            <span>Altitude</span> <b /> m
          </p>

          <div className="ch ch-01">
            <p className="ch-kicker">01 · The edge of the forest</p>
            <h2 className="ch-title">Where it starts</h2>
            <p className="ch-line">
              On the coast of <b>Mangaluru</b>, a boy grew up around keyboards.
            </p>
            <p className="ch-line">His father was a typist. Keys were normal from a young age.</p>
            <p className="ch-line">
              He loved <b>maths</b>. So he followed it.
            </p>
            <p className="ch-line">
              The road led to <b>{PERSON.city}</b>.
            </p>
            <p className="ch-tag">Himalayan tahr, with Kangtega and Thamserku behind</p>
          </div>

          <div className="ch ch-02">
            <p className="ch-kicker">02 · After dark</p>
            <h2 className="ch-title">The night shift</h2>
            <p className="ch-line">
              <b>10 PM.</b> The city sleeps. He doesn't.
            </p>
            <p className="ch-line">He likes music, but not while he works.</p>
            <p className="ch-line">
              {PERSON.degree}, {PERSON.university}.
            </p>
            <p className="ch-line">
              GPA <b>{PERSON.gpa}</b>.
            </p>
            <p className="ch-tag">A snow leopard keeping its distance, under Ama Dablam</p>
          </div>

          <div className="ch ch-03">
            <p className="ch-kicker">03 · Over the lakes</p>
            <h2 className="ch-title">Who leaves the trail</h2>
            <p className="ch-line">
              <b>Bluemind Solutions.</b> His AI &amp; ML internship capstone:
            </p>
            <p className="ch-line">
              the {CHURN?.title}. It finds the customers who are about to leave, and why.
            </p>
            <p className="ch-line">
              <b>{HELD_OUT_AUC}</b> ROC-AUC on held-out data. <b>{RECALL}</b> of churners caught.
            </p>
            <a
              className="ch-link"
              href="/projects/customer-churn-intelligence-system"
              tabIndex={-1}
            >
              Read the case study →
            </a>
            <p className="ch-tag">Flying with bar-headed geese above the Gokyo lakes</p>
          </div>

          <div className="ch ch-04">
            <p className="ch-kicker">04 · On the trail</p>
            <h2 className="ch-title">One voice, then many</h2>
            <p className="ch-line">
              <b>{MUSE?.title}.</b> {MUSE?.hook}
            </p>
            <p className="ch-line">
              <b>{VERIFIED?.value}</b> {VERIFIED?.label}. <b>{EXPOSED?.value}</b> {EXPOSED?.label}.
            </p>
            <a className="ch-link" href="/projects/muse-students-voice" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">A yak caravan below the great wall of Lhotse</p>
          </div>

          <div className="ch ch-05">
            <p className="ch-kicker">05 · Warm rock</p>
            <h2 className="ch-title">Sense, decide, act</h2>
            <p className="ch-line">
              <b>{ROBIO?.title}.</b> {ROBIO?.hook}
            </p>
            <p className="ch-line">
              Its arm reaches on a <b>{REACH?.value}</b> curve, a smooth start and a smooth stop.
            </p>
            <p className="ch-line">
              <b>{TESTS?.value}</b> {TESTS?.label}.
            </p>
            <a className="ch-link" href="/projects/ro-bio" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">A jumping spider on a sunlit stone, Everest behind</p>
          </div>

          <div className="ch ch-06">
            <p className="ch-kicker">06 · Base camp</p>
            <h2 className="ch-title">A house you walk into</h2>
            <p className="ch-line">
              <b>{EE?.title}.</b> {EE?.hook}
            </p>
            <p className="ch-line">
              <b>{EE_FILES?.value}</b> {EE_FILES?.label}.
            </p>
            <a className="ch-link" href="/projects/earth-and-ethos" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">A lit tent below the Khumbu Icefall</p>
          </div>

          <div className="ch ch-07">
            <p className="ch-kicker">07 · Inside the ice</p>
            <h2 className="ch-title">Nothing hidden</h2>
            <p className="ch-line">
              <b>{AR?.title}.</b> {AR?.hook}
            </p>
            <p className="ch-line">
              <b>{AR_TESTS?.value}</b> {AR_TESTS?.label}.
            </p>
            <a className="ch-link" href="/projects/arthra" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">Glacier ice in the Khumbu Icefall</p>
          </div>

          <div className="ch ch-08">
            <p className="ch-kicker">08 · On the ridge</p>
            <h2 className="ch-title">Built from what&apos;s around</h2>
            <p className="ch-line">
              <b>{IT?.title}</b> is Kannada for brick. {IT?.hook}
            </p>
            <p className="ch-line">
              <b>{IT_STAGES?.value}</b> {IT_STAGES?.label}, all drawn in code.
            </p>
            <a className="ch-link" href="/projects/ittige" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">A cornice, built by the wind out of snow</p>
          </div>

          <div className="ch ch-09">
            <p className="ch-kicker">09 · Before dawn</p>
            <h2 className="ch-title">The first lights</h2>
            <p className="ch-line">
              <b>{WL?.title}.</b> {WL?.hook}
            </p>
            <p className="ch-line">
              <b>{WL_PHOTOS?.value}</b> {WL_PHOTOS?.label}, and one candle. Up here, the climbers
              carry their own.
            </p>
            <a className="ch-link" href="/projects/wonderland" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">Climbers' headlamps on the way to the summit</p>
          </div>

          <div className="ch ch-night" aria-hidden="true">
            <p className="ch-tag">Sunrise from the top of the world</p>
          </div>
        </div>
      </section>
      <button
        type="button"
        className="forest-sound"
        data-on={phase === "on" ? "1" : "0"}
        data-state={sound}
        aria-pressed={sound === "on"}
        aria-label={sound === "on" ? "Mute sound" : "Turn sound on"}
        title={
          sound === "on" ? "Mute" : sound === "waiting" ? "Sound starts when you tap" : "Sound on"
        }
        onClick={sound === "on" ? stopSound : () => void startSound()}
      >
        <SpeakerIcon on={sound === "on"} />
      </button>
    </>
  );
}
