/**
 * The cosmos (V26–V34): renders the journey from the Big Bang towards Earth. The page sets the
 * scroll target with setProgress(c); the stage eases towards it and renders an HDR frame with bloom
 * (the flash and the stars are far brighter than white) through ACES tone mapping.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { buildBang, type BangTier } from "./bang";
import { buildGalaxy } from "./galaxy";
import { buildSolar } from "./solar";
import { COSMIC_NOTES } from "./timeline";
import { CosmicWords } from "./words";
import { adaptiveResolution } from "@/lib/tier";

export class CosmosStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
  readonly ready: Promise<void>;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private bang: ReturnType<typeof buildBang>;
  private galaxy: ReturnType<typeof buildGalaxy>;
  private solar: ReturnType<typeof buildSolar>;
  private words: CosmicWords;
  private target = 0;
  private c = 0;
  private clock = new THREE.Clock();
  private raf = 0;
  private size = { w: 1, h: 1 };
  private pinned: boolean;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: { tier: BangTier; pinned?: number },
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, opts.tier === "high" ? 1.75 : 1.25));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(0x000000, 1);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // The solar system (V32) has its own scale (astronomical units) and camera, drawn over the
    // galaxy's sky; same direction of view, so the two line up.
    this.solar = buildSolar(opts.tier);
    const solarPass = new RenderPass(this.solar.scene, this.solar.camera);
    solarPass.clear = false;
    solarPass.clearDepth = true;
    this.composer.addPass(solarPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.45, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.bang = buildBang(this.scene, this.camera, opts.tier);
    this.galaxy = buildGalaxy(this.scene, this.camera, opts.tier);
    this.words = new CosmicWords(COSMIC_NOTES, opts.tier);
    this.pinned = opts.pinned !== undefined;
    if (this.pinned) this.c = this.target = opts.pinned!;
    this.resize();
    addEventListener("resize", this.resize);
    // A slow GPU gets a lower drawing resolution rather than a stuttering page (V56).
    this.adapt = adaptiveResolution(this.renderer.getPixelRatio(), (r) => {
      this.renderer.setPixelRatio(r);
      this.resize();
    });
    this.ready = Promise.resolve();
    this.loop();
  }

  /** Called after each frame with the eased progress (the sound follows the picture, not the raw scroll). */
  onFrame: ((c: number, dt: number) => void) | null = null;
  /** Called after each frame with the Earth chooser's state (V33): markers, the dive and its fade. */
  onWorlds: ((w: ReturnType<typeof buildSolar>["worlds"]) => void) | null = null;

  /** Hovering or focusing a world turns the globe to it (null: back to its slow spin). */
  focusWorld(id: Parameters<ReturnType<typeof buildSolar>["focus"]>[0]) {
    this.solar.focus(id);
  }
  /** Choosing a world: the globe turns it to face us and the camera falls straight to it. */
  diveTo(id: Parameters<ReturnType<typeof buildSolar>["dive"]>[0]) {
    return new Promise<void>((done) => this.solar.dive(id, done));
  }
  /** Fetch the planet and Earth maps now (V55: after the loader, not at the end of the galaxy). */
  preloadWorlds() {
    this.solar.preload();
  }
  /** How far into the dive's fall we are (0..1), for the sound. */
  get fall() {
    return this.solar.worlds.fall;
  }

  /** Journey position: 0..1 the Big Bang, 1..2 the flight into our galaxy (V43), 2..3 the Sun to Earth (V32). */
  setProgress(c: number) {
    if (!this.pinned) this.target = c;
  }
  /** Land at c at once, with no flight through what lies before (coming back from a world). */
  jump(c: number) {
    if (!this.pinned) this.c = this.target = c;
  }

  private resize = () => {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = this.solar.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.solar.camera.updateProjectionMatrix();
  };

  private adapt: ReturnType<typeof adaptiveResolution>;
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = this.clock.getDelta();
    this.adapt.tick(dt);
    this.frame(Math.min(0.1, dt));
  };

  /** One frame: ease, update, render (the recorder calls this directly, one step per video frame). */
  frame(dt: number) {
    // Ease towards the scroll target (frame-rate independent).
    this.c += (this.target - this.c) * (1 - Math.exp(-dt * 6));
    if (Math.abs(this.target - this.c) < 1e-5) this.c = this.target;
    const pr = this.renderer.getPixelRatio();
    const view = { w: this.size.w * pr, h: this.size.h * pr };
    const g = Math.min(1, Math.max(0, this.c - 1));
    const s = Math.min(1, Math.max(0, this.c - 2));
    const t = this.clock.elapsedTime;
    this.bang.update(Math.min(1, this.c), t, view);
    // The Sun appears as the bright star dead ahead over the last moments in the galaxy.
    this.solar.update(s, Math.min(1, Math.max(0, (g - 0.9) / 0.1)), t, view);
    // From the solar part on, the galaxy's camera follows the solar one, so its stars keep moving.
    this.galaxy.update(
      Math.min(1, this.c),
      g,
      view,
      this.solar.skyDim,
      s > 0 ? this.solar.camera : null,
    );
    this.bang.fade(this.galaxy.webFade());
    this.composer.render(dt);
    // The words (V40), drawn over the finished frame so they stay crisp.
    this.words.update(
      this.c,
      this.clock.elapsedTime,
      dt,
      this.size.w / this.size.h,
      this.size.h * pr,
    );
    this.renderer.autoClear = false;
    this.renderer.render(this.words.scene, this.words.camera);
    this.renderer.autoClear = true;
    this.onFrame?.(this.c, dt);
    this.onWorlds?.(this.solar.worlds);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.resize);
    this.bang.dispose();
    this.galaxy.dispose();
    this.solar.dispose();
    this.words.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
