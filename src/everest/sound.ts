/**
 * Sound of the climb (V86). Music leads: "Hymn to the Dawn" by Scott Buckley (CC BY 4.0), written for a
 * rising sun. Under it, real air:
 *
 *   wind    strong gusts on a mountain in the Swiss Alps (CC0, kyles). A breath at the forest's edge,
 *           hard on the ridge, nearly still at sunrise
 *   bells   cattle bells on a Swiss mountain (CC0, Astounded), for the yaks
 *   flags   cloth beating in the wind (CC0, Felix Blume), where there are prayer flags
 *
 * In flight the air rushes past and the places fall silent. Browsers only let sound start inside a click, tap or key
 * press (or after one on the same page).
 */
import { MomentAudio } from "@/lib/moments";

export const EVEREST_AUDIO = {
  music: "/audio/everest/hymn.mp3",
  wind: "/audio/everest/wind.mp3",
  flags: "/audio/everest/flags.mp3",
  bells: "/audio/everest/bells.mp3",
};

const MASTER = 0.9;
const MUSIC = 0.8;
const WIND = 0.95;
const FLAGS = 0.4;
const BELLS = 0.34;

/** How hard the wind blows at each place (0..1): opening, then chapters 01 to 09, then the summit. */
const BLOW = [0.3, 0.32, 0.2, 0.42, 0.7, 0.45, 0.42, 0.4, 1, 0.7, 0.5];
/** How near the prayer flags are. */
const CLOTH = [0, 0, 0.28, 0, 1, 0, 0.3, 0, 0, 0, 0.6];

type Bed = "wind" | "flags" | "bells";
type Buffers = Record<"music" | Bed, AudioBuffer>;

export class EverestSound {
  readonly moments: MomentAudio;
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private music: HTMLAudioElement | null = null;
  private musicLP: BiquadFilterNode;
  private beds: Record<Bed, GainNode>;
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
    this.moments = new MomentAudio(ctx, out, ["whoosh", "swell", "shimmer"]);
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
      this.music = new Audio(EVEREST_AUDIO.music);
      this.music.loop = true;
      this.music.preload = "auto";
      (ctx as AudioContext).createMediaElementSource(this.music).connect(musicGain);
      void this.music.play().catch(() => {});
    }

    const bed = (name: Bed) => {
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
        void fetch(EVEREST_AUDIO[name])
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a))
          .then((b) => start(b, Math.random() * b.duration))
          .catch(() => {});
      return g;
    };
    this.beds = { wind: bed("wind"), flags: bed("flags"), bells: bed("bells") };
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

  /** Every frame: which place we are at, how much we are flying, and how far the gust has come (04). */
  update(g: number, dt: number, info: { place: number; flying: number; gust: number }) {
    if (this.muted || dt <= 0) return;
    const { place, flying, gust } = info;
    this.set(
      this.beds.wind.gain,
      WIND * (BLOW[place] * (place === 4 ? 0.45 + 0.55 * gust : 1) + 0.5 * flying),
      0.5,
    );
    this.set(
      this.beds.flags.gain,
      FLAGS * CLOTH[place] * (place === 4 ? 0.12 + 0.88 * gust : 1) * (1 - flying),
      0.3,
    );
    // The caravan is heard before it is near (04).
    const near = place === 4 ? 0.25 + 0.75 * Math.min(1, Math.max(0, (g - 4.3) / 0.35)) : 0;
    this.set(this.beds.bells.gain, BELLS * near * (1 - flying), 0.5);
    this.set(this.musicLP.frequency, 18000 * Math.pow(9000 / 18000, flying), 0.25);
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
