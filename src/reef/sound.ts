/**
 * Sound of the reef (V84). Music leads: "Reverie" by Scott Buckley (CC BY 4.0). Under it, real sea:
 *
 *   shore     small waves on a calm shore (CC0, richwise), heard while the lens is in the air
 *   under     the sea from inside, close to rocks (CC0, Felix Blume), once it goes below
 *   crackle   the crackle of a living sea floor, by hydrophone: thousands of snapping shrimp (CC0,
 *             KaleidacousticsAudio). Loudest near the rock, faint in open water, and a little louder
 *             again after dark
 *
 * Going under also takes the brightness off the music, as water does to any sound from the air.
 * Browsers only let sound start inside a click, tap or key press (or after one on the same page).
 */
import { MomentAudio } from "@/lib/moments";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const REEF_AUDIO = {
  music: "/audio/reef/reverie.mp3",
  shore: "/audio/reef/shore.mp3",
  under: "/audio/reef/under.mp3",
  crackle: "/audio/reef/crackle.mp3",
};

const MASTER = 0.9;
const MUSIC = 0.8;
const SHORE = 0.75;
const UNDER = 0.6;
const CRACKLE = 0.5;

/** How near the lens is to living rock through the dive (0..1), by global progress g. */
export function crackleAt(g: number) {
  const keys: [number, number][] = [
    [0.8, 0.5],
    [1.8, 0.6],
    [2.7, 1], // at the ledge
    [3.7, 0.35], // open water with the school
    [4.7, 0.95], // the coral
    [5.7, 0.8],
    [6.7, 0.95], // the anemone
    [7.7, 0.25], // jellyfish, far from the rock
    [8.7, 0.12], // the wreck, below the reef
    [9.2, 0], // the deep is silent
    [10.1, 0],
    [10.5, 0.95],
  ];
  if (g <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++)
    if (g <= keys[i][0]) {
      const [a, va] = keys[i - 1];
      const [b, vb] = keys[i];
      return va + (vb - va) * smooth(a, b, g);
    }
  return keys[keys.length - 1][1];
}

type Buffers = Record<"music" | "shore" | "under" | "crackle", AudioBuffer>;

export class ReefSound {
  readonly moments: MomentAudio;
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private music: HTMLAudioElement | null = null;
  private musicLP: BiquadFilterNode;
  private beds: Record<"shore" | "under" | "crackle", GainNode>;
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
    this.moments = new MomentAudio(ctx, out, ["plunge", "strike", "shimmer"]);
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
      this.music = new Audio(REEF_AUDIO.music);
      this.music.loop = true;
      this.music.preload = "auto";
      (ctx as AudioContext).createMediaElementSource(this.music).connect(musicGain);
      void this.music.play().catch(() => {});
    }

    const bed = (name: "shore" | "under" | "crackle") => {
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
        void fetch(REEF_AUDIO[name])
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => start(b, Math.random() * b.duration))
          .catch(() => {});
      return g;
    };
    this.beds = { shore: bed("shore"), under: bed("under"), crackle: bed("crackle") };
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

  /** Every frame: global progress g, and how deep the lens is (metres; negative in the air). */
  update(g: number, dt: number, info: { depth: number }) {
    if (this.muted || dt <= 0) return;
    // Half in, half out, both are heard; the change is quick, as it is when ears go under.
    const wet = smooth(-0.12, 0.3, info.depth);
    this.set(this.beds.shore.gain, SHORE * (1 - wet) * smooth(-0.2, 0.05, g + 0.1), 0.12);
    this.set(this.beds.under.gain, UNDER * wet, 0.15);
    this.set(this.beds.crackle.gain, CRACKLE * wet * crackleAt(g), 0.35);
    this.set(this.musicLP.frequency, 18000 * Math.pow(3600 / 18000, wet), 0.2);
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
