/**
 * Sound of the Amazon world. Music leads: "Memories of Stone" by Scott Buckley (CC BY 4.0). Under it,
 * real Amazon recordings (CC0): a forest morning by Felix Blume for the day, a night at the Nouragues
 * station (French Guiana) by Clément Baudet for the night river, and a waterfall on the Rorota trail
 * (French Guiana) by Felix Blume for the one the walk turns back to. Creature sounds are made here, in
 * time with the picture:
 *
 *   descending        the day bed darkens a little as the camera goes down from the canopy to the floor
 *   chapter 04        each tree frog's note is heard as its vocal sac fills (events from chorus.ts)
 *   chapter 05        the hummingbird's wing hum; as time slows (the "slowed down" tag), so do its wings
 *   chapters 08, 09   the waterfall is heard through the trees before it is seen, and fullest at dusk
 *   the finale        as night falls on the stream, the day fades into the night recording
 *
 * Browsers only let sound start inside a click, tap or key press (or after one on the same page).
 */

import { FINALE_AT } from "./layout";
import { MomentAudio } from "@/lib/moments";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 0 outside [a, d], rising over a..b, full over b..c, falling over c..d. */
const windowed = (a: number, b: number, c: number, d: number, x: number) =>
  smooth(a, b, x) * (1 - smooth(c, d, x));

export const FOREST_AUDIO = {
  music: "/audio/forest/memories-of-stone.mp3",
  day: "/audio/forest/amazon-day.mp3",
  night: "/audio/forest/amazon-night.mp3",
  fall: "/audio/forest/waterfall.mp3",
};
/** Where the day starts to give way to the night (global progress g): early in chapter 09, at dusk.
 *  The night bed has taken over by the time the camera reaches the stream. */
export const NIGHT_FROM = FINALE_AT - 0.9;

const MASTER = 0.9;
const MUSIC = 0.5;
const DAY = 0.75;
const NIGHT = 0.8;
const FALL = 0.42;
const FROGS = 0.12;
const HUM = 0.16;

type Buffers = { music: AudioBuffer; day: AudioBuffer; night: AudioBuffer; fall: AudioBuffer };

export class ForestSound {
  readonly moments: MomentAudio;
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private music: HTMLAudioElement | null = null;
  private dayGain: GainNode;
  private dayLP: BiquadFilterNode;
  private nightGain: GainNode;
  private fallGain: GainNode;
  private fallLP: BiquadFilterNode;
  private frogBus: GainNode;
  private humGain: GainNode;
  private humAM: GainNode;
  private humOsc: OscillatorNode;
  private humLFO: OscillatorNode;
  private noise: AudioBuffer;
  private muted = false;

  /**
   * Live: no arguments (streams the music, fetches the two recordings). Offline previews pass decoded
   * buffers and an OfflineAudioContext, then call update() at each frame's time.
   */
  constructor(offline?: { ctx: BaseAudioContext; buffers: Buffers }) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    this.moments = new MomentAudio(ctx, out, ["drop", "thunder", "whoosh"]);
    const limiter = this.moments.bus;

    // Music: streamed live (it is long); a buffer offline.
    const musicGain = ctx.createGain();
    musicGain.gain.value = MUSIC;
    musicGain.connect(limiter);
    if (offline) {
      const s = ctx.createBufferSource();
      s.buffer = offline.buffers.music;
      s.loop = true;
      s.connect(musicGain);
      s.start();
    } else {
      this.music = new Audio(FOREST_AUDIO.music);
      this.music.loop = true;
      this.music.preload = "auto";
      (ctx as AudioContext).createMediaElementSource(this.music).connect(musicGain);
      void this.music.play().catch(() => {});
    }

    // The two forest beds: seamless loops (cut to loop in the source files).
    this.dayLP = ctx.createBiquadFilter();
    this.dayLP.type = "lowpass";
    this.dayLP.frequency.value = 16000;
    this.dayGain = ctx.createGain();
    this.dayGain.gain.value = 0;
    this.dayLP.connect(this.dayGain).connect(limiter);
    this.nightGain = ctx.createGain();
    this.nightGain.gain.value = 0;
    this.nightGain.connect(limiter);
    // The waterfall: dull while the forest stands between, clear once it is in view.
    this.fallLP = ctx.createBiquadFilter();
    this.fallLP.type = "lowpass";
    this.fallLP.frequency.value = 700;
    this.fallGain = ctx.createGain();
    this.fallGain.gain.value = 0;
    this.fallLP.connect(this.fallGain).connect(limiter);
    const bed = (buf: AudioBuffer, to: AudioNode, at = 0) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.connect(to);
      s.start(ctx.currentTime, at % buf.duration);
    };
    if (offline) {
      bed(offline.buffers.day, this.dayLP);
      bed(offline.buffers.night, this.nightGain);
      bed(offline.buffers.fall, this.fallLP);
    } else {
      const load = (url: string) =>
        fetch(url)
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a));
      void load(FOREST_AUDIO.day).then((b) => bed(b, this.dayLP, Math.random() * b.duration));
      void load(FOREST_AUDIO.fall)
        .then((b) => bed(b, this.fallLP))
        .catch(() => {});
      void load(FOREST_AUDIO.night).then((b) => bed(b, this.nightGain, Math.random() * b.duration));
    }

    // Frogs: each note is a short pulsed call, panned to where that frog sits.
    this.frogBus = ctx.createGain();
    this.frogBus.gain.value = 0;
    this.frogBus.connect(limiter);

    // The hummingbird: a buzz whose strokes are the wing beats (an LFO on a filtered tone and noise).
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humGain.connect(limiter);
    this.humAM = ctx.createGain();
    this.humAM.gain.value = 0.5;
    const humLP = ctx.createBiquadFilter();
    humLP.type = "lowpass";
    humLP.frequency.value = 900;
    this.humAM.connect(humLP).connect(this.humGain);
    this.humOsc = ctx.createOscillator();
    this.humOsc.type = "sawtooth";
    this.humOsc.frequency.value = 90;
    const toneGain = ctx.createGain();
    toneGain.gain.value = 0.35;
    this.humOsc.connect(toneGain).connect(this.humAM);
    const air = ctx.createBufferSource();
    air.buffer = this.noise;
    air.loop = true;
    const airBP = ctx.createBiquadFilter();
    airBP.type = "bandpass";
    airBP.frequency.value = 300;
    airBP.Q.value = 0.8;
    air.connect(airBP).connect(this.humAM);
    this.humLFO = ctx.createOscillator();
    this.humLFO.frequency.value = 45;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    this.humLFO.connect(depth).connect(this.humAM.gain);
    this.humOsc.start();
    this.humLFO.start();
    air.start();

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

  private frogNote(pan: number) {
    const ctx = this.ctx;
    const t = ctx.currentTime + Math.random() * 0.02;
    const f0 = 1650 + Math.random() * 300 + pan * 80;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(f0 * 0.92, t);
    o.frequency.linearRampToValueAtTime(f0, t + 0.04);
    // A note is a quick train of pulses, as a tree frog's is.
    const am = ctx.createGain();
    am.gain.value = 0;
    const pulse = ctx.createOscillator();
    pulse.type = "square";
    pulse.frequency.value = 70 + Math.random() * 20;
    const pd = ctx.createGain();
    pd.gain.value = 0.5;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + 0.012);
    env.gain.setTargetAtTime(0, t + 0.07, 0.025);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f0;
    bp.Q.value = 3;
    const p = ctx.createStereoPanner();
    p.pan.value = pan * 0.7;
    pulse.connect(pd).connect(am.gain);
    const bias = ctx.createConstantSource();
    bias.offset.value = 0.5;
    bias.connect(am.gain);
    o.connect(am).connect(bp).connect(env).connect(p).connect(this.frogBus);
    for (const n of [o, pulse, bias]) {
      n.start(t);
      n.stop(t + 0.2);
    }
  }

  /**
   * Called every frame with the forest's global progress g (0..1 the opening, then one per
   * chapter), the frame time, and what the stage saw this frame.
   */
  update(g: number, dt: number, info: { frogNotes?: number[]; slow?: number }) {
    if (this.muted || dt <= 0) return;
    const night = smooth(NIGHT_FROM, NIGHT_FROM + 1.1, g);
    this.set(this.dayGain.gain, DAY * (1 - night), 0.4);
    this.set(this.nightGain.gain, NIGHT * night, 0.4);
    // Brighter up in the canopy, a little darker down on the floor.
    this.set(this.dayLP.frequency, 16000 - 9000 * smooth(1.5, 3.2, g), 0.5);

    // The waterfall: a murmur from the giant's foot (08), clear at the turn to the water (09), further
    // off at the bank.
    const near = smooth(8.9, 9.6, g);
    this.set(
      this.fallGain.gain,
      FALL * (0.3 * smooth(7.9, 8.6, g) + 0.7 * near) * (1 - 0.35 * smooth(10, 10.6, g)),
      0.4,
    );
    this.set(this.fallLP.frequency, 700 + 11000 * near * near, 0.4);

    // Chapter 04: the chorus.
    this.set(this.frogBus.gain, FROGS * windowed(3.95, 4.15, 4.9, 5.05, g), 0.2);
    if (g > 3.9 && g < 5.1) for (const pan of info.frogNotes ?? []) this.frogNote(pan);

    // Chapter 05: wing strokes at real speed are a hum; slowed, single strokes are heard.
    const slow = info.slow ?? 0;
    const sigma = 1 + (1 / 8 - 1) * slow;
    this.set(this.humGain.gain, HUM * windowed(5.05, 5.25, 5.85, 6.0, g) * (1 - 0.4 * slow), 0.2);
    this.set(this.humLFO.frequency, 45 * sigma, 0.2);
    this.set(this.humOsc.frequency, 90 * sigma + 30 * slow, 0.2);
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
