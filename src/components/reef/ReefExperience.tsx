/**
 * The WebGL reef (V83): one dive on the Great Barrier Reef, from the sunny surface to the night the
 * corals spawn. Same story as the other worlds. GSAP ScrollTrigger maps the scroll to the global
 * progress g; ReefStage eases towards it. Captions are real DOM text (aria-hidden: the same words are
 * in ReefStory.tsx for readers and crawlers).
 *
 * Debug / screenshots: ?p=5.5 pins the dive at that progress; ?tier=lite|static forces a tier.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { SpeakerIcon } from "@/components/site/Chrome";
import type { ReefSound } from "@/reef/sound";
import { pickTier } from "@/lib/tier";
import { PERSON, QUICK_FACTS } from "@/lib/facts";
import { getProject } from "@/lib/projects";
import { CHAPTERS, FINALE_AT, progressAt, sectionVh } from "@/reef/layout";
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

export function ReefExperience() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // (The gauge goes once the last page slides in.)
  const ending = () =>
    (document.getElementById("contact")?.getBoundingClientRect().top ?? Infinity) <
    innerHeight * 0.9;
  const gauge = useRef<HTMLParagraphElement>(null);
  const [phase, setPhase] = useState<Phase>("off");
  const [sound, setSound] = useState("off" as SoundState);
  const soundRef = useRef<ReefSound | null>(null);
  const [loaded, setLoaded] = useState(0);

  // Must run inside a tap, click or key press (or after one on this page): browsers' rule for sound.
  const startSound = useCallback(async () => {
    setSound("on");
    try {
      localStorage.setItem(SOUND_KEY, "on");
    } catch {}
    if (soundRef.current) return soundRef.current.setMuted(false);
    const { ReefSound } = await import("@/reef/sound");
    soundRef.current ??= new ReefSound();
  }, []);
  const stopSound = useCallback(() => {
    soundRef.current?.setMuted(true);
    setSound("off");
    try {
      localStorage.setItem(SOUND_KEY, "off");
    } catch {}
  }, []);
  useEffect(() => {
    let remembered = false;
    try {
      remembered = localStorage.getItem(SOUND_KEY) === "on";
    } catch {}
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
      const [{ ReefStage }, { gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
        import("@/reef/ReefStage"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("lenis"),
      ]);
      if (!alive || !canvas.current || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const pinned = new URLSearchParams(location.search).get("p");
      let lastFrame = performance.now();
      const stage = new ReefStage(canvas.current, {
        tier,
        onProgress: (f) => setLoaded(f),
        onFrame: (info, p) => {
          const now = performance.now();
          soundRef.current?.update(p, Math.min(0.1, (now - lastFrame) / 1000), info);
          // The depth gauge comes on once the lens is under.
          const el = gauge.current;
          if (el) {
            const read = String(Math.max(0, Math.round(info.depth)));
            const b = el.querySelector("b");
            if (b && b.textContent !== read) b.textContent = read;
            el.dataset.on = p > 1.1 && !ending() ? "1" : "0";
          }
          lastFrame = now;
        },
      });
      (window as unknown as { __reef: unknown }).__reef = stage;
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
      // The opening: the title gathers while the lens sits at the waterline.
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
      // Key moments (V71, V84). Going under: the sea closes over the lens. Leaving the school (03): a
      // hush, the lens onto the one fish. The mantis shrimp's blow (05): its crack, in slow motion. The
      // first plankton (09) and the corals letting go (the finale): a shimmer.
      const moments = () => soundRef.current?.moments;
      const under = crossing(0.72, () => moments()?.play("plunge", { gain: 0.8 }), 0.2);
      const leaves = crossing(
        3.42,
        () => {
          moments()?.hush(0.45, 1.6);
          stage.focus.start(2.6, 2.0);
        },
        0.2,
      );
      const blow = crossing(
        5.56,
        () => {
          stage.strike();
          moments()?.hush(0.3, 1.5);
          moments()?.play("strike", { gain: 1 });
          slowUntil = performance.now() + 1500;
        },
        0.2,
      );
      const lights = crossing(9.36, () => moments()?.play("shimmer", { gain: 0.45 }), 0.3);
      const night = crossing(
        10.12,
        () => {
          moments()?.hush(0.5, 1.8);
          moments()?.play("shimmer", { gain: 0.7, delay: 0.3, rate: 0.7 });
        },
        0.3,
      );
      let slowUntil = 0;
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const pace = () => {
        // About a twentieth of real time while the clubs swing, then back over half a second.
        const left = (slowUntil - performance.now()) / 1000;
        stage.timeScale = calm || left <= 0 ? 1 : left > 0.6 ? 0.06 : 1 - 0.94 * (left / 0.6);
      };
      gsap.ticker.add(pace);
      const drive = (g: number) => {
        under(g);
        leaves(g);
        blow(g);
        lights(g);
        night(g);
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
      const w = window as unknown as { __reefDrive: unknown; __stage: unknown };
      w.__reefDrive = drive;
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
      console.error("reef failed, showing the static page", e);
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
        className="opening reef-dive"
        data-phase={phase}
        aria-hidden="true"
        style={{ height: `${sectionVh()}vh` }}
      >
        <div className="op-sticky">
          <canvas ref={canvas} className="op-canvas" />
          <div className={`op-loader ${phase === "on" ? "is-done" : ""}`}>
            <span className="op-loader-word">At the surface</span>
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

          <p ref={gauge} className="alti alti-depth" data-on="0">
            <span>Depth</span> <b /> m
          </p>

          <div className="ch ch-01">
            <p className="ch-kicker">01 · Under the surface</p>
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
            <p className="ch-tag">A flatback turtle gliding down after a breath</p>
          </div>

          <div className="ch ch-02">
            <p className="ch-kicker">02 · Under a ledge</p>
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
            <p className="ch-tag">A coral rock lobster under a table coral, waiting for dark</p>
          </div>

          <div className="ch ch-03">
            <p className="ch-kicker">03 · Open water</p>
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
            <p className="ch-tag">Bigeye trevally turning in a school, a manta ray above</p>
          </div>

          <div className="ch ch-04">
            <p className="ch-kicker">04 · A coral, up close</p>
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
            <p className="ch-tag">Coral polyps opening to feed</p>
          </div>

          <div className="ch ch-05">
            <p className="ch-kicker">05 · A burrow in the sand</p>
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
            <p className="ch-tag">A peacock mantis shrimp at its burrow</p>
          </div>

          <div className="ch ch-06">
            <p className="ch-kicker">06 · The anemone</p>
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
            <p className="ch-tag">Anemonefish at home in their anemone</p>
          </div>

          <div className="ch ch-07">
            <p className="ch-kicker">07 · Clear water</p>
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
            <p className="ch-tag">Moon jellyfish, and a humpback whale going by</p>
          </div>

          <div className="ch ch-08">
            <p className="ch-kicker">08 · What people leave</p>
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
            <p className="ch-tag">
              A decorator crab among bottles. The wreck is a scan of a real one in Canada
            </p>
          </div>

          <div className="ch ch-09">
            <p className="ch-kicker">09 · Where the day ends</p>
            <h2 className="ch-title">The first lights</h2>
            <p className="ch-line">
              <b>{WL?.title}.</b> {WL?.hook}
            </p>
            <p className="ch-line">
              <b>{WL_PHOTOS?.value}</b> {WL_PHOTOS?.label}, and one candle. Down here, the animals
              bring their own.
            </p>
            <a className="ch-link" href="/projects/wonderland" tabIndex={-1}>
              Read the case study →
            </a>
            <p className="ch-tag">An anglerfish, and the lamp it hunts with</p>
          </div>

          <div className="ch ch-night" aria-hidden="true">
            <p className="ch-tag">The night the corals spawn</p>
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
