/**
 * The rainforest stage (v3): one WebGL renderer, one scene, the thin-lens camera from optics.ts.
 * The React layer (components/forest/ForestExperience.tsx) feeds it the scroll progress from
 * GSAP ScrollTrigger; it eases towards it, runs the physics and renders.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Optics } from "./optics";
import { buildOpening, type FrameInfo, type Load, type Tier } from "./opening";
import { buildDescent } from "./descent";
import { airLightGLSL, unpatchAir } from "./atmosphere";
import { makeBeams } from "@/lib/air";
import { aimShadow, restoreShadows, softShadows } from "@/lib/shadows";
import { TOTAL } from "./layout";
import { adaptiveResolution } from "@/lib/tier";
import { FocusPull, Lightning } from "@/lib/moments";

export type StageOptions = {
  tier: Tier;
  onProgress?: (loaded: number) => void;
  onFrame?: (info: FrameInfo, p: number) => void;
};

export class ForestStage {
  /** Key moments (V71): a brief focus pull onto the shot's subject. */
  readonly focus = new FocusPull();
  /** Distant lightning at dusk (V71). */
  readonly lightning = new Lightning();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, 0.01, 900);
  private optics: Optics;
  private clock = new THREE.Clock();
  private raf = 0;
  private target = 0;
  private p = 0;
  private update: ((p: number, dt: number, t: number) => import("./optics").Lens) | null = null;
  private info: FrameInfo | null = null;
  private manager = new THREE.LoadingManager();
  private disposed = false;
  /** Frames are drawn this much smaller than the screen (lib/taa.ts makes the full picture). */
  private scale = 1;
  ready: Promise<void>;
  private noDof = typeof location !== "undefined" && /dof=off/.test(location.search);

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: StageOptions,
  ) {
    const lite = opts.tier === "lite";
    this.scale = lite ? 0.75 : 1;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1 : 1.25));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    softShadows(this.renderer, lite);
    const optics = new Optics(this.renderer, lite ? 20 : 44, lite ? 14 : 26, lite ? 0 : 4, lite);
    this.optics = optics;
    this.manager.onProgress = (_url, loaded, total) =>
      opts.onProgress?.(loaded / Math.max(1, total));

    const gltfLoader = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder);
    const texLoader = new THREE.TextureLoader(this.manager);
    const hdrLoader = new HDRLoader(this.manager);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const load: Load = {
      gltf: (url) => gltfLoader.loadAsync(url),
      texture: async (url, srgb = false) => {
        const t = await texLoader.loadAsync(url);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        return t;
      },
      hdr: async (url) => {
        const t = await hdrLoader.loadAsync(url);
        t.mapping = THREE.EquirectangularReflectionMapping;
        const env = pmrem.fromEquirectangular(t).texture;
        t.dispose();
        return env;
      },
    };

    this.resize();
    window.addEventListener("resize", this.resize);
    const debugView = new URLSearchParams(location.search).get("view");
    this.ready = buildOpening(this.scene, this.camera, load, opts.tier, debugView).then(
      async (o) => {
        this.info = o.info;
        const descent = await buildDescent(this.scene, this.camera, load, opts.tier, {
          giantSpot: o.treeSpot,
          giant: o.giant,
          sunDir: o.sunDir,
          stand: o.stand,
          understory: o.understory,
          air: optics.air.scene,
        });
        const beams = makeBeams({
          lightGLSL: airLightGLSL(o.sunDir),
          reach: 44,
          steps: lite ? 9 : 24,
        });
        optics.air.volume = beams.mat;
        const sun = this.scene.children.find(
          (c) => (c as THREE.DirectionalLight).isDirectionalLight,
        ) as THREE.DirectionalLight;
        const ahead = new THREE.Vector3();
        // Chapters 01–02 load with the opening: nothing appears later out of nowhere.
        await descent.ready;
        // The opening runs its physics all the way; past it, the descent takes the camera.
        this.update = (p, dt, t) => {
          const lens = o.update(Math.min(p, 1), dt, t);
          descent.update(p, t, lens);
          // The sun's shadows fall wherever the lens is looking, as finely as the subject is close.
          const half = Math.min(15, Math.max(1.5, lens.focus * 1.15));
          this.camera.getWorldDirection(ahead).multiplyScalar(Math.min(lens.focus, half * 0.95));
          aimShadow(sun, o.sunDir, ahead.add(this.camera.position), half, 30, lite);
          beams.update(this.camera, o.sunDir, sun.color, descent.beams());
          o.info.stray = descent.stray();
          o.info.slow = descent.slow();
          o.info.frogNotes = descent.frogNotes();
          return lens;
        };
        pmrem.dispose();
        // Compile every shader before the first visible frame (no hitch on the first scroll).
        await this.optics.warm(this.scene, this.camera);
      },
    );
  }

  /** Global scroll progress, 0..TOTAL (0..1 is the opening, then one unit per chapter). */
  setProgress(p: number) {
    this.target = Math.min(TOTAL, Math.max(0, p));
  }

  start() {
    // A slow GPU gets a lower drawing resolution rather than a stuttering page (V56).
    const adapt = adaptiveResolution(
      this.scale,
      (r) => {
        this.scale = r;
        this.resize();
      },
      0.5,
    );
    let last = performance.now();
    const loop = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const now = performance.now();
      adapt.tick((now - last) / 1000);
      last = now;
      this.frame();
    };
    this.clock.start();
    loop();
  }

  /** Render one frame (also used by the screenshot scripts with a fixed progress). */
  frame(dtOverride?: number) {
    const dt = dtOverride ?? Math.min(this.clock.getDelta(), 1 / 15);
    const t = this.clock.elapsedTime;
    // Critically damped approach to the scroll position: smooth, but never far behind.
    this.p += (this.target - this.p) * (1 - Math.exp(-dt * 5));
    if (Math.abs(this.target - this.p) < 1e-4) this.p = this.target;
    if (!this.update) return;
    const lens = this.update(this.p, dt, t);
    this.focus.apply(lens);
    lens.flash = this.lightning.value();
    if (this.noDof) lens.fNumber = 1e4;
    this.optics.render(this.scene, this.camera, lens, t);
    if (this.info) this.opts.onFrame?.(this.info, this.p);
  }

  /** Jump straight to a progress value (no easing): used when the page loads mid-scroll. */
  snap(p: number) {
    this.target = this.p = Math.min(TOTAL, Math.max(0, p));
    this.optics.cut();
  }

  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    const { width: W, height: H } = this.canvas;
    this.optics.setSize(Math.round(W * this.scale), Math.round(H * this.scale), W, H);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.optics.dispose();
    unpatchAir();
    restoreShadows();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.renderer.dispose();
  }
}
