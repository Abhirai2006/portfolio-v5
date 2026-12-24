/**
 * The figure shop (V95): one renderer, the street, the room and the things in it, seen through the same lens
 * as the worlds (forest/optics.ts). The page feeds it the scroll; it can also pick a thing up.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { Optics } from "@/forest/optics";
import { adaptiveResolution } from "@/lib/tier";
import { shelf } from "@/data/anime";
import { SHELF, SHOP, STAND, TOTAL } from "./layout";
import { ITEMS } from "./items";
import { placeCamera } from "./journey";
import { books } from "@/data/manga";
import { coverSheet } from "./art";
import { buildFigures, shopMaterial, type Shown } from "./figures";
import { buildRoom } from "./room";
import { buildClaw, buildLanterns, buildMerch, buildStand, scatter } from "./extras";
import { buildCapsules, buildRain, buildRoad, night } from "./street";

const DIR = "/3d/shop/";
export type Pick = { anime: string; name: string | null };
export type StageOptions = {
  tier: "high" | "lite";
  onProgress?: (loaded: number) => void;
  onFrame?: (p: number) => void;
};

/** The ones small and soft enough for the claw machine. */
const TOYS = ["frieren-plush", "pochita", "okarun", "anya", "rimuru", "chopper"];

export class ShopStage {
  ready: Promise<void>;
  /** Everything inside is loaded (the windows come first). */
  stocked: Promise<void>;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  private optics: Optics;
  private clock = new THREE.Clock(false);
  private p = 0;
  private target = 0;
  private raf = 0;
  private disposed = false;
  private scale: number;
  private update:
    ((p: number, dt: number, t: number) => { focus: number; fNumber: number }) | null = null;
  private shown: Shown[] = [];
  private boxes: THREE.InstancedMesh | null = null;
  private books: THREE.InstancedMesh | null = null;
  private art: ReturnType<typeof coverSheet>[] = [];
  private boxAt: THREE.Vector3[] = [];
  private hot = -1;
  private held: {
    mid: THREE.Vector3;
    front: THREE.Vector3;
    tall: number;
    one: Shown | null;
  } | null = null;
  private hold = 0;
  private turned = 0;
  private ray = new THREE.Raycaster();

  constructor(
    private canvas: HTMLCanvasElement,
    opts: StageOptions,
  ) {
    const lite = opts.tier === "lite";
    const renderer = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    }));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Things on a shelf stand still: their shadows are drawn again only when something changes.
    renderer.shadowMap.autoUpdate = false;
    this.scale = lite ? 0.75 : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1 : 1.25));
    const optics = (this.optics = new Optics(
      renderer,
      lite ? 16 : 32,
      lite ? 9 : 16,
      lite ? 0 : 4,
      lite,
    ));
    optics.glare = 0.62;
    optics.glareFrom = 1.15;
    this.scene.background = new THREE.Color(0x04060c);
    this.scene.fog = new THREE.Fog(0x05070e, 9, 26);
    this.camera.layers.enable(1);
    this.resize();
    window.addEventListener("resize", this.resize);

    const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const tex = new THREE.TextureLoader();
    const first = ITEMS.filter((i) => i.stop <= 2);
    const rest = ITEMS.filter((i) => i.stop > 2);
    let got = 0;
    const want = first.length + 3 + 2;
    const count = <T>(x: Promise<T>) =>
      x.then((v) => {
        opts.onProgress?.(++got / want);
        return v;
      });
    const model = (n: string) => gltf.loadAsync(DIR + n + ".glb");
    let stock: (v: void) => void = () => {};
    this.stocked = new Promise((r) => (stock = r));

    this.ready = (async () => {
      const [signs, covers, cards, props, files] = await Promise.all([
        count(tex.loadAsync(DIR + "signs.webp")),
        count(tex.loadAsync(DIR + "covers.webp")),
        count(tex.loadAsync(DIR + "cards.webp")),
        Promise.all(["vending", "aircon"].map((n) => count(model(n)))),
        Promise.all(first.map((i) => count(model(i.file)))),
      ]);
      if (this.disposed) return;
      const scene = this.scene;
      covers.colorSpace = THREE.SRGBColorSpace;
      covers.anisotropy = 8;
      // The real covers go on over the drawn ones once the shop is standing.
      const size = lite ? { w: 160, h: 240 } : { w: 256, h: 384 };
      const boxArt = coverSheet({
        ...size,
        cols: 10,
        rows: 6,
        urls: shelf.map((a) => a.poster?.replace("/medium.", "/small.") ?? null),
        under: covers.image as CanvasImageSource,
        onMore: () => {},
      });
      const bookArt = coverSheet({
        ...size,
        cols: 10,
        rows: 6,
        urls: books.map((b) => b.cover),
        onMore: () => {},
      });
      this.art = [boxArt, bookArt];
      const room = buildRoom(scene, {
        signs,
        covers: boxArt.tex,
        books: bookArt.tex,
        bookCount: books.length,
        count: shelf.length,
        lite,
      });
      this.boxes = room.boxes;
      this.boxAt = room.home;
      this.books = room.front;
      buildStand(scene);
      buildLanterns(scene);
      const merch = buildMerch(scene, { signs, covers, posters: boxArt.tex, lite });
      const claw = buildClaw(scene, signs);
      const road = buildRoad(scene, lite);
      const rain = buildRain(scene, lite);
      const set = (
        g: THREE.Object3D,
        tall: number,
        x: number,
        y: number,
        z: number,
        ry: number,
      ) => {
        const b = new THREE.Box3().setFromObject(g, true);
        const h = new THREE.Group();
        const c = b.getCenter(new THREE.Vector3());
        g.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
        h.add(g);
        h.scale.setScalar(tall / (b.max.y - b.min.y));
        h.position.set(x, y, z);
        h.rotation.y = ry;
        g.traverse((o) => {
          o.castShadow = o.receiveShadow = true;
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          // (No drink maker's board on the machine.)
          if (m && /_sign_/.test(m.name)) o.visible = false;
          if (m) {
            const k = shopMaterial(m, false);
            k.emissiveIntensity = Math.min(k.emissiveIntensity, 0.55);
            (o as THREE.Mesh).material = k;
          }
        });
        scene.add(h);
        return h;
      };
      set(props[0].scene, 1.83, 4.62, 0, 0.55, -Math.PI / 2 - 0.08);
      buildCapsules(scene, -4.72, 0.36, 3);
      set(props[1].scene, 0.62, -3.35, 3.72, 0.38, 0);

      // ── Light ──────────────────────────────────────────────────────────────────────────────────
      const sky = new THREE.HemisphereLight(0x3a4a78, 0x1a1512, 0.55);
      scene.add(sky);
      const inside = [-1.9, -4.6, -7.2, -9.4].map((z) => {
        const l = new THREE.PointLight(0xffe2bd, 4.4, 7, 1.5);
        l.position.set(-0.1, 2.35, z);
        scene.add(l);
        return l;
      });
      void inside;
      const pink = new THREE.PointLight(0xff4d88, 9, 6, 1.8);
      pink.position.set(3.5, 3.0, 1.2);
      const cyan = new THREE.PointLight(0x47c6ff, 7, 6, 1.8);
      cyan.position.set(0, 3.0, 1.25);
      const spill = new THREE.PointLight(0xffd6a0, 5, 4.5, 1.8);
      spill.position.set(0, 1.7, 0.9);
      const can = new THREE.PointLight(0xd8ecff, 1.3, 2.6, 1.8);
      can.position.set(4.5, 1.35, 1.35);
      // A street lamp, further up on the left.
      const lamp = new THREE.PointLight(0xffb066, 9, 9, 1.7);
      lamp.position.set(-6.2, 3.6, 2.6);
      scene.add(pink, cyan, spill, can, lamp);
      // The shelves' own strips, on the faces of what stands there.
      const face = new THREE.PointLight(0xfff0dc, 0, 3.4, 1.4);
      face.position.set(-1.6, 1.75, SHELF.bays[0]);
      scene.add(face);
      // Three lamps with shadows, always on, so the materials never have to be built again. The two over the
      // windows go in with us: one follows us along the shelves, the other lights the merch.
      const spot = (
        x: number,
        y: number,
        z: number,
        tx: number,
        ty: number,
        tz: number,
        power: number,
        angle: number,
      ) => {
        const l = new THREE.SpotLight(0xfff0dc, power, 6, angle, 0.7, 1.6);
        l.position.set(x, y, z);
        l.target.position.set(tx, ty, tz);
        l.castShadow = true;
        l.shadow.mapSize.setScalar(lite ? 1024 : 2048);
        l.shadow.camera.near = 0.2;
        l.shadow.bias = -0.0004;
        l.shadow.normalBias = 0.006;
        l.shadow.radius = 5;
        scene.add(l, l.target);
        return l;
      };
      const mid = (SHOP.window.from + SHOP.window.to) / 2;
      const lampL = spot(-mid - 0.35, 2.28, 0.28, -mid + 0.05, 0.6, -0.62, 7.5, 0.86);
      const lampR = spot(mid + 0.35, 2.28, 0.28, mid - 0.05, 0.6, -0.62, 7.5, 0.86);
      // The big one has its own, from the front and high up; and so has the merch.
      const lampB = spot(STAND.x - 1.15, 3.1, STAND.z + 2.0, STAND.x, 1.25, STAND.z, 0, 0.62);
      // A blue edge from behind, off the back wall.
      const edge = new THREE.PointLight(0x58b8ff, 0, 5, 1.6);
      edge.position.set(STAND.x + 1.1, 2.2, STAND.z - 1.5);
      scene.add(edge);

      // ── The things on show ─────────────────────────────────────────────────────────────────────
      const figures = buildFigures(scene, cards);
      this.shown = figures.shown;
      first.forEach((it, i) => figures.add(it, files[i]));

      // What the plastic mirrors: the lit room itself, photographed once from its middle.
      const pm = new THREE.PMREMGenerator(renderer);
      const cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
      const cc = new THREE.CubeCamera(0.05, 30, cube);
      cc.position.set(-0.4, 1.55, -3.0);
      road.visible = false;
      renderer.shadowMap.needsUpdate = true;
      cc.update(renderer, scene);
      road.visible = true;
      scene.environment = pm.fromCubemap(cube.texture).texture;
      scene.environmentIntensity = 0.85;
      pm.dispose();
      cube.dispose();

      // The shelves inside fill up while the visitor is still in the street.
      void (async () => {
        // The covers come alongside: the boxes first, then the books. A slow line only means that the drawn
        // ones stay a little longer.
        const hung = (async () => {
          for (const a of this.art) if (!this.disposed) await a.load();
        })();
        for (let i = 0; i < rest.length && !this.disposed; i += 3) {
          const some = rest.slice(i, i + 3);
          const got = await Promise.all(some.map((it) => model(it.file).catch(() => null)));
          got.forEach((g, k) => g && !this.disposed && figures.add(some[k], g));
          this.stale = 2;
        }
        const cat = await model("luckycat").catch(() => null);
        if (cat && !this.disposed) set(cat.scene, 0.32, 2.66, 0.95, -2.0, -1.2);
        // Small soft toys, for the claw machine and the lower shelf of the merch.
        const maker = buildFigures(new THREE.Scene(), cards);
        const soft = (
          await Promise.all(
            TOYS.map(async (f) => {
              const it = ITEMS.find((q) => q.file === f)!;
              const g = await model("toy-" + f).catch(() => null);
              return g && maker.add({ ...it, file: "toy-" + f }, g);
            }),
          )
        ).filter((s) => !!s);
        if (!this.disposed && soft.length) {
          const size = soft.map((s) => Math.max(s.item.tall, s.size.x * 0.8));
          const unit = soft.map((s, k) => {
            const g = new THREE.Group();
            const c = s.spin.children[0];
            c.position.y = -s.item.tall / 2;
            const u = new THREE.Group();
            u.add(c);
            u.scale.setScalar(1 / size[k]);
            g.add(u);
            return g;
          });
          claw.fill(unit);
          const row = unit.map((): THREE.Matrix4[] => []);
          for (let i = 0; i < 10; i++) {
            const k = i % unit.length;
            const tall = 0.27;
            const rise = (soft[k].item.tall / size[k]) * tall;
            row[k].push(
              new THREE.Matrix4().compose(
                new THREE.Vector3((i - 4.5) * 0.34, 0.72 + rise / 2, 0.2),
                new THREE.Quaternion().setFromAxisAngle(
                  new THREE.Vector3(0, 1, 0),
                  (soft[k].item.turn ?? 0) + 0.25 * Math.sin(i * 2.1),
                ),
                new THREE.Vector3(tall, tall, tall),
              ),
            );
          }
          unit.forEach((u, k) => scatter(u, row[k], merch.wall));
        }
        this.stale = 3;
        // Have the materials of what just arrived ready before we walk in.
        await optics.warm(this.scene, this.camera);
        await hung;
        stock();
      })();

      const v = new THREE.Vector3();
      const eye = new THREE.Vector3();
      const look = new THREE.Vector3();
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const UP = new THREE.Vector3(0, 1, 0);
      const ss = THREE.MathUtils.smoothstep;
      const aim = (
        l: THREE.SpotLight,
        x: number,
        y: number,
        z: number,
        tx: number,
        ty: number,
        tz: number,
        angle: number,
      ) => {
        l.position.set(x, y, z);
        l.target.position.set(tx, ty, tz);
        l.angle = angle;
      };
      this.update = (p, dt, t) => {
        night.uClock.value = t;
        const shot = placeCamera(this.camera, p);
        const cam = this.camera;
        rain.show(1 - ss(p, 2.55, 2.95));
        road.visible = p < 2.95;
        room.update(dt, ss(p, 2.05, 2.5), this.hot);
        const z = THREE.MathUtils.lerp(SHELF.bays[0], SHELF.bays[1], ss(p, 5.1, 5.85));
        const windows = 7.5 * (1 - ss(p, 2.75, 3.1));
        const inside = p > 3.3;
        const shelves = 7 * ss(p, 4.1, 4.7) * (1 - ss(p, 6.3, 6.9));
        if (inside) {
          aim(lampL, -1.15, 2.75, z, -2.85, 1.15, z, 0.95);
          {
            // From the merch along the wall to the books.
            const on = ss(p, 8.1, 8.85);
            aim(lampR, 0.9, 3.1, -7.4 + 2.6 * on, 3.0, 1.35, -8.05 + 3.5 * on, 0.95);
          }
        } else {
          aim(lampL, -mid - 0.35, 2.28, 0.28, -mid + 0.05, 0.6, -0.62, 0.86);
          aim(lampR, mid + 0.35, 2.28, 0.28, mid - 0.05, 0.6, -0.62, 0.86);
        }
        lampL.intensity = inside ? shelves : windows;
        lampR.intensity = inside ? 13 * ss(p, 6.6, 7.4) : windows;
        lampB.intensity = 34 * ss(p, 2.0, 2.8) * (1 - ss(p, 6.3, 6.9));
        edge.intensity = lampB.intensity * 0.3;
        claw.update(t);
        face.position.z = z;
        face.intensity = shelves * 0.22;
        renderer.toneMappingExposure = 1.0;
        // What a wall hides is not drawn: the shelves from the street, the windows from inside.
        for (const s of this.shown) {
          const stop = s.item.stop;
          s.root.visible = stop <= 2 ? p < 3.1 : stop === 4 || p > 2.08;
        }
        merch.wall.visible = p > 2.08;
        for (const s of this.shown) if (s.mixer) s.mixer.update(dt * 0.9);

        // Picked up: the lens goes to it, it turns, and the rest falls out of focus.
        const h = this.held;
        this.hold += ((h ? 1 : 0) - this.hold) * (1 - Math.exp(-dt * 5));
        if (this.hold < 0.001) this.hold = 0;
        if (h) this.last = h;
        const L = this.last;
        for (const s of this.shown) {
          const on = !!h && h.one === s;
          const rest = s.item.turn ?? 0;
          if (on) {
            this.turned += dt * 0.55;
            s.spin.rotation.y = rest + this.turned;
          } else if (Math.abs(s.spin.rotation.y - rest) > 1e-3) {
            const back = Math.atan2(
              Math.sin(rest - s.spin.rotation.y),
              Math.cos(rest - s.spin.rotation.y),
            );
            s.spin.rotation.y += back * (1 - Math.exp(-dt * 6));
          }
        }
        if (this.hold > 0 && L) {
          const k = this.hold * this.hold * (3 - 2 * this.hold);
          const wide = cam.aspect > 0.95;
          const fov = THREE.MathUtils.degToRad(cam.fov);
          const far = (L.tall / 2 / Math.tan(fov / 2)) * (wide ? 1.75 : 3.3) + 0.12;
          const right = v.crossVectors(UP, L.front).normalize();
          // The words take the right side of a wide screen and the lower half of a tall one.
          const aside = wide ? Math.tan(fov / 2) * cam.aspect * far * 0.36 : 0;
          const down = wide ? 0 : Math.tan(fov / 2) * far * 0.36;
          eye
            .copy(L.mid)
            .addScaledVector(L.front, far)
            .setY(L.mid.y + 0.05);
          look.copy(L.mid).addScaledVector(right, aside);
          eye.addScaledVector(right, aside);
          look.y -= down;
          eye.y -= down * 0.4;
          m4.lookAt(eye, look, UP);
          q.setFromRotationMatrix(m4);
          cam.position.lerp(eye, k);
          cam.quaternion.slerp(q, k);
          shot.focus = THREE.MathUtils.lerp(shot.focus, far, k);
          shot.fNumber = THREE.MathUtils.lerp(shot.fNumber, 4, k);
        }
        const lit = [inside, z.toFixed(2), ss(p, 8.1, 8.85).toFixed(2), p > 2.08, p < 3.1].join();
        if (lit !== this.lit || this.hold > 0) this.stale = Math.max(this.stale, 1);
        this.lit = lit;
        if (this.stale > 0) {
          this.stale--;
          renderer.shadowMap.needsUpdate = true;
        }
        opts.onFrame?.(p);
        return shot;
      };
      renderer.shadowMap.needsUpdate = true;
      await optics.warm(this.scene, this.camera);
    })();
  }
  private last: ShopStage["held"] = null;
  /** Frames for which the shadows still have to be drawn anew. */
  private stale = 3;
  private lit = "";

  /** What is under the pointer (canvas coordinates, 0..1). */
  pick(x: number, y: number): Pick | null {
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    let best: { d: number; pick: Pick; box: number } | null = null;
    const b = new THREE.Box3();
    const hit = new THREE.Vector3();
    const p = this.p;
    for (const s of this.shown) {
      const stop = s.item.stop;
      if (stop <= 2 ? p > 2.6 : p < 2.7) continue;
      b.setFromCenterAndSize(
        s.mid,
        new THREE.Vector3(Math.max(0.09, s.size.x), s.size.y, Math.max(0.09, s.size.z)),
      );
      if (stop > 2)
        b.setFromCenterAndSize(
          s.mid,
          new THREE.Vector3(Math.max(0.09, s.size.z), s.size.y, Math.max(0.09, s.size.x)),
        );
      if (!this.ray.ray.intersectBox(b, hit)) continue;
      const d = hit.distanceTo(this.camera.position);
      if (!best || d < best.d)
        best = { d, pick: { anime: s.item.anime, name: s.item.name }, box: -1 };
    }
    if (this.boxes && p > 2.7) {
      const h = this.ray.intersectObject(this.boxes, false)[0];
      if (h && h.instanceId !== undefined && (!best || h.distance < best.d))
        best = {
          d: h.distance,
          pick: { anime: shelf[h.instanceId].id, name: null },
          box: h.instanceId,
        };
    }
    this.hot = best?.box ?? -1;
    return best?.pick ?? null;
  }

  /** The title of the book under the pointer (the books are only to be read, not picked up). */
  book(x: number, y: number): string | null {
    if (!this.books || this.p < 7.6) return null;
    this.ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
    const h = this.ray.intersectObject(this.books, false)[0];
    if (h?.instanceId === undefined) return null;
    const b = books[h.instanceId];
    return `${b.title}, ${b.kind}`;
  }

  /** Pick a thing up, or (null) put it back. */
  take(w: Pick | null) {
    if (!w) {
      this.held = null;
      return;
    }
    const one = w.name ? this.shown.find((s) => s.item.name === w.name) : undefined;
    this.turned = 0;
    if (one)
      this.held = {
        mid: one.mid,
        front: one.front,
        tall: Math.max(one.item.tall, one.size.x * 0.75, one.size.z * 0.75),
        one,
      };
    else {
      const i = shelf.findIndex((a) => a.id === w.anime);
      this.hot = i;
      this.held = { mid: this.boxAt[i], front: new THREE.Vector3(0, 0, 1), tall: 0.3, one: null };
    }
  }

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
      // (Nothing to draw once the shop has scrolled away.)
      if (this.canvas.getBoundingClientRect().bottom < 0) return;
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
    this.optics.render(this.scene, this.camera, this.update(this.p, dt, t), t);
  }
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
    for (const a of this.art) a.dispose();
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.optics.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) (x as THREE.Material | undefined)?.dispose();
    });
    this.renderer.dispose();
  }
}
