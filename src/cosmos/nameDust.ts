/**
 * The name made of stardust (V107). As the loader clears, specks drift in from all over the sky and settle
 * into the letters; then the real text takes over. When scrolling sets off the Big Bang, the letters turn
 * back into dust and are blown outward, and scrolling back brings them home. The heading itself is always
 * real text: this only changes how visible its letters are.
 */
const GATHER = 2600;
/** The part of the Big Bang's scroll (0..1) in which the name comes apart. */
const FROM = 0.018;
const UNTIL = 0.085;
const COLOURS = ["#fffdf5", "#ffe2b0", "#bcd0ff"];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export class NameDust {
  private ctx: CanvasRenderingContext2D | null;
  private letters: HTMLElement[];
  private home = new Float32Array(0);
  private luck = new Float32Array(0);
  private n = 0;
  private w = 0;
  private h = 0;
  private raf = 0;
  private blown = 0;

  static for(title: HTMLElement | null, canvas: HTMLCanvasElement | null, tier: "high" | "lite") {
    return title && canvas ? new NameDust(title, canvas, tier === "high" ? 5200 : 2200) : null;
  }

  private constructor(
    title: HTMLElement,
    private canvas: HTMLCanvasElement,
    private most: number,
  ) {
    this.ctx = canvas.getContext("2d");
    this.letters = [...title.querySelectorAll<HTMLElement>("span")];
  }

  /** Finds where the letters are: draws the same words out of sight and keeps a sample of inked pixels. */
  private measure() {
    const box = this.canvas.parentElement!.getBoundingClientRect();
    if (this.n && box.width === this.w && box.height === this.h) return;
    this.w = box.width;
    this.h = box.height;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = document.createElement("canvas");
    pad.width = Math.ceil(this.w);
    pad.height = Math.ceil(this.h);
    const g = pad.getContext("2d", { willReadFrequently: true });
    if (!g) return;
    for (const el of this.letters) {
      const css = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      g.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const m = g.measureText(el.textContent ?? "");
      g.fillText(
        el.textContent ?? "",
        r.left - box.left,
        r.top - box.top + m.fontBoundingBoxAscent,
      );
    }
    const px = g.getImageData(0, 0, pad.width, pad.height).data;
    const found: number[] = [];
    for (let y = 0; y < pad.height; y++)
      for (let x = 0; x < pad.width; x++)
        if (px[(y * pad.width + x) * 4 + 3] > 110) found.push(x, y);
    const all = found.length / 2;
    this.n = Math.min(this.most, all);
    this.home = new Float32Array(this.n * 2);
    this.luck = new Float32Array(this.n * 4);
    for (let i = 0; i < this.n; i++) {
      const k = Math.floor(((i + Math.random()) / this.n) * all);
      this.home[i * 2] = found[k * 2] + Math.random();
      this.home[i * 2 + 1] = found[k * 2 + 1] + Math.random();
      for (let j = 0; j < 4; j++) this.luck[i * 4 + j] = Math.random();
    }
  }

  private show(text: number) {
    for (const el of this.letters) el.style.opacity = text >= 1 ? "" : text.toFixed(3);
  }

  private paint(alpha: number, at: (i: number, out: number[]) => void) {
    const { ctx } = this;
    if (!ctx) return;
    this.canvas.style.display = alpha > 0 ? "block" : "none";
    if (alpha <= 0) return;
    ctx.clearRect(0, 0, this.w, this.h);
    const p = [0, 0, 1];
    COLOURS.forEach((colour, c) => {
      ctx.fillStyle = colour;
      for (let i = 0; i < this.n; i++) {
        const l = this.luck[i * 4 + 3];
        if ((l < 0.72 ? 0 : l < 0.88 ? 1 : 2) !== c) continue;
        at(i, p);
        const s = 0.9 + this.luck[i * 4 + 2] * 1.1;
        ctx.globalAlpha = alpha * p[2] * (0.5 + 0.5 * this.luck[i * 4 + 1]);
        ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
      }
    });
    ctx.globalAlpha = 1;
  }

  gather() {
    if (scrollY > 40) return; // the browser put them back further down the page
    this.measure();
    if (!this.n) return;
    this.show(0);
    const began = performance.now();
    const frame = (ms: number) => {
      const t = clamp((ms - began) / GATHER);
      if (this.blown > 0) return; // scrolling has taken over
      this.show(smooth(0.72, 0.96, t));
      this.paint(smooth(0, 0.12, t) * (1 - smooth(0.82, 1, t)), (i, p) => {
        const [a, b, c] = [this.luck[i * 4], this.luck[i * 4 + 1], this.luck[i * 4 + 2]];
        const k = clamp((t - a * 0.22) / 0.62);
        const e = 1 - Math.pow(1 - k, 4);
        const far = 1 - e;
        const turn = far * (b < 0.5 ? 1.5 : 2.2);
        const x = (a - 0.5) * this.w * 1.2;
        const y = (c - 0.5) * this.h * 1.2;
        p[0] = this.home[i * 2] + (x * Math.cos(turn) - y * Math.sin(turn)) * far;
        p[1] = this.home[i * 2 + 1] + (x * Math.sin(turn) + y * Math.cos(turn)) * far;
        p[2] = 0.35 + 0.65 * e;
      });
      if (t < 1) this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  /** Scroll position in the journey: the name comes apart as the blast begins. */
  blow(j: number) {
    const k = clamp((j - FROM) / (UNTIL - FROM));
    if (k === this.blown) return;
    if (this.blown === 0) cancelAnimationFrame(this.raf);
    this.blown = k;
    this.show(1 - smooth(0, 0.22, k));
    if (k <= 0 || k >= 1) return this.paint(0, () => {});
    this.measure();
    // Outward from the point of light at the centre of the sky.
    const cx = this.w / 2;
    const cy = this.h / 2;
    this.paint(smooth(0, 0.14, k) * (1 - smooth(0.55, 1, k)), (i, p) => {
      const [a, b, c] = [this.luck[i * 4], this.luck[i * 4 + 1], this.luck[i * 4 + 2]];
      const hx = this.home[i * 2];
      const hy = this.home[i * 2 + 1];
      const push = Math.pow(k, 1.7) * (0.5 + 1.6 * a);
      const drift = Math.pow(k, 1.3) * 90;
      p[0] = hx + (hx - cx) * push + (b - 0.5) * drift;
      p[1] = hy + (hy - cy + this.h * 0.12) * push + (c - 0.5) * drift;
      p[2] = 1;
    });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.show(1);
    this.canvas.style.display = "none";
  }
}
