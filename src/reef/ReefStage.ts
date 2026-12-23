/**
 * The reef's stage (V83): one renderer, the sea (sea.ts, surface.ts), the reef (ground.ts, garden.ts),
 * the animals of each chapter, and the same thin-lens camera as the other worlds (forest/optics.ts).
 * The page (components/reef/ReefExperience.tsx) feeds it the scroll progress.
 */
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Optics, type Lens } from "@/forest/optics";
import { makeBeams } from "@/lib/air";
import { aimShadow, restoreShadows, softShadows } from "@/lib/shadows";
import { simplifierReady } from "@/forest/economy";
import { adaptiveResolution } from "@/lib/tier";
import { FocusPull } from "@/lib/moments";
import { Caustics, immerse, sea, SEA_GLSL, seaUniforms } from "./sea";
import { buildSurface } from "./surface";
import { buildGround } from "./ground";
import { buildGarden, CORALS, type CoralName } from "./garden";
import { buildLight } from "./light";
import { buildSnow } from "./snow";
import { buildCay } from "./cay";
import { AT, placeCamera } from "./journey";
import { dressSets } from "./sets";
import { buildTurtle } from "./turtle";
import { buildPassers, buildSchool, fishBody, fishMaterial, shoalOf } from "./fish";
import { buildColony } from "./colony";
import { buildAnemone } from "./anemone";
import { buildCrab, buildLobster, buildMantis } from "./dwellers";
import { buildJelly } from "./jelly";
import { buildSparks, buildSpawn, swimmerAt, SWIMMERS } from "./night";
import { buildBoat, buildDeep, buildTerrace, buildWanderers, type DeepFiles } from "./deep";
import { depthAt, TOTAL } from "./layout";

const DEEP = [
  "boat",
  "wreck",
  "bottles",
  "net",
  "manta",
  "blacktip",
  "humpback",
  "angler",
  "dumbo",
  "nautilus",
  "isopod",
] as const;

export type Tier = "high" | "lite";
export type FrameInfo = { depth: number };
export type StageOptions = {
  tier: Tier;
  onProgress?: (loaded: number) => void;
  onFrame?: (info: FrameInfo, p: number) => void;
};

export class ReefStage {
  readonly focus = new FocusPull();
  /** Slow motion for clock-driven motion; 1 is real time. */
  timeScale = 1;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 1, 0.04, 1400);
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
  /** 05: the mantis shrimp's blow (the page calls it as its moment comes). */
  strike: () => void = () => {};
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
    const model = (n: string) => gltf.loadAsync(`/3d/reef/${n}.glb`);
    const tex = (n: string, srgb = false) =>
      texLoader.loadAsync(`/3d/reef/${n}.webp`).then((t) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        return t;
      });
    this.ready = (async () => {
      const [
        rock,
        rockN,
        sand,
        sandN,
        flatback,
        trevally,
        fusilier,
        clownfish,
        lobster,
        goniastrea,
        mantis,
        moon,
        decorator,
        coralsFar,
        corals,
        beyond,
      ] = await Promise.all([
        tex("rock_diff", true),
        tex("rock_nor"),
        tex("sand_diff", true),
        tex("sand_nor"),
        model("flatback"),
        model("trevally"),
        model("fusilier"),
        model("clownfish"),
        model("lobster"),
        model("goniastrea"),
        model("mantis"),
        model("jelly"),
        model("decorator"),
        model("corals_far"),
        Promise.all(CORALS.map((n) => model(n))),
        Promise.all(DEEP.map((n) => model(n))),
      ]);
      await simplifierReady;
      const files = Object.fromEntries(CORALS.map((n, i) => [n, corals[i]])) as Record<
        CoralName,
        GLTF
      >;
      const deepFiles = Object.fromEntries(DEEP.map((n, i) => [n, beyond[i]])) as DeepFiles;
      buildGround(this.scene, { rock, rockN, sand, sandN }, lite);
      const garden = buildGarden(this.scene, files, coralsFar, lite);
      const { sources } = dressSets(this.scene, garden, lite);
      const cay = buildCay(this.scene, lite);
      const turtle = buildTurtle(this.scene, flatback);
      const lobsterAt = buildLobster(this.scene, lobster);
      lobsterAt.group.position.copy(AT.ledge);
      lobsterAt.group.rotation.y = -0.75;
      const school = buildSchool(this.scene, trevally, lite);
      const passers = buildPassers(this.scene, fusilier, clownfish, lite);
      const colony = buildColony(this.scene, goniastrea, lite);
      const shrimp = buildMantis(this.scene, mantis);
      this.strike = () => shrimp.strike();
      const anemone = buildAnemone(this.scene, clownfish, lite);
      const jelly = buildJelly(this.scene, moon, lite);
      const crab = buildCrab(this.scene, decorator, lite);
      const sparks = buildSparks(this.scene, lite);
      const spawn = buildSpawn(this.scene, sources, lite);
      const boat = buildBoat(this.scene, deepFiles.boat);
      const wanderers = buildWanderers(this.scene, deepFiles);
      const terrace = buildTerrace(this.scene, deepFiles, lite);
      const abyss = buildDeep(this.scene, deepFiles, lite);
      // The fish whose wakes light the plankton (09): the same trevally, now that it is dusk and the
      // school has broken up to feed.
      const dusk = fishBody(trevally, 0.5);
      const swimmers = shoalOf(
        this.scene,
        dusk.geo,
        fishMaterial(dusk.mat, { length: 0.5, amp: 0.06, silver: 0.8 }),
        SWIMMERS,
      );
      // The photographer's light: under water, colour close up needs one.
      const lamp = new THREE.SpotLight(0xfff1dc, 0, 5, 0.75, 0.9, 2);
      this.scene.add(lamp, lamp.target);
      immerse(this.scene);

      const beamCol = new THREE.Color();
      const sunLit = new THREE.Color();
      const v = new THREE.Vector3();
      const w = new THREE.Vector3();
      const info: FrameInfo = { depth: 0 };
      this.update = (p, dt, t) => {
        const shot = placeCamera(this.camera, p, t);
        const eye = this.camera.position;
        sea.uSeaTime.value = t;
        sea.uSplit.value = eye.y > -0.75 ? 1 : 0;
        light.update(p);
        renderer.toneMappingExposure = light.exposure * shot.light;
        this.caustics.render(renderer);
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
        snow.update(light.sun, this.camera, this.canvas.height * this.scale);
        beamCol.copy(sea.uGlow.value).multiplyScalar(0.7);
        beams.update(this.camera, sea.uSunIn.value, beamCol, eye.y < -0.4 ? 0.05 * light.beams : 0);
        const px = snow.px;
        sunLit.copy(light.sun.color).multiplyScalar(light.sun.intensity * 0.3);
        // Held out on an arm towards the subject, up and to the left: what is behind it falls dark.
        v.set(-0.5, 0.62, 0)
          .multiplyScalar(Math.min(1.1, off) * 0.62)
          .applyQuaternion(this.camera.quaternion);
        lamp.position.copy(eye).lerp(shot.target, 0.42).add(v);
        lamp.target.position.copy(shot.target);
        lamp.distance = p > 10 ? 11 : 5;
        lamp.intensity =
          shot.lamp * 2.3 * Math.pow(Math.min(2.4, lamp.position.distanceTo(shot.target)), 2);
        garden.update(this.camera);
        cay.update(eye.y, t);
        turtle.update(p, dt, t);
        lobsterAt.update(p, t);
        school.update(p, dt);
        passers.update(p, dt, t);
        colony.update(p);
        shrimp.update(p, dt, t, sunLit, px);
        anemone.update(p, dt, t);
        jelly.update(p, dt, t, sunLit, this.snapNext);
        crab.update(p, t);
        sparks.update(p);
        boat.update(p, t, this.camera.aspect < 0.8);
        wanderers.update(p, dt, t);
        terrace.update(p, t);
        abyss.update(p, dt, t, px);
        swimmers.mesh.visible = p > 10.15;
        if (swimmers.mesh.visible) {
          for (let i = 0; i < SWIMMERS; i++) {
            swimmerAt(i, t, v, w);
            swimmers.put(i, w, v, 0.9 + i * 0.05, dt * 7, 0.1);
          }
          swimmers.done();
        }

        // (After dark the bundles are lit by the diver's lamp.)
        if (p > 10) sunLit.setRGB(1, 0.93, 0.82).multiplyScalar(0.62);
        spawn.update(p, sunLit, px);
        this.snapNext = false;
        info.depth = depthAt(p, -eye.y);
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
