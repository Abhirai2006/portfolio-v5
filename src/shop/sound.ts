/** The shop's sound (V95): rain on the street, softer once the door has shut behind us, and its chime. */
import { crossing } from "@/lib/moments";

const DIR = "/audio/shop/";
export class ShopSound {
  private ctx = new AudioContext();
  private out = this.ctx.createGain();
  private wet = this.ctx.createGain();
  private muffle = this.ctx.createBiquadFilter();
  private bell: AudioBuffer | null = null;
  private muted = false;
  private door = crossing(2.12, () => this.chime(), 0.3);

  constructor() {
    this.out.connect(this.ctx.destination);
    this.out.gain.value = 0;
    this.out.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.6);
    this.muffle.type = "lowpass";
    this.muffle.frequency.value = 14000;
    this.wet.connect(this.muffle).connect(this.out);
    this.wet.gain.value = 0.5;
    const load = (f: string) =>
      fetch(DIR + f)
        .then((r) => r.arrayBuffer())
        .then((b) => this.ctx.decodeAudioData(b));
    void load("rain.mp3")
      .then((b) => {
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.loop = true;
        s.connect(this.wet);
        s.start(0, Math.random() * b.duration);
      })
      .catch(() => {});
    void load("chime.mp3")
      .then((b) => (this.bell = b))
      .catch(() => {});
    document.addEventListener("visibilitychange", this.onHide);
  }
  private onHide = () => {
    if (document.hidden) void this.ctx.suspend();
    else if (!this.muted) void this.ctx.resume();
  };
  private chime() {
    if (this.muted || !this.bell) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.bell;
    const g = this.ctx.createGain();
    g.gain.value = 0.5;
    s.connect(g).connect(this.out);
    s.start();
  }
  update(p: number, dt: number) {
    this.door(p);
    if (this.muted || dt <= 0) return;
    const k = Math.min(1, Math.max(0, (p - 2.3) / 0.7));
    const t = this.ctx.currentTime;
    this.wet.gain.setTargetAtTime(0.5 - 0.36 * k, t, 0.25);
    this.muffle.frequency.setTargetAtTime(14000 * Math.pow(700 / 14000, k), t, 0.25);
  }
  setMuted(m: boolean) {
    this.muted = m;
    if (!m) void this.ctx.resume();
    this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.2);
    if (m) setTimeout(() => this.muted && void this.ctx.suspend(), 900);
  }
  dispose() {
    document.removeEventListener("visibilitychange", this.onHide);
    void this.ctx.close();
  }
}
