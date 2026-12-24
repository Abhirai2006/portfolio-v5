/**
 * Sound of the dive (V98). Music leads: "Reverie" by Scott Buckley (CC BY 4.0). Under it, real sea:
 *
 *   shore     small waves (CC0, richwise), heard while the lens is in the air
 *   under     the sea from inside (CC0, Felix Blume); less and less of it as we sink
 *   whales    recorded by a diver among whales in French Polynesia (CC0, KEVOY), near the first stop
 *
 * Going under takes the brightness off the music, as water does to any sound from the air. In a fall the
 * water is heard rushing past. Browsers only let sound start inside a click, tap or key press.
 */
import { MomentAudio } from "@/lib/moments";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const TRENCH_AUDIO = {
  music: "/audio/trench/reverie.mp3",
  shore: "/audio/trench/shore.mp3",
  under: "/audio/trench/under.mp3",
  whales: "/audio/trench/whales.mp3",
};

const MASTER = 0.9;
const MUSIC = 0.8;
const SHORE = 0.75;
const UNDER = 0.6;
const WHALES = 0.62;

type Buffers = Record<"music" | "shore" | "under" | "whales", AudioBuffer>;

export class TrenchSound {
  readonly moments: MomentAudio;
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private music: HTMLAudioElement | null = null;
  private musicLP: BiquadFilterNode;
  private beds: Record<"shore" | "under" | "whales", GainNode>;
  private muted = false;

  constructor(offline?: { ctx: BaseAudioContext; buffers: Buffers; musicAt?: number }) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    // Made inside the click (a context made later stays suspended).
    this.ctx = offline?.ctx ?? new Ctx();
    const ctx = this.ctx;

    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -6;
    out.knee.value = 8;
    out.ratio.value = 6;
    out.attack.value = 0.003;
    out.release.value = 0.25;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(MASTER, ctx.currentTime, 0.8);
    out.connect(this.master).connect(ctx.destination);
    // Key moments (V71): the world plays through the moment bus, so a moment can hush it.
    this.moments = new MomentAudio(ctx, out, ["plunge", "swell", "shimmer"]);
    const bus = this.moments.bus;

    const musicGain = ctx.createGain();
    musicGain.gain.value = MUSIC;
    this.musicLP = ctx.createBiquadFilter();
    this.musicLP.type = "lowpass";
    this.musicLP.frequency.value = 18000;
    this.musicLP.Q.value = 0.4;
    musicGain.connect(this.musicLP).connect(bus);
    if (offline) {
      const s = ctx.createBufferSource();
      s.buffer = offline.buffers.music;
      s.loop = true;
      s.connect(musicGain);
      s.start(0, offline.musicAt ?? 0);
    } else {
      this.music = new Audio(TRENCH_AUDIO.music);
      this.music.loop = true;
      this.music.preload = "auto";
      (ctx as AudioContext).createMediaElementSource(this.music).connect(musicGain);
      void this.music.play().catch(() => {});
    }

    const bed = (name: "shore" | "under" | "whales") => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(bus);
      const start = (buf: AudioBuffer, at = 0) => {
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.loop = true;
        s.connect(g);
        s.start(ctx.currentTime, at % buf.duration);
      };
      if (offline) start(offline.buffers[name]);
      else
        void fetch(TRENCH_AUDIO[name])
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => start(b, Math.random() * b.duration))
          .catch(() => {});
      return g;
    };
    this.beds = { shore: bed("shore"), under: bed("under"), whales: bed("whales") };
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  private onVisibility = () => {
    if (!(this.ctx instanceof AudioContext)) return;
    if (document.hidden) void this.ctx.suspend();
    else if (!this.muted) void this.ctx.resume();
  };

  setMuted(m: boolean) {
    this.muted = m;
    const t = this.ctx.currentTime;
    if (m) {
      this.master.gain.setTargetAtTime(0, t, 0.12);
      setTimeout(() => this.muted && this.music?.pause(), 600);
    } else {
      if (this.ctx instanceof AudioContext) void this.ctx.resume();
      void this.music?.play().catch(() => {});
      this.master.gain.setTargetAtTime(MASTER, t, 0.25);
    }
  }

  private set(p: AudioParam, v: number, tc = 0.15) {
    p.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  /** Every frame: progress g, how deep the lens is (metres; negative in the air), how fast it falls. */
  update(g: number, dt: number, info: { depth: number; falling: number }) {
    if (this.muted || dt <= 0) return;
    const wet = smooth(0.0, 0.5, info.depth);
    const deep = smooth(60, 1500, info.depth);
    this.set(this.beds.shore.gain, SHORE * (1 - wet), 0.12);
    this.set(
      this.beds.under.gain,
      UNDER * wet * (1 - 0.72 * deep) + 0.35 * wet * info.falling,
      0.3,
    );
    this.set(this.beds.whales.gain, WHALES * smooth(0.8, 1.3, g) * (1 - smooth(1.95, 2.6, g)), 0.5);
    this.set(this.musicLP.frequency, 18000 * Math.pow(4200 / 18000, wet), 0.2);
  }

  dispose() {
    document.removeEventListener("visibilitychange", this.onVisibility);
    if (this.music) {
      this.music.pause();
      this.music.src = "";
    }
    if (this.ctx instanceof AudioContext) void this.ctx.close();
  }
}
