/**
 * Words in space (V40): each side note is made of glowing dust in the scene itself. As its moment
 * comes it gathers out of the dark, letter by letter from left to right, drifts towards the viewer
 * while they read, then breaks apart as they fly through it. Faint dust streams past at the speed of
 * the scroll, so moving through the cosmos feels like moving through space.
 *
 * Drawn after the bloom and tone mapping, in its own scene, so the letters stay crisp; a soft dark
 * haze behind each grain keeps them readable on the white flash. The same notes stay in the page as
 * plain text for search engines and screen readers (CosmosExperience).
 */
import * as THREE from "three";
import type { BangTier } from "./bang";
import type { CosmicNote } from "./timeline";

const FOV = 55;
// Instrument Serif italic (V42), already loaded by the site (styles.css).
const FONT = '"Instrument Serif", Georgia, serif';
/** Where each note is read, and how far it drifts: a little way off → reading → gently past. */
const FAR = 8.5;
const NEAR_READ = 6.2;
const END_READ = 5.7;
const PASS = 3.6;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Layout = { wrap: number; cx: number; cy: number; frac: number };
// Quiet, in the bottom-left corner (V42): there if you look, never in front of the galaxies.
const WIDE: Layout = { wrap: 1000, cx: -0.58, cy: -0.68, frac: 0.29 };
const TALL: Layout = { wrap: 820, cx: -0.14, cy: -0.72, frac: 0.66 };

/** Draw a note on a canvas and keep one grain per lit cell. */
function sample(note: CosmicNote, layout: Layout, step: number) {
  const cv = document.createElement("canvas");
  const pad = 20;
  cv.width = layout.wrap + pad * 2;
  cv.height = 600;
  const g = cv.getContext("2d", { willReadFrequently: true })!;
  const when = `italic 400 50px ${FONT}`;
  const body = `italic 400 70px ${FONT}`;
  // Wrap the line to the width.
  g.font = body;
  const lines: string[] = [];
  let cur = "";
  for (const w of note.line.split(" ")) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > layout.wrap && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  cv.height = pad * 2 + 66 + lines.length * 82;
  const spacing = (v: string) => {
    if ("letterSpacing" in g) (g as unknown as { letterSpacing: string }).letterSpacing = v;
  };
  g.fillStyle = "#fff";
  g.textBaseline = "top";
  g.font = when;
  spacing("1px");
  g.fillText(note.when, pad, pad);
  spacing("0px");
  g.font = body;
  lines.forEach((l, i) => g.fillText(l, pad, pad + 66 + i * 82));
  const { data, width, height } = g.getImageData(0, 0, cv.width, cv.height);

  const pos: number[] = [];
  const rnd: number[] = [];
  const kind: number[] = [];
  const headEnd = pad + 56;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const jx = Math.min(width - 1, Math.max(0, x + (Math.random() - 0.5) * step * 0.6));
      const jy = Math.min(height - 1, Math.max(0, y + (Math.random() - 0.5) * step * 0.6));
      const a = data[(Math.floor(jy) * width + Math.floor(jx)) * 4 + 3];
      if (a < 110) continue;
      pos.push(jx, -jy, 0);
      // A random direction for gathering and scattering, and a random lag.
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(Math.random() * 2 - 1);
      rnd.push(
        Math.sin(ph) * Math.cos(th),
        Math.sin(ph) * Math.sin(th),
        Math.cos(ph),
        Math.random(),
      );
      kind.push(y < headEnd ? 0 : 1);
    }
  }
  return { pos, rnd, kind, w: width, h: height };
}

function wordMaterial(halo: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uForm: { value: 0 },
      uScatter: { value: 0 },
      uTime: { value: 0 },
      uPx: { value: 500 },
      uGrain: { value: 0.01 },
      uW: { value: 1 },
      uInk: { value: 0 },
      uHaze: { value: 0.36 },
      uCover: { value: 1.45 },
    },
    vertexShader: /* glsl */ `
      uniform float uForm, uScatter, uTime, uPx, uGrain, uW, uCover;
      attribute vec4 aRnd;
      attribute float aKind;
      varying float vA, vKind, vHot;
      void main() {
        float xn = clamp(position.x / uW + 0.5, 0.0, 1.0);
        // Gathers left to right, like a line being written in dust.
        float f = clamp((uForm * 1.75 - xn * 0.55 - aRnd.w * 0.2) / 0.5, 0.0, 1.0);
        f = f * f * (3.0 - 2.0 * f);
        // Breaks apart, grains flying out and past.
        float s = clamp((uScatter * 1.6 - aRnd.w * 0.45 - abs(xn - 0.5) * 0.15) / 0.5, 0.0, 1.0);
        vec3 from = position + aRnd.xyz * vec3(1.3, 0.9, 2.2) * uW * 0.22 + vec3(0.0, 0.0, -0.6);
        vec3 p = mix(from, position, f);
        // A faint shimmer while it holds.
        p += vec3(0.0, sin(uTime * 1.1 + aRnd.w * 31.0), cos(uTime * 0.9 + aRnd.w * 17.0)) * uGrain * 0.35;
        p += (aRnd.xyz * vec3(1.2, 1.0, 0.6) + vec3(0.0, 0.0, 0.6)) * uW * 0.28 * s * s;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float base = uGrain * uPx / max(0.05, -mv.z);
        gl_PointSize = base * ${halo ? "3.4" : "uCover"} * (1.0 + 1.5 * s);
        vA = f * (1.0 - s);
        vHot = (1.0 - f) + s;
        vKind = aKind;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uInk, uHaze;
      varying float vA, vKind, vHot;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        ${
          halo
            ? `float a = pow(1.0 - d, 2.0) * mix(uHaze, 0.22, uInk) * vA;
               gl_FragColor = vec4(mix(vec3(0.02, 0.015, 0.025), vec3(1.0, 0.97, 0.92), uInk), a);`
            : `// Starlight cream, kept dim: the cosmos is the subject, the words are a whisper.
               float a = smoothstep(1.0, 0.35, d) * vA * mix(0.72, 0.62, vKind);
               vec3 head = vec3(1.0, 0.86, 0.66);
               vec3 body = vec3(0.96, 0.91, 0.8);
               vec3 c = mix(head, body, vKind);
               c = mix(c, vec3(1.0, 0.7, 0.4), clamp(vHot, 0.0, 1.0) * 0.6);
               // On the white flash and the pale fog the dust turns to dark ash.
               vec3 ink = mix(vec3(0.42, 0.24, 0.1), vec3(0.2, 0.13, 0.08), vKind);
               c = mix(c, ink, uInk);
               gl_FragColor = vec4(c, a);`
        }
      }
    `,
  });
}

type Note = {
  note: CosmicNote;
  group: THREE.Group;
  mats: THREE.ShaderMaterial[];
  shade: THREE.ShaderMaterial;
};

/** A soft oval of darker dust behind a note, feathered to nothing at its edge (never a panel). */
function shadeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { uA: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uA;
      varying vec2 vUv;
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        float a = pow(1.0 - smoothstep(0.15, 1.0, r), 1.6) * uA;
        gl_FragColor = vec4(0.01, 0.01, 0.02, a);
      }
    `,
  });
}

export class CosmicWords {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 100);
  private notes: Note[] = [];
  private layout: Layout | null = null;
  private builtAspect = 0;
  private building = false;
  private dust: THREE.Points;
  private dustMat: THREE.ShaderMaterial;
  private dustZ: Float32Array;
  private lastC = -1;
  private speed = 0;

  constructor(
    private all: CosmicNote[],
    private tier: BangTier,
  ) {
    // Dust streaming past the viewer.
    const n = tier === "high" ? 1400 : 600;
    const pos = new Float32Array(n * 3);
    this.dustZ = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = Math.random() * 2 - 1;
      pos[i * 3 + 1] = Math.random() * 2 - 1;
      this.dustZ[i] = -1 - Math.random() * 39;
      pos[i * 3 + 2] = this.dustZ[i];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uSpread: { value: new THREE.Vector2(1, 1) },
        uPx: { value: 500 },
        uShow: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform vec2 uSpread;
        uniform float uPx;
        varying float vA;
        void main() {
          // x, y are fractions of the view at that depth, so the dust fills the frame at every distance.
          vec3 p = vec3(position.xy * uSpread * -position.z * 1.15, position.z);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(0.012 * uPx / -mv.z, 1.0, 5.0);
          vA = smoothstep(-40.0, -26.0, p.z) * smoothstep(-0.5, -3.0, p.z);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uShow;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(1.0, 0.92, 0.82) * max(0.0, 1.0 - d) * vA * 0.55 * uShow, 1.0);
        }
      `,
    });
    this.dust = new THREE.Points(geo, this.dustMat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  /** Lays the notes out for this screen shape (wide: on the left; tall: across the top). */
  private async build(aspect: number) {
    const layout = aspect < 0.9 ? TALL : WIDE;
    if (this.building || (this.layout === layout && Math.abs(aspect / this.builtAspect - 1) < 0.12))
      return;
    this.building = true;
    try {
      await document.fonts.load(`italic 400 70px ${FONT}`);
    } catch {
      /* Not available here: carry on without it. */
    }
    this.clear();
    const tanH = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    // World width of the wrap at the reading distance, so the block fills its share of the screen.
    const worldW = layout.frac * 2 * NEAR_READ * tanH * aspect;
    const step = this.tier === "high" ? 2 : 3;
    this.notes = this.all.map((note) => {
      const s = sample(note, layout, step);
      const k = worldW / s.w;
      const pos = new Float32Array(s.pos.length);
      for (let i = 0; i < s.pos.length; i += 3) {
        pos[i] = (s.pos[i] - s.w / 2) * k;
        pos[i + 1] = (s.pos[i + 1] + s.h / 2) * k;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aRnd", new THREE.BufferAttribute(new Float32Array(s.rnd), 4));
      geo.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(s.kind), 1));
      const group = new THREE.Group();
      const mats = [wordMaterial(true), wordMaterial(false)];
      mats.forEach((m, i) => {
        m.uniforms.uGrain.value = step * k;
        // Coarser sampling on phones: slightly bigger grains so the strokes stay solid.
        m.uniforms.uCover.value = step > 2 ? 1.75 : 1.45;
        m.uniforms.uW.value = worldW;
        const p = new THREE.Points(geo, m);
        p.frustumCulled = false;
        p.renderOrder = i;
        group.add(p);
      });
      const shade = shadeMaterial();
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(worldW * 1.35, s.h * k * 2.4), shade);
      plate.position.z = -0.05;
      plate.renderOrder = -1;
      plate.frustumCulled = false;
      group.add(plate);
      group.visible = false;
      this.scene.add(group);
      return { note, group, mats, shade };
    });
    this.layout = layout;
    this.builtAspect = aspect;
    this.building = false;
  }

  private clear() {
    for (const n of this.notes) {
      this.scene.remove(n.group);
      n.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      n.mats.forEach((m) => m.dispose());
      n.shade.dispose();
    }
    this.notes = [];
  }

  /** One frame: c is the eased scroll, t the clock, h the drawing height in device pixels. */
  update(c: number, t: number, dt: number, aspect: number, h: number) {
    if (Math.abs(this.camera.aspect - aspect) > 1e-3) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    void this.build(aspect);
    const tanH = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const px = h / (2 * tanH);

    // Dust: drifts gently, rushes when they scroll fast; it thins once the camera itself flies (c > 0.5).
    const dc = this.lastC < 0 ? 0 : c - this.lastC;
    this.lastC = c;
    if (dt > 0) this.speed += (Math.abs(dc) / dt - this.speed) * Math.min(1, dt * 3);
    const v = (0.35 + this.speed * 160) * dt * (dc < 0 ? -1 : 1);
    const attr = this.dust.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < this.dustZ.length; i++) {
      let z = this.dustZ[i] + v;
      if (z > -0.5) z -= 39.5;
      if (z < -40) z += 39.5;
      this.dustZ[i] = z;
      arr[i * 3 + 2] = z;
    }
    attr.needsUpdate = true;
    this.dustMat.uniforms.uSpread.value.set(tanH * aspect, tanH);
    this.dustMat.uniforms.uPx.value = px;
    // …and mostly clears among the planets, so it never sits over the Sun's disc.
    this.dustMat.uniforms.uShow.value =
      (1 - 0.6 * smooth(0.5, 0.7, c)) * (1 - 0.8 * smooth(2.0, 2.12, c));

    const L = this.layout;
    if (!L) return;
    // How bright the cosmos behind is: white from the flash through the glowing fog (bang.ts).
    const ink = smooth(0.072, 0.088, c) * (1 - smooth(0.215, 0.25, c));
    // A deeper haze over the bright cosmic web, where gas and galaxies crowd behind the words.
    // …and again over the Milky Way's band at the end (galaxy.ts), on a phone right behind the words.
    // ...and over our galaxy's band of stars while we are inside it (it fades by the Sun's note).
    const band = smooth(1.66, 1.74, c) * (1 - smooth(1.96, 2.02, c));
    const busy = smooth(0.62, 0.7, c) * (1 - smooth(0.86, 0.92, c)) + band;
    const haze = 0.22 + 0.16 * Math.min(1, busy) + 0.14 * band;
    // The soft dark oval: only over the bright web, where the corner can fill with gas; none elsewhere.
    const shadow = (0.5 + 0.5 * band) * Math.min(1, busy) * (1 - ink);
    for (const n of this.notes) {
      const u = (c - n.note.from) / (n.note.to - n.note.from);
      // Every note leaves once read; the last one makes way for the Earth chooser (V47).
      if (u <= 0 || u >= 1) {
        n.group.visible = false;
        continue;
      }
      n.group.visible = true;
      const form = smooth(0, 0.3, u);
      const scatter = smooth(0.76, 1, u);
      const d =
        u < 0.3
          ? FAR + (NEAR_READ - FAR) * form
          : u < 0.76
            ? NEAR_READ + (END_READ - NEAR_READ) * smooth(0.3, 0.76, u)
            : END_READ + (PASS - END_READ) * smooth(0.76, 1, u);
      // Along the ray through its place on screen, so it grows towards the viewer without sliding,
      // turned a little towards the centre so it reads as standing in space, not printed on glass.
      n.group.position.set(L.cx * d * tanH * aspect, L.cy * d * tanH, -d);
      n.group.rotation.set(L.cy * 0.08, -L.cx * 0.16, 0);
      for (const m of n.mats) {
        m.uniforms.uForm.value = form;
        m.uniforms.uScatter.value = scatter;
        m.uniforms.uTime.value = t;
        m.uniforms.uPx.value = px;
        m.uniforms.uInk.value = ink;
        m.uniforms.uHaze.value = haze;
      }
      n.shade.uniforms.uA.value = shadow * form * (1 - scatter);
    }
  }

  dispose() {
    this.clear();
    this.dust.geometry.dispose();
    this.dustMat.dispose();
  }
}
