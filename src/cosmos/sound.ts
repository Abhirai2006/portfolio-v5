import { MomentAudio } from "@/lib/moments";
/**
 * Sound of the cosmos (V36–V39). Music: "Penumbra" by Scott Buckley (CC BY 4.0), streamed only once
 * the visitor turns sound on. Effects: made here with Web Audio, driven by the same scroll value c
 * as the picture (bang.ts), so they never drift from it:
 *
 *   c < 0.06      the point: a low hum and a faint shimmer that trembles
 *   0.03–0.095    a rising sweep into the flash
 *   ≈ 0.095       the blast: a deep falling boom and a roar, with a long echo (once per pass)
 *   0.1–0.5       plasma rumble: brighter while hot, darker as it cools, gone by the dark ages
 *   0.1–0.3       the music is muffled, as if through fog; it opens as light travels freely (380,000 yr)
 *   0.47–0.68     a bell-like spark for each first star that ignites
 *   0.55 →        a deep, warm swell as the cosmic web forms
 *   always        a faint rush of air that follows how fast they scroll
 *
 * Browsers only let sound start inside a click, tap or key press: create the engine in that handler.
 */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function noiseBuffer(ctx: BaseAudioContext, seconds: number, kind: "white" | "brown") {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "white") d[i] = w;
      else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
  }
  return buf;
}

/** A long, dark stereo echo, like a vast empty space. */
function impulse(ctx: BaseAudioContext, seconds: number, decay: number) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      lp += 0.25 * (Math.random() * 2 - 1 - lp); // darken the tail
      d[i] = lp * Math.pow(1 - t, decay);
    }
  }
  return buf;
}

// A pentatonic in A, high: the sparks of the first stars.
const SPARK_NOTES = [880, 987.77, 1108.73, 1318.51, 1479.98, 1760, 1975.53, 2217.46, 2637.02];
// An open, warm chord for the web: A1, E2, B2, E3, C#4.
const PAD_NOTES = [55, 82.41, 123.47, 164.81, 277.18];
// Penumbra is mastered quietly (about -41 dB RMS in its first 15 s, -17 dB at its fullest): the music
// leads, so it plays at full level and the effects sit under it; only the blast rises above.
const MUSIC_GAIN = 1.25;
// Headroom after the limiter, whose fast attack still lets the blast's first instant through.
const MASTER = 0.82;

export class CosmosSound {
  readonly moments: MomentAudio;
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private music: HTMLAudioElement | null = null;
  private musicGain: GainNode;
  private musicLP: BiquadFilterNode;
  private fx: GainNode;
  private verbSend: GainNode;
  private humGain: GainNode;
  private shimmer: GainNode;
  private riserGain: GainNode;
  private riserBP: BiquadFilterNode;
  private rumbleGain: GainNode;
  private rumbleLP: BiquadFilterNode;
  private windGain: GainNode;
  private windBP: BiquadFilterNode;
  private padGain: GainNode;
  private sunGain: GainNode;
  private sunLP: BiquadFilterNode;
  private lastC = -1;
  private speed = 0;
  private blastArmed = true;
  private sparkDebt = 0;
  private muted = false;

  /**
   * Live: pass the music URL. Offline previews (a recorded video's soundtrack) pass a decoded buffer
   * and an OfflineAudioContext, then call update() at each frame's time.
   */
  constructor(music: string | AudioBuffer, offline?: BaseAudioContext) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = offline ?? new Ctx();
    const ctx = this.ctx;

    // Master: a gentle limiter so the boom never clips, then the mute control.
    const out = ctx.createDynamicsCompressor();
    out.threshold.value = -6;
    out.knee.value = 8;
    out.ratio.value = 6;
    out.attack.value = 0.003;
    out.release.value = 0.25;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.setTargetAtTime(MASTER, ctx.currentTime, 0.6);
    out.connect(this.master).connect(ctx.destination);
    // Key moments (V71): the world plays through the moment bus, so a moment can hush it.
    this.moments = new MomentAudio(ctx, out, ["boom", "whoosh", "swell"]);
    const limiter = this.moments.bus;

    const verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 6, 3.2);
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.55;
    verb.connect(verbOut).connect(limiter);
    this.verbSend = ctx.createGain();
    this.verbSend.connect(verb);

    // Music: streamed, through a filter that can muffle it (the glowing fog).
    let src: AudioNode;
    if (typeof music === "string") {
      this.music = new Audio(music);
      this.music.loop = true;
      this.music.preload = "auto";
      src = (ctx as AudioContext).createMediaElementSource(this.music);
    } else {
      const b = ctx.createBufferSource();
      b.buffer = music;
      b.loop = true;
      b.start();
      src = b;
    }
    this.musicLP = ctx.createBiquadFilter();
    this.musicLP.type = "lowpass";
    this.musicLP.frequency.value = 18000;
    this.musicLP.Q.value = 0.4;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = MUSIC_GAIN;
    src.connect(this.musicLP).connect(this.musicGain).connect(limiter);
    void this.music?.play().catch(() => {});

    this.fx = ctx.createGain();
    this.fx.connect(limiter);

    // The point: a low hum (two octaves of A) and a faint high shimmer that trembles.
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humGain.connect(this.fx);
    for (const [f, g] of [
      [55, 0.5],
      [110, 0.3],
    ] as const) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(this.humGain);
      o.start();
    }
    this.shimmer = ctx.createGain();
    this.shimmer.gain.value = 0.025;
    const sh = ctx.createOscillator();
    sh.frequency.value = 1760;
    const trem = ctx.createOscillator();
    trem.frequency.value = 6.5;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.02;
    trem.connect(tremDepth).connect(this.shimmer.gain);
    sh.connect(this.shimmer).connect(this.humGain);
    this.humGain.connect(this.verbSend);
    sh.start();
    trem.start();

    const white = noiseBuffer(ctx, 4, "white");
    const brown = noiseBuffer(ctx, 6, "brown");
    const loop = (buf: AudioBuffer) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.start(0, Math.random() * buf.duration);
      return s;
    };

    // The sweep into the flash.
    this.riserBP = ctx.createBiquadFilter();
    this.riserBP.type = "bandpass";
    this.riserBP.Q.value = 5;
    this.riserGain = ctx.createGain();
    this.riserGain.gain.value = 0;
    loop(white).connect(this.riserBP).connect(this.riserGain).connect(this.fx);
    this.riserGain.connect(this.verbSend);

    // The plasma's rumble.
    this.rumbleLP = ctx.createBiquadFilter();
    this.rumbleLP.type = "lowpass";
    this.rumbleLP.Q.value = 0.7;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    loop(brown).connect(this.rumbleLP).connect(this.rumbleGain).connect(this.fx);
    this.rumbleGain.connect(this.verbSend);

    // The Sun up close (solar.ts): a deep roar with a soft crackle of fire above it.
    this.sunLP = ctx.createBiquadFilter();
    this.sunLP.type = "lowpass";
    this.sunLP.frequency.value = 240;
    this.sunLP.Q.value = 0.9;
    const crackle = ctx.createBiquadFilter();
    crackle.type = "bandpass";
    crackle.frequency.value = 2200;
    crackle.Q.value = 0.7;
    const crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.12;
    this.sunGain = ctx.createGain();
    this.sunGain.gain.value = 0;
    loop(brown).connect(this.sunLP).connect(this.sunGain);
    loop(white).connect(crackle).connect(crackleGain).connect(this.sunGain);
    this.sunGain.connect(this.fx);
    this.sunGain.connect(this.verbSend);

    // Air that follows the scroll's speed.
    this.windBP = ctx.createBiquadFilter();
    this.windBP.type = "bandpass";
    this.windBP.Q.value = 0.8;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    loop(white).connect(this.windBP).connect(this.windGain).connect(this.fx);

    // The web's swell: an open chord of slightly detuned saws, softened.
    const padLP = ctx.createBiquadFilter();
    padLP.type = "lowpass";
    padLP.frequency.value = 700;
    padLP.Q.value = 0.5;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0;
    padLP.connect(this.padGain).connect(this.fx);
    this.padGain.connect(this.verbSend);
    for (const f of PAD_NOTES) {
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = f;
        o.detune.value = det;
        const g = ctx.createGain();
        g.gain.value = 0.05;
        o.connect(g).connect(padLP);
        o.start();
      }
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

  private set(p: AudioParam, v: number, tc = 0.08) {
    p.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  /** How far into the dive towards a chosen world we are (0..1): a rush of air that rises with it. */
  fall = 0;

  /** Called every frame with the eased journey value c (0..1 Big Bang, 1..2 galaxy) and the frame time. */
  update(c: number, dt: number) {
    if (this.muted || dt <= 0) return;
    const prev = this.lastC < 0 ? c : this.lastC;
    this.lastC = c;
    const dc = c - prev;
    this.speed += (Math.abs(dc) / dt - this.speed) * Math.min(1, dt * 4);

    // The point.
    this.set(this.humGain.gain, 0.08 * (1 - smooth(0.02, 0.085, c)));
    // The sweep: rises and brightens into the flash, then cut by the blast.
    const rise = smooth(0.03, 0.095, c);
    this.set(this.riserGain.gain, 0.12 * rise * (1 - smooth(0.094, 0.1, c)), 0.04);
    this.set(this.riserBP.frequency, 250 + 5200 * rise * rise, 0.05);

    // The blast: once each time they scroll forward through it.
    if (this.blastArmed && prev < 0.095 && c >= 0.095) {
      this.blastArmed = false;
      this.blast();
    }
    if (c < 0.05) this.blastArmed = true;

    // Plasma rumble: the same cooling curve as the picture.
    const x = Math.min(1, Math.max(0, (c - 0.1) / 0.36));
    const cool = 1 - Math.pow(1 - x, 1.5);
    const on = smooth(0.095, 0.13, c) * (1 - smooth(0.4, 0.5, c));
    this.set(this.rumbleGain.gain, 0.26 * on * (0.45 + 0.55 * (1 - cool)), 0.15);
    this.set(this.rumbleLP.frequency, 110 + 1700 * Math.pow(1 - cool, 1.6), 0.2);

    // Music: muffled in the fog, opening as light travels freely; dipped under the blast.
    const fog = smooth(0.09, 0.11, c) * (1 - smooth(0.24, 0.32, c));
    this.set(
      this.musicLP.frequency,
      Math.exp(Math.log(18000) + (Math.log(420) - Math.log(18000)) * fog),
      0.15,
    );
    const duck = 1 - 0.7 * smooth(0.09, 0.1, c) * (1 - smooth(0.12, 0.17, c));
    this.set(
      this.musicGain.gain,
      MUSIC_GAIN * duck * (1 - 0.25 * smooth(0.42, 0.46, c) * (1 - smooth(0.5, 0.55, c))),
      0.2,
    );

    // Sparks: about one for each burst of ignitions passed through (more where more stars light).
    if (dc > 0) {
      // …and again for the stars that stream past as we glide into our galaxy's disc (galaxy.ts).
      const rate =
        smooth(0.46, 0.5, c) * (1 - smooth(0.62, 0.68, c)) * 260 + // sparks per unit of c
        smooth(1.78, 1.82, c) * (1 - smooth(1.93, 1.97, c)) * 120;
      this.sparkDebt += dc * rate;
      let n = 0;
      while (this.sparkDebt >= 1 && n < 3) {
        this.sparkDebt -= 1;
        n++;
        this.spark();
      }
      this.sparkDebt = Math.min(this.sparkDebt, 3);
    }

    // The Sun's roar swells as its disc fills the view (j ≈ 2.32) and falls away as we pull back.
    const sun = smooth(2.12, 2.3, c) * (1 - smooth(2.36, 2.52, c));
    this.set(this.sunGain.gain, 0.22 * sun, 0.25);
    this.set(this.sunLP.frequency, 160 + 260 * sun, 0.3);

    // The web's swell, and the air of the scroll.
    this.set(this.padGain.gain, 0.14 * smooth(0.55, 0.82, c), 0.4);
    // The dive: the air rushes louder and higher as we fall towards the world, then hushes.
    const rush = Math.sin(Math.PI * Math.min(1, this.fall)) * smooth(0, 0.3, this.fall);
    this.set(this.windGain.gain, Math.max(Math.min(0.07, this.speed * 0.2), 0.2 * rush), 0.1);
    this.set(this.windBP.frequency, 500 + Math.min(1500, this.speed * 3000) + 1800 * rush, 0.1);
  }

  private blast() {
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    // A deep boom that falls in pitch.
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(24, t + 2.6);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.7, t + 0.03);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    o.connect(og).connect(this.fx);
    og.connect(this.verbSend);
    o.start(t);
    o.stop(t + 4.6);
    // The roar: broadband noise closing down from bright to dark.
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer(ctx, 5, "white");
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(9000, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + 4);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 4.8);
    s.connect(lp).connect(sg).connect(this.fx);
    sg.connect(this.verbSend);
    s.start(t);
    s.stop(t + 5);
  }

  private spark() {
    const ctx = this.ctx;
    const t = ctx.currentTime + Math.random() * 0.05;
    const f =
      SPARK_NOTES[Math.floor(Math.random() * SPARK_NOTES.length)] *
      (1 + (Math.random() - 0.5) * 0.004);
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const o2 = ctx.createOscillator(); // a soft bell partial
    o2.frequency.value = f * 2.76;
    const g = ctx.createGain();
    const dur = 0.5 + Math.random() * 1.1;
    const peak = 0.035 + Math.random() * 0.04;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(pan).connect(this.fx);
    pan.connect(this.verbSend);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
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
