/**
 * Key moments (V71), in place of the impact frames: shot the way a nature film shoots them.
 * - Hush: the world's sound dips for a beat and one clear real recording plays (MomentAudio).
 * - Focus: the lens opens up for a moment, so the subject stands out and the background melts (FocusPull).
 * - Slow motion: the scene's clock slows and its sound muffles while the moment happens (setSlow).
 * - Cinema bars: wide-screen bars slide in for the biggest moments, the Big Bang and the dive (cinemaBars).
 * All of it is skipped or made instant under prefers-reduced-motion; sound only plays when it is on.
 * The recordings are CC0 from Freesound (public/audio/moments, credited on /credits).
 */

/** Fire once each time progress passes `at` going forwards; re-arms after it goes back below at − rearm. */
export function crossing(at: number, fire: () => void, rearm = 0.25) {
  let armed = true;
  let last = -Infinity;
  return (p: number) => {
    if (armed && last < at && p >= at && p - last < 0.5) {
      armed = false;
      fire();
    } else if (!armed && p < at - rearm) armed = true;
    last = p;
  };
}

export const MOMENT_SOUNDS = {
  boom: "/audio/moments/boom.mp3",
  whoosh: "/audio/moments/whoosh.mp3",
  camel: "/audio/moments/camel.mp3",
  thunder: "/audio/moments/thunder.mp3",
  swell: "/audio/moments/swell.mp3",
  shimmer: "/audio/moments/shimmer.mp3",
  drop: "/audio/moments/drop.mp3",
  sand: "/audio/sahara/sand-flow.mp3",
  plunge: "/audio/moments/plunge.mp3",
  strike: "/audio/moments/strike.mp3",
} as const;
export type MomentSound = keyof typeof MOMENT_SOUNDS;

/**
 * A world's sound engine routes its ambience and music through `bus` (a gain, then a low-pass) into its
 * limiter; the one-shots skip the bus, so a hush dips the world and leaves the moment's sound clear.
 */
export class MomentAudio {
  readonly bus: GainNode;
  private lp: BiquadFilterNode;
  private buffers = new Map<MomentSound, AudioBuffer>();
  private slow = 0;

  constructor(
    private ctx: BaseAudioContext,
    private out: AudioNode,
    names: MomentSound[] = [],
  ) {
    this.bus = ctx.createGain();
    this.lp = ctx.createBiquadFilter();
    this.lp.type = "lowpass";
    this.lp.frequency.value = 20000;
    this.lp.Q.value = 0.5;
    this.bus.connect(this.lp).connect(out);
    if (typeof AudioContext !== "undefined" && ctx instanceof AudioContext) {
      for (const n of names) {
        fetch(MOMENT_SOUNDS[n])
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => this.buffers.set(n, b))
          .catch(() => {});
      }
    }
  }

  /** Offline renders hand in decoded buffers. */
  setBuffer(n: MomentSound, b: AudioBuffer) {
    this.buffers.set(n, b);
  }

  /** The world's sound dips to `depth` for `hold` seconds, then comes back over about a second. */
  hush(depth = 0.3, hold = 1.2) {
    const g = this.bus.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(depth, t + 0.25);
    g.setValueAtTime(depth, t + 0.25 + hold);
    g.linearRampToValueAtTime(1, t + 0.25 + hold + 1.1);
  }

  /** Play a recording once: gain, delay (s), playback rate (below 1 is slower and lower). */
  play(
    n: MomentSound,
    o: { gain?: number; delay?: number; rate?: number; fadeAfter?: number } = {},
  ) {
    const b = this.buffers.get(n);
    if (!b) return;
    const t = this.ctx.currentTime + (o.delay ?? 0);
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = o.rate ?? 1;
    const g = this.ctx.createGain();
    g.gain.value = o.gain ?? 1;
    if (o.fadeAfter !== undefined) {
      g.gain.setValueAtTime(o.gain ?? 1, t + o.fadeAfter);
      g.gain.linearRampToValueAtTime(0, t + o.fadeAfter + 0.8);
    }
    s.connect(g).connect(this.out);
    s.start(t);
  }

  /** Slow motion, 0..1: the world's sound muffles (as if heard under water) and drops a little. */
  setSlow(x: number) {
    if (Math.abs(x - this.slow) < 0.01) return;
    this.slow = x;
    const t = this.ctx.currentTime;
    this.lp.frequency.setTargetAtTime(20000 * Math.pow(650 / 20000, x), t, 0.08);
  }
}

/**
 * The focus pull: for a moment the aperture opens (f-number down to `fNumber`), so only the subject,
 * already in focus in each shot, stays sharp. In 0.4 s, held, out in 1 s.
 */
export class FocusPull {
  private t0 = -1;
  private hold = 0;
  private target = 1.8;

  start(fNumber = 1.8, hold = 1.4) {
    if (reducedMotion()) return;
    this.t0 = performance.now();
    this.hold = hold;
    this.target = fNumber;
  }

  apply(lens: { fNumber: number }) {
    if (this.t0 < 0) return;
    const s = (performance.now() - this.t0) / 1000;
    const k =
      s < 0.4 ? ease(s / 0.4) : s < 0.4 + this.hold ? 1 : 1 - ease((s - 0.4 - this.hold) / 1);
    if (s > 0.4 + this.hold + 1) {
      this.t0 = -1;
      return;
    }
    lens.fNumber = lens.fNumber + (Math.min(lens.fNumber, this.target) - lens.fNumber) * k;
  }
}

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

function reducedMotion() {
  return (
    typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** How deep into a window [from, to] of progress p is, with soft edges (0 outside, 1 inside). */
export function within(p: number, from: number, to: number, edge = 0.02) {
  return ease((p - from + edge) / (2 * edge)) * (1 - ease((p - to + edge) / (2 * edge)));
}

/** Wide-screen bars slide in, hold, and slide out (about 2.4 s in all). */
export function cinemaBars(hold = 1.6) {
  if (typeof document === "undefined" || reducedMotion()) return;
  if (document.querySelector(".cinema-bars")) return;
  const el = document.createElement("div");
  el.className = "cinema-bars";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = "<i></i><i></i>";
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("is-on"));
  setTimeout(() => el.classList.remove("is-on"), 450 + hold * 1000);
  setTimeout(() => el.remove(), 450 + hold * 1000 + 900);
}

/**
 * Distant lightning (V71): a real flash flickers with its return strokes, here three in 0.7 s, the
 * second the brightest. value() is read each frame (0..1). Its thunder comes about 3 s later (1 km).
 */
export class Lightning {
  private t0 = -1;
  start() {
    if (reducedMotion()) return;
    this.t0 = performance.now();
  }
  value() {
    if (this.t0 < 0) return 0;
    const s = (performance.now() - this.t0) / 1000;
    if (s > 1.2) {
      this.t0 = -1;
      return 0;
    }
    const pulse = (at: number, peak: number, len: number) =>
      s < at ? 0 : peak * Math.exp(-(s - at) / len);
    return Math.min(1, pulse(0, 0.55, 0.05) + pulse(0.18, 1, 0.08) + pulse(0.52, 0.4, 0.12));
  }
}
