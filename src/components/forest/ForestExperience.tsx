/**
 * The WebGL rainforest on the homepage (v3). GSAP ScrollTrigger maps the scroll through the
 * opening section to 0..1; ForestStage eases towards it and renders. Captions are real DOM text
 * animated by the same scroll (aria-hidden: ForestStory.tsx holds the same words for readers).
 *
 * Debug / screenshots: ?p=0.42 pins the opening at that progress; ?tier=lite|static forces a tier.
 */
import { pickTier } from "@/lib/tier";
import { useCallback, useEffect, useRef, useState } from "react";
import { SpeakerIcon } from "@/components/site/Chrome";
import type { ForestSound } from "@/forest/sound";
import { PERSON, QUICK_FACTS } from "@/lib/facts";
import { getProject } from "@/lib/projects";
import { FINALE_AT, progressAt, sectionVh } from "@/forest/layout";
import { crossing, within } from "@/lib/moments";

type Phase = "off" | "loading" | "on";
type SoundState = "off" | "waiting" | "on";
/** Shared with the cosmos: sound turned on there stays on in the worlds. */
const SOUND_KEY = "aw-sound";

// Chapter 03's facts, read from the sources (no number is written here by hand).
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

export function ForestExperience() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frogTag = useRef<HTMLDivElement>(null);
  const strayTag = useRef<HTMLDivElement>(null);
  const slowTag = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState("off" as SoundState);
  const soundRef = useRef<ForestSound | null>(null);
  const [phase, setPhase] = useState<Phase>("off");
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
    const { ForestSound } = await import("@/forest/sound");
    soundRef.current ??= new ForestSound();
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
    // Arriving from the cosmos (same page session): the visitor has already tapped, so start now.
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
    document.documentElement.classList.add("forest-on");
    setPhase("loading");
    let alive = true;
    let cleanup = () => {};

    (async () => {
      const [{ ForestStage }, { gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
        import("@/forest/ForestStage"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("lenis"),
      ]);
      if (!alive || !canvas.current || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const pinned = new URLSearchParams(location.search).get("p");
      let lastFrame = performance.now();

      const stage = new ForestStage(canvas.current, {
        tier,
        onProgress: (f) => setLoaded(f),
        onFrame: (info, p) => {
          const now = performance.now();
          soundRef.current?.update(p, Math.min(0.1, (now - lastFrame) / 1000), info);
          lastFrame = now;
          const st = strayTag.current;
          if (st) {
            const v = info.stray?.visible ?? false;
            st.style.setProperty("--x", `${((info.stray?.x ?? 0) * 100).toFixed(2)}%`);
            st.style.setProperty("--y", `${((info.stray?.y ?? 0) * 100).toFixed(2)}%`);
            st.style.setProperty("--xv", `${((info.stray?.x ?? 0) * 100).toFixed(2)}vw`);
            st.style.setProperty("--yv", `${((info.stray?.y ?? 0) * 100).toFixed(2)}vh`);
            st.dataset.on = v ? "1" : "0";
          }
          const sl = slowTag.current;
          if (sl) sl.dataset.on = (info.slow ?? 0) > 0.5 ? "1" : "0";
          const el = frogTag.current;
          if (!el) return;
          el.style.setProperty("--x", `${(info.frog.x * 100).toFixed(2)}%`);
          el.style.setProperty("--y", `${(info.frog.y * 100).toFixed(2)}%`);
        },
      });
      (window as unknown as { __forest: unknown }).__forest = stage;
      await stage.ready;
      if (!alive) return stage.dispose();

      // Smooth scrolling (Lenis) drives ScrollTrigger from GSAP's ticker: one clock for everything.
      const lenis = pinned ? null : new Lenis({ lerp: 0.09, smoothWheel: true });
      const tick = (t: number) => lenis?.raf(t * 1000);
      if (lenis) {
        lenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }

      // Captions: one paused timeline per part, driven by the same global progress as the stage.
      const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch1 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch2 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch3 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch4 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch5 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch6 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch7 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch8 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const ch9 = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      const fin = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
      // Key moment (V71): the frog's leap, already in slow motion (p .2 to .3, opening.ts). The forest
      // hushes as it takes off and stays muffled through the leap; as it lands, close to the camera, a
      // single drop sounds and the lens opens onto it.
      const leap = crossing(0.2, () => soundRef.current?.moments.hush(0.35, 2.2), 0.08);
      const landing = crossing(
        0.3,
        () => {
          soundRef.current?.moments.play("drop", { gain: 0.9, rate: 0.85 });
          stage.focus.start(2.0, 1.8);
        },
        0.08,
      );
      // Weather (V71): distant lightning over the forest at dusk (09); its thunder arrives ~3 s later.
      const storm = crossing(
        9.65,
        () => {
          stage.lightning.start();
          soundRef.current?.moments.play("thunder", { delay: 2.8, gain: 0.85 });
        },
        0.3,
      );
      const drive = (g: number) => {
        leap(g);
        landing(g);
        storm(g);
        soundRef.current?.moments.setSlow(within(g, 0.2, 0.3));
        stage.setProgress(g);
        tl.progress(Math.min(1, Math.max(0, g)));
        ch1.progress(Math.min(1, Math.max(0, g - 1)));
        ch2.progress(Math.min(1, Math.max(0, g - 2)));
        ch3.progress(Math.min(1, Math.max(0, g - 3)));
        ch4.progress(Math.min(1, Math.max(0, g - 4)));
        ch5.progress(Math.min(1, Math.max(0, g - 5)));
        ch6.progress(Math.min(1, Math.max(0, g - 6)));
        ch7.progress(Math.min(1, Math.max(0, g - 7)));
        ch8.progress(Math.min(1, Math.max(0, g - 8)));
        ch9.progress(Math.min(1, Math.max(0, g - 9)));
        fin.progress(Math.min(1, Math.max(0, g - FINALE_AT)));
      };
      const trigger = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (s) => drive(progressAt(s.progress * (s.end - s.start), window.innerHeight)),
      });
      const q = (s: string) => section.current!.querySelectorAll(s);
      tl.set({}, {}, 1)
        .to(q(".op-hint"), { autoAlpha: 0, y: -12, duration: 0.05 }, 0.04)
        .fromTo(q(".op-frog"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, 0.36)
        .to(q(".op-frog"), { autoAlpha: 0, duration: 0.05 }, 0.5)
        .fromTo(
          q(".op-title .script-a"),
          { autoAlpha: 0, y: 30, filter: "blur(10px)" },
          { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.12 },
          0.74,
        )
        .fromTo(
          q(".op-title .script-b"),
          { autoAlpha: 0, y: 30, filter: "blur(10px)" },
          { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.12 },
          0.79,
        )
        .fromTo(
          q(".op-sub"),
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.08 },
          0.86,
        );

      // 01 · the canopy: the title leaves, the chapter's lines arrive one by one, then leave.
      const c = (sel: string) => section.current!.querySelectorAll(sel);
      ch1
        .set({}, {}, 1)
        .to(c(".op-titlewrap"), { autoAlpha: 0, y: -30, duration: 0.12 }, 0.02)
        .fromTo(
          c(".ch-01 .ch-kicker, .ch-01 .ch-title"),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
          0.58,
        )
        .fromTo(
          c(".ch-01 .ch-line"),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.05 },
          0.66,
        )
        .fromTo(c(".ch-01 .ch-tag"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.62)
        .to(c(".ch-01"), { autoAlpha: 0, duration: 0.05 }, 0.96);

      // 02 · the understory.
      ch2
        .set({}, {}, 1)
        .fromTo(
          c(".ch-02 .ch-kicker, .ch-02 .ch-title"),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
          0.62,
        )
        .fromTo(
          c(".ch-02 .ch-line"),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.05 },
          0.7,
        )
        .fromTo(c(".ch-02 .ch-tag"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.66)
        .to(c(".ch-02"), { autoAlpha: 0, duration: 0.05 }, 0.96);

      // 03 · the forest floor.
      ch3
        .set({}, {}, 1)
        .fromTo(
          c(".ch-03 .ch-kicker, .ch-03 .ch-title"),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
          0.42,
        )
        .fromTo(
          c(".ch-03 .ch-line"),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.05 },
          0.5,
        )
        .fromTo(
          c(".ch-03 .ch-tag, .ch-03 .ch-link"),
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.06 },
          0.66,
        )
        .to(c(".ch-03"), { autoAlpha: 0, duration: 0.05 }, 0.96);

      // 04 · the chorus.
      ch4
        .set({}, {}, 1)
        .fromTo(
          c(".ch-04 .ch-kicker, .ch-04 .ch-title"),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
          0.34,
        )
        .fromTo(
          c(".ch-04 .ch-line"),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.08 },
          0.42,
        )
        .fromTo(
          c(".ch-04 .ch-tag, .ch-04 .ch-link"),
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.06 },
          0.7,
        )
        .to(c(".ch-04"), { autoAlpha: 0, duration: 0.05 }, 0.96);

      // 05 · the flower.
      ch5
        .set({}, {}, 1)
        .fromTo(
          c(".ch-05 .ch-kicker, .ch-05 .ch-title"),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
          0.3,
        )
        .fromTo(
          c(".ch-05 .ch-line"),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.08 },
          0.38,
        )
        .fromTo(
          c(".ch-05 .ch-tag, .ch-05 .ch-link"),
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.06 },
          0.62,
        )
        .to(c(".ch-05"), { autoAlpha: 0, duration: 0.05 }, 0.96);

      // 06 · the hollow.
      ch6
        .set({}, {}, 1)
        .fromTo(
          c(".ch-06 .ch-kicker, .ch-06 .ch-title"),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
          0.3,
        )
        .fromTo(
          c(".ch-06 .ch-line"),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.08 },
          0.38,
        )
        .fromTo(
          c(".ch-06 .ch-tag, .ch-06 .ch-link"),
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.06 },
          0.6,
        )
        .to(c(".ch-06"), { autoAlpha: 0, duration: 0.05 }, 0.96);

      // 07–09: the same rhythm as 06 (title, lines, then the tag and the link; gone before the next).
      for (const [t, k] of [
        [ch7, "07"],
        [ch8, "08"],
        [ch9, "09"],
      ] as const) {
        t.set({}, {}, 1)
          .fromTo(
            c(`.ch-${k} .ch-kicker, .ch-${k} .ch-title`),
            { autoAlpha: 0, y: 24 },
            { autoAlpha: 1, y: 0, duration: 0.08, stagger: 0.03 },
            0.3,
          )
          .fromTo(
            c(`.ch-${k} .ch-line`),
            { autoAlpha: 0, y: 18 },
            { autoAlpha: 1, y: 0, duration: 0.07, stagger: 0.08 },
            0.38,
          )
          .fromTo(
            c(`.ch-${k} .ch-tag, .ch-${k} .ch-link`),
            { autoAlpha: 0 },
            { autoAlpha: 1, duration: 0.06 },
            0.6,
          )
          .to(c(`.ch-${k}`), { autoAlpha: 0, duration: 0.05 }, 0.96);
      }

      // The finale: a tag at the river while night falls; then "Let's build" rises over it (CSS).
      fin
        .set({}, {}, 1)
        .fromTo(c(".ch-river .ch-tag"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.3)
        .to(c(".ch-river .ch-tag"), { autoAlpha: 0, duration: 0.06 }, 0.54);

      const w = window as unknown as {
        __forestCaptions: unknown;
        __forestDrive: unknown;
        __stage: unknown;
      };
      w.__stage = stage;
      w.__forestCaptions = tl;
      w.__forestDrive = drive;
      if (pinned) {
        const p = Number(pinned);
        trigger.disable();
        drive(p);
        stage.snap(p);
      } else {
        const g = progressAt(trigger.progress * (trigger.end - trigger.start), window.innerHeight);
        drive(g);
        stage.snap(g);
      }
      stage.start();
      setPhase("on");

      cleanup = () => {
        trigger.kill();
        tl.kill();
        ch1.kill();
        ch2.kill();
        ch3.kill();
        ch4.kill();
        ch5.kill();
        ch6.kill();
        ch7.kill();
        ch8.kill();
        ch9.kill();
        fin.kill();
        if (lenis) {
          gsap.ticker.remove(tick);
          lenis.destroy();
        }
        stage.dispose();
      };
    })().catch((e) => {
      console.error("forest failed, showing the static page", e);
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
        className="opening"
        data-phase={phase}
        aria-hidden="true"
        style={{ height: `${sectionVh()}vh` }}
      >
        <div className="op-sticky">
          <canvas ref={canvas} className="op-canvas" />
          <div className={`op-loader ${phase === "on" ? "is-done" : ""}`}>
            <span className="op-loader-word">Entering the forest</span>
            <span className="op-loader-bar">
              <i style={{ transform: `scaleX(${loaded.toFixed(3)})` }} />
            </span>
          </div>
          <p className="op-hint">
            <span>Scroll</span>
            <i />
          </p>
          <div ref={frogTag} className="op-frog">
            <span className="op-frog-line" />
            <span className="op-frog-text">
              <b>Blue poison-dart frog</b>
              <em>Dendrobates tinctorius “azureus”</em>
            </span>
          </div>
          <div className="op-titlewrap">
            <h2 className="op-title">
              <span className="script-a">Abhishek's</span> <span className="script-b">World</span>
            </h2>
            <p className="op-sub">
              {PERSON.name} · aspiring machine learning engineer · {PERSON.city} · looking for{" "}
              {PERSON.seeking}
            </p>
          </div>
          <div className="ch ch-01">
            <p className="ch-kicker">01 · The canopy</p>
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
            <p className="ch-tag">Blue morpho butterflies, 40 m up in the kapok's crown</p>
          </div>
          <div className="ch ch-02">
            <p className="ch-kicker">02 · The understory</p>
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
            <p className="ch-tag">A big snake wound round a dead limb, 9 m up</p>
          </div>
          <div className="ch ch-03">
            <p className="ch-kicker">03 · The forest floor</p>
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
            <p className="ch-tag">Leaf-cutter ants carrying leaves home</p>
            <a
              className="ch-link"
              href="/projects/customer-churn-intelligence-system"
              tabIndex={-1}
            >
              Read the case study →
            </a>
          </div>
          <div className="ch ch-04">
            <p className="ch-kicker">04 · The chorus</p>
            <h2 className="ch-title">One voice, then many</h2>
            <p className="ch-line">
              <b>{MUSE?.title}.</b> {MUSE?.hook}
            </p>
            <p className="ch-line">
              <b>{VERIFIED?.value}</b> {VERIFIED?.label}. <b>{EXPOSED?.value}</b> {EXPOSED?.label}.
            </p>
            <p className="ch-tag">Tree frogs calling, one after another</p>
            <a className="ch-link" href="/projects/muse-students-voice" tabIndex={-1}>
              Read the case study →
            </a>
          </div>
          <div className="ch ch-05">
            <p className="ch-kicker">05 · The flower</p>
            <h2 className="ch-title">Sense, decide, act</h2>
            <p className="ch-line">
              <b>{ROBIO?.title}.</b> {ROBIO?.hook}
            </p>
            <p className="ch-line">
              Its arm reaches on a <b>{REACH?.value}</b> curve, a smooth start and a smooth stop:
              the way a hummingbird comes in to a flower.
            </p>
            <p className="ch-line">
              <b>{TESTS?.value}</b> {TESTS?.label}.
            </p>
            <p className="ch-tag">A hummingbird feeding at a heliconia</p>
            <a className="ch-link" href="/projects/ro-bio" tabIndex={-1}>
              Read the case study →
            </a>
          </div>
          <div className="ch ch-06">
            <p className="ch-kicker">06 · The hollow</p>
            <h2 className="ch-title">A house you walk into</h2>
            <p className="ch-line">
              <b>{EE?.title}.</b> {EE?.hook}
            </p>
            <p className="ch-line">
              <b>{EE_FILES?.value}</b> {EE_FILES?.label}. This fig is drawn the same way: root by
              root, in code.
            </p>
            <p className="ch-tag">Bats roosting in a strangler fig&apos;s hollow</p>
            <a className="ch-link" href="/projects/earth-and-ethos" tabIndex={-1}>
              Read the case study →
            </a>
          </div>
          <div className="ch ch-07">
            <p className="ch-kicker">07 · The sunbeam</p>
            <h2 className="ch-title">Nothing hidden</h2>
            <p className="ch-line">
              <b>{AR?.title}.</b> {AR?.hook}
            </p>
            <p className="ch-line">
              <b>{AR_TESTS?.value}</b> {AR_TESTS?.label}. Books you can see straight through, like
              these wings.
            </p>
            <p className="ch-tag">Clearwing butterflies gathering in a shaft of sun</p>
            <a className="ch-link" href="/projects/arthra" tabIndex={-1}>
              Read the case study →
            </a>
          </div>
          <div className="ch ch-08">
            <p className="ch-kicker">08 · The nest</p>
            <h2 className="ch-title">Built from what&apos;s around</h2>
            <p className="ch-line">
              <b>{IT?.title}</b> is Kannada for brick. {IT?.hook}
            </p>
            <p className="ch-line">
              Termites made this nest from chewed wood, a mouthful at a time.{" "}
              <b>{IT_STAGES?.value}</b> {IT_STAGES?.label}, all drawn in code.
            </p>
            <p className="ch-tag">A termite nest on the trunk of a giant kapok</p>
            <a className="ch-link" href="/projects/ittige" tabIndex={-1}>
              Read the case study →
            </a>
          </div>
          <div className="ch ch-09">
            <p className="ch-kicker">09 · Dusk</p>
            <h2 className="ch-title">The first lights</h2>
            <p className="ch-line">
              <b>{WL?.title}.</b> {WL?.hook}
            </p>
            <p className="ch-line">
              <b>{WL_PHOTOS?.value}</b> {WL_PHOTOS?.label}, and one candle. Out here, the lights
              come on by themselves.
            </p>
            <p className="ch-tag">Fireflies lighting up at dusk by a forest waterfall</p>
            <a className="ch-link" href="/projects/wonderland" tabIndex={-1}>
              Read the case study →
            </a>
          </div>
          <div className="ch ch-river" aria-hidden="true">
            <p className="ch-tag">Fireflies over a forest stream at night</p>
          </div>
          <div ref={slowTag} className="slow-tag" data-on="0" aria-hidden="true">
            <span className="slow-dot" />
            Slowed down
          </div>
          <div ref={strayTag} className="stray-tag" data-on="0">
            <span className="op-frog-line" />
            <span className="op-frog-text">
              <b>Leaving the trail</b>
              <em>Atta, a leaf-cutter ant</em>
            </span>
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
