/**
 * Sound of the Sahara (V61). Music leads: "And Then We Rest" by Scott Buckley (CC BY 4.0). Under it,
 * real desert wind blowing sand (CC0, recorded on Fuerteventura by Benbojangles), which follows the
 * day: still at dawn, stronger by noon, dropping at dusk, a faint dull breath at night.
 *
 *   chapter 04   the singing dune: real sand flowing (CC0, Vrymaa) and a low hum made here, near
 *                100 Hz as measured on booming dunes. One voice when the first tongue of sand slides,
 *                fuller as each of the others joins (the count comes from the stage, frame by frame).
 *
 * Browsers only let sound start inside a click, tap or key press (or after one on the same page).
 */
import { FINALE_AT } from "./layout";
import { MomentAudio } from "@/lib/moments";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const windowed = (a: number, b: number, c: number, d: number, x: number) =>
  smooth(a, b, x) * (1 - smooth(c, d, x));

export const SAHARA_AUDIO = {
  music: "/audio/sahara/and-then-we-rest.mp3",
  wind: "/audio/sahara/desert-wind.mp3",
  sand: "/audio/sahara/sand-flow.mp3",
};

const MASTER = 0.9;
const MUSIC = 0.8;
const WIND = 1.1;
const SAND = 0.15;
const HUM = 0.028;

/** How hard the wind blows through the day (0..1), by global progress g. */
export function windAt(g: number) {
  const keys: [number, number][] = [
    [0, 0.35], // before dawn: still
    [1.5, 0.45],
    [3, 0.7],
    [5.5, 1], // noon
    [7.5, 0.85],
    [8.8, 0.6], // sunset
    [FINALE_AT - 0.5, 0.4],
    [FINALE_AT + 0.6, 0.22], // night
  ];
  if (g <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (g <= keys[i][0]) {
      const [a, va] = keys[i - 1];
      const [b, vb] = keys[i];
      const t = (g - a) / (b - a);
      return va + (vb - va) * t * t * (3 - 2 * t);
    }
  }
  return keys[keys.length - 1][1];
}

type Buffers = { music: AudioBuffer; wind: AudioBuffer; sand: AudioBuffer };

export class SaharaSound {
  readonly moments: MomentAudio;
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private music: HTMLAudioElement | null = null;
  private windGain: GainNode;
  private windLP: BiquadFilterNode;
  private sandGain: GainNode;
  private humGain: GainNode;
  private humVoices: GainNode[] = [];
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
    this.moments = new MomentAudio(ctx, out, ["camel", "sand", "shimmer", "whoosh"]);
    const limiter = this.moments.bus;

    const musicGain = ctx.createGain();
    musicGain.gain.value = MUSIC;
    musicGain.connect(limiter);
    if (offline) {
      const s = ctx.createBufferSource();
      s.buffer = offline.buffers.music;
      s.loop = true;
      s.connect(musicGain);
      s.start(0, offline.musicAt ?? 0);
    } else {
      this.music = new Audio(SAHARA_AUDIO.music);
      this.music.loop = true;
      this.music.preload = "auto";
      (ctx as AudioContext).createMediaElementSource(this.music).connect(musicGain);
      void this.music.play().catch(() => {});
    }

    // The wind bed: a seamless loop; a low-pass makes it duller at night.
    this.windLP = ctx.createBiquadFilter();
    this.windLP.type = "lowpass";
    this.windLP.frequency.value = 12000;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windLP.connect(this.windGain).connect(limiter);
    // Sand flowing, for the avalanche.
    this.sandGain = ctx.createGain();
    this.sandGain.gain.value = 0;
    this.sandGain.connect(limiter);
    const bed = (buf: AudioBuffer, to: AudioNode, at = 0) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.connect(to);
      s.start(ctx.currentTime, at % buf.duration);
    };
    if (offline) {
      bed(offline.buffers.wind, this.windLP);
      bed(offline.buffers.sand, this.sandGain);
    } else {
      const load = (url: string) =>
        fetch(url)
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a));
      void load(SAHARA_AUDIO.wind).then((b) => bed(b, this.windLP, Math.random() * b.duration));
      void load(SAHARA_AUDIO.sand).then((b) => bed(b, this.sandGain, Math.random() * b.duration));
    }

    // The hum: five voices a little apart in pitch (one per tongue of sand), each a soft tone with its
    // upper partials, beating slowly against the others, under a low-pass.
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    const humLP = ctx.createBiquadFilter();
    humLP.type = "lowpass";
    humLP.frequency.value = 420;
    this.humGain.connect(humLP).connect(limiter);
    const base = [98, 101.5, 95.5, 104, 99.2];
    for (const f of base) {
      const v = ctx.createGain();
      v.gain.value = 0;
      v.connect(this.humGain);
      for (const [mult, amp] of [
        [1, 1],
        [2, 0.35],
        [3, 0.12],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = f * mult;
        const a = ctx.createGain();
        a.gain.value = amp;
        o.connect(a).connect(v);
        o.start();
      }
      this.humVoices.push(v);
    }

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

  /** Every frame: global progress g, and how many tongues of sand are sliding right now. */
  update(g: number, dt: number, info: { tongues: number }) {
    if (this.muted || dt <= 0) return;
    this.set(this.windGain.gain, WIND * windAt(g), 0.5);
    const night = smooth(FINALE_AT - 1.2, FINALE_AT + 0.4, g);
    this.set(this.windLP.frequency, 12000 - 9500 * night, 0.6);

    // Chapter 04 only (the face is in view from about 4.3 to 5.1).
    const near = windowed(4.1, 4.35, 4.95, 5.15, g);
    const n = Math.min(5, info.tongues);
    this.set(this.sandGain.gain, SAND * near * Math.sqrt(n / 5), 0.3);
    this.set(this.humGain.gain, HUM * near, 0.4);
    this.humVoices.forEach((v, i) =>
      this.set(v.gain, i < n ? 1 / Math.sqrt(Math.max(1, n)) : 0, 0.8),
    );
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
