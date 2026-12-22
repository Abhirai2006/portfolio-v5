/**
 * The Sahara stage (V60): one renderer, the dunes, the sky through one day, and the same thin-lens
 * camera as the forest (forest/optics.ts). The page (components/sahara/SaharaExperience.tsx) feeds
 * it the scroll progress; it eases towards it and renders.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Optics, type Lens } from "@/forest/optics";
import { makeHaze } from "@/lib/air";
import { aimShadow, restoreShadows, softShadows } from "@/lib/shadows";
import { simplifierReady } from "@/forest/economy";
import { adaptiveResolution } from "@/lib/tier";
import { buildDunes } from "./dunes";
import { buildSky } from "./sky";
import { buildDawn } from "./dawn";
import { buildCaravan } from "./caravan";
import { buildAvalanche } from "./avalanche";
import { buildBeetle } from "./beetle";
import { buildArch } from "./arch";
import { buildPlateau } from "./plateau";
import { buildOasis } from "./oasis";
import { buildGrass, grassTime } from "./grass";
import { buildKsar } from "./ksar";
import { placeCamera } from "./journey";
import { hourAt, sunDirection, TOTAL } from "./layout";
import { FocusPull, within } from "@/lib/moments";

export type Tier = "high" | "lite";
/** Screen positions (0..1) of the things the page labels. */
export type FrameInfo = { stray: { x: number; y: number; visible: boolean }; tongues: number };
export type StageOptions = {
  tier: Tier;
  onProgress?: (loaded: number) => void;
  onFrame?: (info: FrameInfo, p: number) => void;
};

export class SaharaStage {
  /** Key moments (V71): a brief focus pull onto the shot's subject. */
  readonly focus = new FocusPull();
  /** Key moments (V71): slow motion for clock-driven motion (the sand slide); 1 is real time. */
  timeScale = 1;
  private meteor: { line: THREE.Line; t0: number; from: THREE.Vector3; dir: THREE.Vector3 } | null =
    null;

  /**
   * Key moment (V71): a meteor. A thin streak high in the night sky in front of the camera, crossing
   * about 15 degrees in 0.7 s, brightest mid-way, as real ones do. Fixed in the sky once it starts.
   */
  shootingStar() {
    if (
      this.meteor ||
      (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches)
    )
      return;
    const cam = this.camera;
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const right = new THREE.Vector3().crossVectors(fwd, cam.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const R = 600;
    const from = cam.position
      .clone()
      .addScaledVector(fwd, R)
      .addScaledVector(up, R * 0.3)
      .addScaledVector(right, -R * 0.2);
    const dir = right.clone().multiplyScalar(0.9).addScaledVector(up, -0.42).normalize();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    this.scene.add(line);
    this.meteor = { line, t0: performance.now(), from, dir };
  }

  private updateMeteor() {
    const m = this.meteor;
    if (!m) return;
    const s = (performance.now() - m.t0) / 1000;
    if (s > 0.9) {
      this.scene.remove(m.line);
      m.line.geometry.dispose();
      (m.line.material as THREE.Material).dispose();
      this.meteor = null;
      return;
    }
    const speed = 230;
    const head = m.from.clone().addScaledVector(m.dir, speed * s);
    const tail = head.clone().addScaledVector(m.dir, -Math.min(70, speed * s));
    const fade = Math.min(1, s / 0.12) * (1 - Math.min(1, Math.max(0, (s - 0.5) / 0.35)));
    const pos = m.line.geometry.getAttribute("position") as THREE.BufferAttribute;
    const col = m.line.geometry.getAttribute("color") as THREE.BufferAttribute;
    pos.setXYZ(0, head.x, head.y, head.z);
    pos.setXYZ(1, tail.x, tail.y, tail.z);
    col.setXYZ(0, 3 * fade, 3 * fade, 2.8 * fade);
    col.setXYZ(1, 0, 0, 0);
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.05, 1200);
  private optics: Optics;
  private clock = new THREE.Clock();
  private raf = 0;
  private target = 0;
  p = 0;
  private disposed = false;
  /** Frames are drawn this much smaller than the screen (lib/taa.ts makes the full picture). */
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
    this.resize();
    window.addEventListener("resize", this.resize);

    const dunes = buildDunes(this.scene, {
      center: new THREE.Vector2(0, 20),
      radius: 900,
      walk: { x0: -175, x1: 190, z0: -35, z1: 95 },
      lite,
    });
    const sky = buildSky(this.scene, {
      lite,
      pixelRatio: this.renderer.getPixelRatio() * this.scale,
    });
    const sunDir = new THREE.Vector3();
    const cam = sky.sun.shadow.camera;
    cam.near = 1;
    cam.far = 600;
    cam.updateProjectionMatrix();

    const manager = new THREE.LoadingManager();
    manager.onProgress = (_u, loaded, total) => opts.onProgress?.(loaded / Math.max(1, total));
    const gltf = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
    const renderer = this.renderer;
    const optics = this.optics;
    this.ready = (async () => {
      const texLoader = new THREE.TextureLoader(manager);
      const rockTex = (name: string, srgb = false) =>
        texLoader.loadAsync(`/3d/sahara/cliff_side_${name}.webp`).then((t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 4;
          if (srgb) t.colorSpace = THREE.SRGBColorSpace;
          return t;
        });
      const [
        fox,
        jerboa,
        camel,
        scarab,
        palm,
        ruin,
        rockDiff,
        rockNor,
        rockArm,
        rockDisp,
        outcrop,
        ...stones
      ] = await Promise.all([
        gltf.loadAsync("/3d/sahara/fennec.glb"),
        gltf.loadAsync("/3d/sahara/jerboa.glb"),
        gltf.loadAsync("/3d/sahara/dromedary.glb"),
        gltf.loadAsync("/3d/sahara/dung_beetle.glb"),
        gltf.loadAsync("/3d/sahara/date_palm.glb"),
        gltf.loadAsync("/3d/sahara/kenadsa.glb"),
        rockTex("diff", true),
        rockTex("nor"),
        rockTex("arm"),
        rockTex("disp"),
        gltf.loadAsync("/3d/sahara/sandstone_outcrop.glb"),
        gltf.loadAsync("/3d/sahara/boulder_a.glb"),
        gltf.loadAsync("/3d/sahara/boulder_b.glb"),
        gltf.loadAsync("/3d/sahara/boulders_c.glb"),
        gltf.loadAsync("/3d/sahara/stones.glb"),
      ]);
      await simplifierReady;
      const dawn = buildDawn(this.scene, { fox, jerboa });
      const caravan = buildCaravan(this.scene, camel);
      const avalanche = buildAvalanche(this.scene, { lite });
      const beetle = buildBeetle(this.scene, scarab);
      const rock = { diff: rockDiff, nor: rockNor, arm: rockArm, disp: rockDisp };
      buildArch(this.scene, { lite, rock });
      // The walk's lines past the rock (05 to 06, through the arch to 07), kept clear of stones.
      const V = (x: number, z: number) => new THREE.Vector2(x, z);
      buildPlateau(
        this.scene,
        { outcrop, stones, rock },
        {
          lite,
          keepClear: [
            [V(-70, -23.4), V(-98, -22)],
            [V(-98, -22), V(-154.5, 33.5)],
            [V(-96, -24), V(-152.5, 33.8)],
          ],
        },
      );
      const oasis = buildOasis(this.scene, palm, { lite });
      buildKsar(this.scene, ruin);
      buildGrass(this.scene, { lite });
      const sunCol = new THREE.Color();
      const hazeSun = new THREE.Color();
      const haze = makeHaze();
      optics.air.volume = haze.mat;
      optics.air.whole = true;
      const info: FrameInfo = { stray: { x: 0, y: 0, visible: false }, tongues: 0 };
      const v = new THREE.Vector3();
      this.update = (p, dt, t) => {
        const shot = placeCamera(this.camera, p);
        grassTime.value = t;
        sunDir.set(...sunDirection(hourAt(p)));
        sky.update(sunDir, t, this.camera.position);
        renderer.toneMappingExposure = sky.exposure;
        // The sun's shadow box follows what the camera looks at.
        // (As close as the subject is, so a jerboa's shadow is as sharp as a camel's.)
        const off = this.camera.position.distanceTo(shot.target);
        aimShadow(sky.sun, sunDir, shot.target, Math.min(70, Math.max(9, off * 1.5)), 300, lite);
        // Dust lies in the hollows and thins upwards.
        hazeSun.copy(sky.sun.color).multiplyScalar(sky.sun.visible ? sky.sun.intensity : 0);
        haze.update(this.camera, sunDir, (this.scene.fog as THREE.FogExp2).color, hazeSun, {
          density: 0.0018,
          from: Math.min(this.camera.position.y, shot.target.y) - 2,
          thin: 7,
        });
        dawn.update(p, dt, sunDir, this.snapNext);
        caravan.update(p, dt, this.snapNext);
        avalanche.update(p, dt * this.timeScale, this.snapNext);
        beetle.update(p, dt, this.snapNext);
        sunCol.copy(sky.sun.color).multiplyScalar(sky.sun.visible ? sky.sun.intensity * 0.4 : 0);
        oasis.update({
          time: t,
          sunDir,
          sunCol,
          light: sky.hemi.color.clone().add(sunCol),
          fog: this.scene.fog as THREE.FogExp2,
        });
        this.snapNext = false;
        // The stray camel's label: above its hump, while chapter 03's words are up.
        caravan.stray.getWorldPosition(v);
        v.y += 2.4;
        v.project(this.camera);
        info.stray.x = (v.x + 1) / 2;
        info.stray.y = (1 - v.y) / 2;
        info.stray.visible =
          p > 3.5 && p < 3.94 && v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
        info.tongues = avalanche.sliding();
        opts.onFrame?.(info, p);
        void dunes;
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
    const t = this.clock.elapsedTime;
    this.p += (this.target - this.p) * (1 - Math.exp(-dt * 5));
    if (Math.abs(this.target - this.p) < 1e-4) this.p = this.target;
    if (!this.update) return;
    const lens = this.update(this.p, dt, t);
    this.focus.apply(lens);
    // Heat shimmer (V71): the hot hours, late morning (04) to afternoon (06); only distant dunes waver.
    lens.heat = within(this.p, 4.55, 6.95, 0.15);
    this.updateMeteor();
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
