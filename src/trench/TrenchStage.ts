/**
 * The stage of the dive into the Mariana Trench (V98): one renderer, the sea (sea.ts, surface.ts, light.ts),
 * the places on the way down, and the same thin-lens camera as the other worlds (forest/optics.ts). The page
 * (components/trench/TrenchExperience.tsx) feeds it the scroll progress.
 */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Optics, type Lens } from "@/forest/optics";
import { makeBeams } from "@/lib/air";
import { aimShadow, restoreShadows, softShadows } from "@/lib/shadows";
import { adaptiveResolution } from "@/lib/tier";
import { FocusPull } from "@/lib/moments";
import { lampLit } from "./animals";
import { Caustics, immerse, sea, SEA_GLSL, seaUniforms } from "./sea";
import { buildSurface } from "./surface";
import { buildLight } from "./light";
import { buildSnow } from "./snow";
import { placeCamera } from "./dive";
import { buildBoat, buildRising, buildWhales } from "./open";
import { buildJelly } from "./jelly";
import { buildGlass, buildLanterns, buildSperm, buildString } from "./dark";
import { buildAngler, buildHouse, buildPassers } from "./deeper";
import { buildVent } from "./vent";
import { buildBottom, buildBuilders, buildSnailfish } from "./hadal";
import { depthAt, TOTAL } from "./layout";

const MODELS = [
  "boat",
  "humpback",
  "manta",
  "jelly",
  "viper",
  "nano",
  "sperm",
  "cysti",
  "colony",
  "goblin",
  "gulper",
  "angler",
  "dumbo",
  "vent",
  "rov",
  "amphi2",
  "mite",
] as const;

export type Tier = "high" | "lite";
/** Metres down, and how much we are falling (0..1). */
export type FrameInfo = { depth: number; falling: number };
export type StageOptions = {
  tier: Tier;
  onProgress?: (loaded: number) => void;
  onFrame?: (info: FrameInfo, p: number) => void;
};

export class TrenchStage {
  readonly focus = new FocusPull();
  /** Slow motion for clock-driven motion; 1 is real time. */
  timeScale = 1;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 1, 0.03, 1400);
  private optics: Optics;
  private caustics: Caustics;
  private clock = new THREE.Clock();
  private raf = 0;
  private target = 0;
  p = 0;
  private time = 4;
  private disposed = false;
  private scale = 1;
  private update: ((p: number, dt: number, t: number) => Lens) | null = null;
  ready: Promise<void>;
  private snapNext = true;
  private noDof = typeof location !== "undefined" && /dof=off/.test(location.search);

  constructor(
    private canvas: HTMLCanvasElement,
    opts: StageOptions,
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
    softShadows(this.renderer, lite);
    this.optics = new Optics(this.renderer, lite ? 20 : 40, lite ? 12 : 22, lite ? 0 : 4, lite);
    this.caustics = new Caustics(lite);
    this.resize();
    window.addEventListener("resize", this.resize);

    const light = buildLight(this.scene, lite);
    const surface = buildSurface(this.scene, lite);
    const snow = buildSnow(this.scene, lite);
    const beams = makeBeams({
      reach: 26,
      steps: lite ? 14 : 26,
      uniforms: seaUniforms(),
      lightGLSL: `${SEA_GLSL.replace(/cameraPosition/g, "uEye")}
        float airLight(vec3 w){ if (w.y > -0.05) return 0.0;
          vec2 at = (w.xz + uSunIn.xz / max(uSunIn.y, 0.3) * -w.y) / 9.0;
          float n = texture2D(tNet, at, 2.6).r; return max(n - 0.72, 0.0) * 1.7 * exp(w.y * 0.055); }`,
    });
    this.optics.air.volume = beams.mat;

    const manager = new THREE.LoadingManager();
    manager.onProgress = (_u, loaded, total) => opts.onProgress?.(loaded / Math.max(1, total));
    const gltf = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
    const texLoader = new THREE.TextureLoader(manager);
    const renderer = this.renderer;
    const optics = this.optics;
    const model = (n: string) => gltf.loadAsync(`/3d/trench/${n}.glb`);
    this.ready = (async () => {
      const [sand, sandN, ...got] = await Promise.all([
        texLoader.loadAsync("/3d/trench/sand_diff.webp"),
        texLoader.loadAsync("/3d/trench/sand_nor.webp"),
        ...MODELS.map(model),
      ]);
      sand.colorSpace = THREE.SRGBColorSpace;
      for (const t of [sand, sandN]) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = lite ? 2 : 8;
      }
      const f = Object.fromEntries(MODELS.map((n, i) => [n, got[i]])) as Record<
        (typeof MODELS)[number],
        GLTF
      >;
      const skin = { sand, sandN };
      const boat = buildBoat(this.scene, f.boat);
      const whales = buildWhales(this.scene, f.humpback, f.manta);
      const rising = buildRising(this.scene, lite);
      const jelly = buildJelly(this.scene, f.jelly, lite);
      const lanterns = buildLanterns(this.scene, lite);
      const string = buildString(this.scene, f.nano, lite);
      const sperm = buildSperm(this.scene, f.sperm);
      const clear = buildGlass(this.scene, f.cysti);
      const house = buildHouse(this.scene, { colony: f.colony, shrimp: f.amphi2 }, skin, lite);
      const passers = buildPassers(this.scene, f);
      const angler = buildAngler(this.scene, f.angler, lite);
      const vent = buildVent(this.scene, { vent: f.vent, rov: f.rov, shrimp: f.mite }, skin, lite);
      const snailfish = buildSnailfish(this.scene);
      const builders = buildBuilders(this.scene, { amphipod: f.amphi2 }, skin, lite);
      const bottom = buildBottom(this.scene, { amphipod: f.mite }, skin, lite);
      // The diver's lamp: under water, colour close up needs one, and far down there is no other light.
      const lamp = new THREE.SpotLight(0xfff3e2, 0, 5, 0.75, 0.9, 2);
      this.scene.add(lamp, lamp.target);
      immerse(this.scene);

      const beamCol = new THREE.Color();
      const sunLit = new THREE.Color();
      const v = new THREE.Vector3();
      const info: FrameInfo = { depth: 0, falling: 0 };
      this.update = (p, dt, t) => {
        const shot = placeCamera(this.camera, p, t);
        const eye = this.camera.position;
        sea.uSeaTime.value = t;
        sea.uSplit.value = eye.y > -0.75 ? 1 : 0;
        light.update(p, eye.y);
        renderer.toneMappingExposure = light.exposure;
        if (eye.y > -70) this.caustics.render(renderer);
        const off = eye.distanceTo(shot.target);
        aimShadow(
          light.sun,
          sea.uSunIn.value,
          shot.target,
          Math.min(16, Math.max(1.4, off * 1.5)),
          45,
          lite,
        );
        surface.update(this.camera);
        surface.mesh.visible = eye.y > -90;
        snow.update(light.sun, this.camera, this.canvas.height * this.scale);
        beamCol.copy(sea.uGlow.value).multiplyScalar(0.8);
        beams.update(this.camera, sea.uSunIn.value, beamCol, eye.y < -0.4 ? 0.05 * light.beams : 0);
        const px = snow.px;
        sunLit.copy(light.sun.color).multiplyScalar(light.sun.intensity * 0.3);
        // Held out on an arm towards the subject, up and to the left: what is behind it falls dark.
        const near = Math.min(2.4, off);
        v.set(-0.5, 0.62, 0)
          .multiplyScalar(Math.min(1.1, near) * 0.62)
          .applyQuaternion(this.camera.quaternion);
        lamp.position.copy(eye).lerp(shot.target, 0.42).add(v);
        lamp.target.position.copy(shot.target);
        // (On the open floor it is carried high, and throws wide.)
        const wide = THREE.MathUtils.smoothstep(shot.reach, 5, 16);
        lamp.angle = 0.75 + 0.45 * wide;
        if (wide > 0) lamp.position.lerp(v.set(eye.x - 0.7, eye.y + 1.5, eye.z + 0.2), wide);
        lamp.distance = shot.reach;
        // (For the wall it is turned up, held out to one side, and carries as far as it must.)
        lamp.position.lerp(
          v.set(-1.6, 1.3, 0).applyQuaternion(this.camera.quaternion).add(eye),
          shot.cliff,
        );
        const cast = lamp.position.distanceTo(shot.target);
        const far = THREE.MathUtils.lerp(Math.min(2.4, cast), cast, shot.cliff);
        lamp.angle += 0.12 * shot.cliff;
        lamp.intensity = shot.lamp * (2.3 + 0.9 * shot.cliff) * far * far;
        lampLit.value.setRGB(1, 0.95, 0.88).multiplyScalar(shot.lamp * 1.5);
        snow.lamp(shot.lamp, shot.falling, depthAt(eye.y));
        boat.update(p, t, this.camera.aspect < 0.8);
        whales.update(p, dt, t);
        rising.update(p, px);
        jelly.update(p, dt, t, sunLit, this.snapNext);
        lanterns.update(p, dt);
        string.update(p, t, px);
        sperm.update(p, dt, t);
        clear.update(p, t);
        house.update(p, t);
        passers.update(p, dt, t, this.camera);
        angler.update(p, dt, t);
        vent.update(p, dt, t);
        snailfish.update(p, dt, t);
        builders.update(p, t);
        bottom.update(p, t);
        this.snapNext = false;
        info.depth = depthAt(shot.y);
        info.falling = shot.falling;
        opts.onFrame?.(info, p);
        return { focus: shot.focus, fNumber: shot.fNumber };
      };
      await optics.warm(this.scene, this.camera);
    })();
  }

  /** Global scroll progress, 0..TOTAL. */
  setProgress(p: number) {
    this.target = Math.min(TOTAL, Math.max(0, p));
  }

  start() {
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

  /** Render one frame (the screenshot scripts call it with a fixed step). */
  frame(dtOverride?: number) {
    const dt = dtOverride ?? Math.min(this.clock.getDelta(), 1 / 15);
    const t = (this.time += dt * this.timeScale);
    this.p += (this.target - this.p) * (1 - Math.exp(-dt * 5));
    if (Math.abs(this.target - this.p) < 1e-4) this.p = this.target;
    if (!this.update) return;
    const lens = this.update(this.p, dt * this.timeScale, t);
    this.focus.apply(lens);
    if (this.noDof) lens.fNumber = 1e4;
    this.optics.render(this.scene, this.camera, lens, t);
  }

  snap(p: number) {
    this.target = this.p = Math.min(TOTAL, Math.max(0, p));
    this.optics.cut();
    this.snapNext = true;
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
    restoreShadows();
    this.optics.dispose();
    this.caustics.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh || (o as THREE.Points).isPoints) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });
    this.renderer.dispose();
  }
}
