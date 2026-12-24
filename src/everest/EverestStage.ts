/**
 * The mountain's stage (V85): one renderer, the real ranges (range.ts), their light and air (thinair.ts),
 * the sea of cloud (clouds.ts), and one place of the climb at a time (places.ts, sets). The page
 * (components/everest/EverestExperience.tsx) feeds it the scroll progress.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Optics, type Lens } from "@/forest/optics";
import { aimShadow, restoreShadows, softShadows } from "@/lib/shadows";
import { adaptiveResolution } from "@/lib/tier";
import { FocusPull } from "@/lib/moments";
import { simplifierReady } from "@/forest/economy";
import { Ground } from "./heights";
import { air, outdoors, Shade } from "./thinair";
import { Range, skinUniforms } from "./range";
import { buildSky } from "./sky";
import { makeClouds } from "./clouds";
import { buildEagle } from "./eagle";
import { hourAt, Journey, MOON, PLACES } from "./places";
import { sunAt, TOTAL } from "./layout";
import { flagPass, forestEdge, geesePass, stupaNight, type Scene } from "./lower";
import {
  baseCamp,
  cornice,
  inTheIce,
  southCol,
  summit,
  warmRock,
  type Drift,
  type UpperKit,
} from "./upper";

export type Tier = "high" | "lite";
/** Place, metres above the sea, how much we are flying (0..1), and how far the gust has come (04). */
export type FrameInfo = { place: number; altitude: number; flying: number; gust: number };
export type StageOptions = {
  tier: Tier;
  onProgress?: (loaded: number) => void;
  onFrame?: (info: FrameInfo, p: number) => void;
};

export class EverestStage {
  readonly focus = new FocusPull();
  /** Slow motion for clock-driven motion; 1 is real time. */
  timeScale = 1;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150000);
  private optics: Optics;
  private shade: Shade;
  private clock = new THREE.Clock();
  private raf = 0;
  private target = 0;
  p = 0;
  private time = 4;
  private disposed = false;
  private scale = 1;
  private update: ((p: number, dt: number, t: number) => Lens) | null = null;
  private clouds: ReturnType<typeof makeClouds>;
  /** 5: the spider's jump (the page calls it as its moment comes). */
  leap: () => void = () => {};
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
    this.shade = new Shade(lite);
    this.clouds = makeClouds(lite);
    this.optics.air.volume = this.clouds.mat;
    this.resize();
    window.addEventListener("resize", this.resize);

    const sky = buildSky(this.scene, {
      lite,
      pixelRatio: this.renderer.getPixelRatio() * this.scale,
    });
    const cam = sky.sun.shadow.camera;
    cam.near = 1;
    cam.far = 400;
    cam.updateProjectionMatrix();

    const manager = new THREE.LoadingManager();
    manager.onProgress = (_u, loaded, total) => opts.onProgress?.(loaded / Math.max(1, total));
    const gltf = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
    const texLoader = new THREE.TextureLoader(manager);
    const renderer = this.renderer;
    const optics = this.optics;
    const model = (u: string) => gltf.loadAsync(`/3d/${u}.glb`);
    const tex = (n: string, o: { srgb?: boolean; once?: boolean } = {}) =>
      texLoader.loadAsync(`/3d/everest/${n}.webp`).then((t) => {
        if (o.srgb) t.colorSpace = THREE.SRGBColorSpace;
        if (!o.once) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        // (Maps of the region are read from their north-west corner, as they are stored.)
        else t.flipY = false;
        t.anisotropy = lite ? 2 : 8;
        t.needsUpdate = true;
        return t;
      });
    this.ready = (async () => {
      const [
        tahr,
        stupa,
        stones,
        boulder,
        rocks,
        fir,
        spider,
        raven,
        iceA,
        iceB,
        goose,
        yak,
        leopard,
        eagleFile,
        ground,
        tRelief,
        tGround,
        tTint,
        tRock,
        tRockN,
        tGravel,
        tGravelN,
        tSnowN,
      ] = await Promise.all([
        model("everest/tahr"),
        model("everest/stupa"),
        model("sahara/stones"),
        model("sahara/boulder_a"),
        model("sahara/boulder_b"),
        tex("fir", { srgb: true }),
        model("everest/spider"),
        model("everest/raven"),
        model("everest/ice_a"),
        model("everest/ice_b"),
        model("everest/goose"),
        model("everest/yak"),
        model("everest/leopard"),
        model("everest/eagle"),
        Ground.load(),
        tex(lite ? "relief_2k" : "relief_4k", { once: true }),
        tex(lite ? "ground_2k" : "ground_4k", { once: true }),
        tex("rock_tint", { srgb: true, once: true }),
        tex("rock_diff", { srgb: true }),
        tex("rock_nor"),
        tex("gravel_diff", { srgb: true }),
        tex("gravel_nor"),
        tex("snow_nor"),
      ]);
      const maps = ground.textures();
      for (const [k, t] of Object.entries(maps)) air[k as keyof typeof maps].value = t;
      air.tRelief.value = tRelief;
      const skin = { tGround, tTint, tRock, tRockN, tGravel, tGravelN, tSnowN };
      for (const [k, t] of Object.entries(skin)) skinUniforms[k as keyof typeof skin].value = t;
      const range = new Range(this.scene, (e, n) => ground.height(e, n), lite);
      await simplifierReady;
      const kit = (k: number): UpperKit => {
        const h = PLACES[k];
        const y0 = ground.height(h.e, h.n) + (h.lift ?? 0);
        return {
          land: (x, z) => ground.height(h.e + x, h.n - z) - y0,
          lite,
          models: { tahr, stupa, stones, boulder, rocks, goose, yak, leopard },
          fir,
          high: { spider, raven, iceA, iceB },
        };
      };
      const rock = warmRock(kit(5), 96);
      const scenes: (Scene & { drift?: Drift })[] = [
        forestEdge(kit(0), { bearing: 57, animal: false }),
        forestEdge(kit(1), { bearing: 136, animal: true }),
        stupaNight(kit(2), 138),
        geesePass(kit(3)),
        flagPass(kit(4), 42),
        rock,
        baseCamp(kit(6), 112),
        inTheIce(kit(7), 104),
        cornice(kit(8), 4),
        southCol(kit(9), 345, PLACES[9]),
        summit(kit(10), 90),
      ];
      this.leap = () => rock.leap();
      for (const s of scenes) this.scene.add(s.group);
      const DUCK = [90, 90, 70, 110, 80, 40, 75, 70, 62, 80, 46];
      const eagle = buildEagle(this.scene, eagleFile);
      outdoors(this.scene);

      const sunDir = new THREE.Vector3();
      const info: FrameInfo = { place: 0, altitude: 0, flying: 0, gust: 0 };
      const journey = new Journey((e, n) => ground.height(e, n));
      const moonTo = new THREE.Vector3();
      let place = -1;
      this.update = (p, dt, t) => {
        journey.tick(dt, p);
        const shot = journey.place(this.camera, p);
        const here = PLACES[shot.place];
        if (shot.place !== place) {
          place = shot.place;
          air.uHere.value.set(here.e, ground.height(here.e, here.n) + (here.lift ?? 0), here.n);
          scenes.forEach((s, i) => i !== place && (s.group.visible = false));
          this.clouds.layer.set(...here.sea);
          optics.cut();
        }
        const eye = this.camera.position;
        const [e0, n0] = [here.e + eye.x, here.n - eye.z];
        // High up, the hand-made ground of a place is smaller than a pixel of the real one: it stays away.
        const near = shot.flying === 0 || shot.altitude - ground.height(e0, n0) < 520;
        scenes[place].group.visible = near;
        range.uniforms.uDuck.value = near ? DUCK[place] : 0.01;
        range.settle(
          e0,
          n0,
          shot.flying > 0 ? Math.max(0, shot.altitude - ground.height(e0, n0)) : 0,
        );
        air.uClock.value = t;
        sunDir.set(...sunAt(hourAt(p) % 24));
        sky.update(sunDir, t, this.camera.position);
        // Snow and bright rock all round throw light back into the shadows.
        sky.hemi.intensity *= shot.place === 9 ? 2.3 : 1.45;
        air.uPool.value.copy(sky.hemi.color).multiplyScalar(0.62 * Math.min(1, sky.hemi.intensity));
        // Above Base Camp what lies below is snow: the light it throws up has the colour of the sky.
        if (here.snowy) sky.hemi.groundColor.lerp(sky.hemi.color, here.snowy);
        // By night the moon takes the sun's place: the same light, thrown back by grey rock, a little bluer to us.
        // (Not on the last night: the climbers leave the South Col under the stars alone.)
        const down = THREE.MathUtils.smoothstep(-sunDir.y, 0.14, 0.24);
        if (down > 0 && p < 8.5) {
          const { az, el } = MOON;
          const a = THREE.MathUtils.degToRad(az);
          const e = THREE.MathUtils.degToRad(el);
          moonTo.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
          sunDir.copy(moonTo);
          sky.sun.visible = true;
          sky.sun.color.setRGB(0.6, 0.74, 1);
          sky.sun.intensity = 0.42 * down;
        }
        air.uSunTo.value.copy(sunDir);
        this.shade.update(renderer);
        const off = eye.distanceTo(shot.target);
        aimShadow(sky.sun, sunDir, shot.target, Math.min(60, Math.max(0.6, off * 1.4)), 200, lite);
        const lit = sky.sun.visible ? sky.sun.intensity : 0;
        air.uAirCol.value.copy(sky.haze).multiplyScalar(0.92);
        air.uAirSun.value
          .copy(sky.sun.color)
          .multiplyScalar(lit * (0.12 + 0.16 * THREE.MathUtils.smoothstep(sunDir.y, 0.05, 0.4)));
        this.clouds.lit.copy(sky.sun.color).multiplyScalar(lit * 0.62);
        this.clouds.dim.copy(sky.haze).multiplyScalar(0.75);
        this.clouds.update(this.camera);
        renderer.toneMappingExposure = sky.exposure;
        range.update(this.camera);
        const leg = shot.leg;
        eagle.update(this.camera, leg?.to ?? -1, leg?.f ?? 0, leg?.heading ?? sunDir, t);
        const scene = scenes[place];
        scene.update?.(p, dt, t, journey);
        if (scene.drift) {
          scene.drift.uLitBy.value.copy(sky.sun.color).multiplyScalar(lit * 0.3);
          scene.drift.uSkyBy.value.copy(sky.hemi.color).multiplyScalar(0.55);
          scene.drift.uPx.value =
            (this.canvas.height * this.scale) /
            (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
        }
        this.snapNext = false;
        info.place = shot.place;
        info.altitude =
          shot.flying > 0 || here.travel ? shot.altitude : ground.height(here.e, here.n);
        info.flying = shot.flying;
        info.gust = THREE.MathUtils.smoothstep(p, 4.42, 4.76);
        opts.onFrame?.(info, p);
        return { focus: Math.min(shot.focus, 1000), fNumber: shot.fNumber };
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
    this.shade.dispose();
    this.clouds.dispose();
    for (const u of [
      air.tNear,
      air.tWide,
      air.tNearN,
      air.tWideN,
      air.tRelief,
      ...Object.values(skinUniforms),
    ]) {
      u.value?.dispose();
      u.value = null;
    }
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
