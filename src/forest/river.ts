/**
 * The finale (DECISIONS V53): a forest stream at night, with fireflies over it and their reflections
 * in the water. Built with everything else, so the stream and the fireflies are in the world from the
 * first frame (seen from the canopy too); the finale only brings the camera to the bank and the night.
 *
 *   stream      a meandering band cut out of the leaf-litter ground (its edges darkened, wet), with a
 *               dark, glossy water surface a few centimetres below; anything planted in its bed is
 *               cleared when the scene is built
 *   fireflies   small lights that drift and flash: a short double pulse, then dark for a few seconds,
 *               each on its own rhythm; mirrored in the water where they hover over it
 *   night       the sun becomes a dim, cold moon, the sky photo and the air go dark blue
 */
import * as THREE from "three";
import { rng } from "./physics";
import { makeWater } from "@/lib/water";
import { bakeFlow, type Splash, type Stone } from "./flow";

export type RiverOpts = {
  /** A point on the stream's centre line, and the direction it runs. */
  center: THREE.Vector3;
  along: THREE.Vector3;
  halfWidth: number;
  lite: boolean;
  /** Prepared understory plants for the banks (from the opening's pool). */
  understory: (r: number, shrub: boolean) => THREE.Object3D;
};

const WATER_Y = -0.12;
/** The bed: banks slope down from the ground to BED m deep in the middle. */
const BED = 0.55;
/** Where the bed meets the ground, as a multiple of the half-width (so the water's edge is near HW). */
const BANK = 1 / Math.sqrt(1 - -WATER_Y / BED);
const MEANDER = 1.6;
const WAVE = 0.045;
const LENGTH = 170;
/** Upstream the stream comes down the waterfall's ledge (fall.ts): the bed ends under its foot. */
const HEAD = -32;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How far the stream has wandered off its straight line at s: gentle by the walk, wide bends downstream,
 *  as slow forest streams do. */
const wander = (s: number) =>
  MEANDER * Math.sin(s * WAVE) - 7.5 * smooth(6, 34, s) * Math.sin((s - 6) * 0.055);
/** Its banks are never two parallel lines: how wide it is on each side at s, as a part of the mean. */
const bankAt = (s: number, side: number) =>
  1 + 0.13 * Math.sin(s * 0.37 + side * 1.9) + 0.07 * Math.sin(s * 1.03 + side * 0.7);
/** The same in GLSL: distance from the middle, 1 mean bank wide where the bank is (0 at the middle). */
const COURSE = `
    float riverCourse(float s, float across){
      float k = clamp((s - 6.0) / 28.0, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
      float d = across - (${MEANDER.toFixed(2)} * sin(s * ${WAVE.toFixed(3)}) - 7.5 * k * sin((s - 6.0) * 0.055));
      float side = d < 0.0 ? -1.0 : 1.0;
      return abs(d) / (1.0 + 0.13 * sin(s * 0.37 + side * 1.9) + 0.07 * sin(s * 1.03 + side * 0.7)); }`;

export function buildRiver(scene: THREE.Scene, opts: RiverOpts) {
  const rand = rng(911);
  const C = opts.center.clone().setY(0);
  const A = opts.along.clone().setY(0).normalize();
  const N = new THREE.Vector3(-A.z, 0, A.x);
  const HW = opts.halfWidth;

  /** Ground point → (s along the stream, d across it from the meandering centre line). */
  const local = (x: number, z: number) => {
    const dx = x - C.x;
    const dz = z - C.z;
    const s = dx * A.x + dz * A.z;
    return { s, d: dx * N.x + dz * N.z - wander(s) };
  };
  const at = (s: number, d: number, y = 0, out = new THREE.Vector3()) => {
    const dd = d + wander(s);
    return out.set(C.x + A.x * s + N.x * dd, y, C.z + A.z * s + N.z * dd);
  };
  const uniforms = {
    uC: { value: new THREE.Vector2(C.x, C.z) },
    uA: { value: new THREE.Vector2(A.x, A.z) },
    uHW: { value: HW },
    uTime: { value: 0 },
  };
  const riverGLSL = `uniform vec2 uC; uniform vec2 uA; uniform float uHW;${COURSE}
    float riverD(vec2 p){ vec2 q = p - uC; return riverCourse(dot(q, uA), dot(q, vec2(-uA.y, uA.x))); }
    bool inRiverLen(vec2 p){ float s = dot(p - uC, uA); return s > ${HEAD.toFixed(1)} && s < ${LENGTH.toFixed(1)}; }`;

  // ── The bed: cut out of the ground, banks darkened where the litter is wet ─────────────────────
  const ground = scene.children.find((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.PlaneGeometry | undefined;
    return g?.type === "PlaneGeometry" && g.parameters.width >= 400;
  }) as THREE.Mesh | undefined;
  if (ground) {
    const mat = ground.material as THREE.MeshStandardMaterial;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader =
        "varying vec2 vRiv;\n" +
        sh.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vRiv = (modelMatrix * vec4(transformed, 1.0)).xz;",
        );
      sh.fragmentShader =
        "varying vec2 vRiv;\n" +
        riverGLSL +
        "\n" +
        sh.fragmentShader
          .replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>\n float rd = inRiverLen(vRiv) ? riverD(vRiv) : 1e4;\n if (rd < uHW * ${BANK.toFixed(4)}) discard;`,
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>\n diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(uHW * ${BANK.toFixed(4)}, uHW * ${BANK.toFixed(4)} + 1.2, rd));`,
          );
    };
    mat.customProgramCacheKey = () => "forest-ground-river";
    mat.needsUpdate = true;
  }

  // ── The bed: the banks slope down under the water (wet mud and litter), so the water meets the
  // ground along a soft, uneven edge instead of a cut. Same litter texture as the ground, darker.
  const W = HW * BANK;
  const step = 1.5;
  const rows = Math.floor((LENGTH - HEAD) / step) + 1;
  const cols = 12;
  const bedY = (d: number) => -BED * (1 - (d / W) ** 2);
  const bpos = new Float32Array(rows * (cols + 1) * 3);
  const buv = new Float32Array(rows * (cols + 1) * 2);
  const bidx: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const s = HEAD + i * step;
    for (let k = 0; k <= cols; k++) {
      const d = -W + (2 * W * k) / cols;
      // A little unevenness in the bed, so the waterline wanders.
      const y = bedY(d) + 0.05 * Math.sin(s * 0.9 + d * 2.1) * (1 - Math.abs(d) / W);
      at(s, d * bankAt(s, d < 0 ? -1 : 1), y, v).toArray(bpos, (i * (cols + 1) + k) * 3);
      buv[(i * (cols + 1) + k) * 2] = v.x / 500 + 0.5;
      buv[(i * (cols + 1) + k) * 2 + 1] = 0.5 - v.z / 500;
      if (i > 0 && k < cols) {
        const a = (i - 1) * (cols + 1) + k;
        const b = i * (cols + 1) + k;
        bidx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.BufferAttribute(bpos, 3));
  bg.setAttribute("uv", new THREE.BufferAttribute(buv, 2));
  bg.setIndex(bidx);
  bg.computeVertexNormals();
  const gm = ground?.material as THREE.MeshStandardMaterial | undefined;
  const bed = new THREE.Mesh(
    bg,
    new THREE.MeshStandardMaterial({
      map: gm?.map ?? null,
      normalMap: gm?.normalMap ?? null,
      color: 0x4a4036,
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  bed.receiveShadow = true;
  bed.frustumCulled = false;
  scene.add(bed);

  // ── The water: a mirror of the forest and the fireflies, rippling as it flows; dark as forest
  // streams are (tannins from the leaves stain them like tea), clearer only in the shallows.
  const wpos = new Float32Array(rows * 2 * 3);
  const widx: number[] = [];
  for (let i = 0; i < rows; i++) {
    const s = HEAD + i * step;
    for (let k = 0; k < 2; k++) {
      at(s, k === 0 ? -W * 1.22 : W * 1.22, 0, v);
      // The reflector lies in its own XY plane, turned to lie level: local y is −z.
      wpos.set([v.x, -v.z, 0], (i * 2 + k) * 3);
    }
    if (i > 0) {
      const a = (i - 1) * 2;
      widx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.BufferAttribute(wpos, 3));
  wg.setIndex(widx);
  const riverConst = `${COURSE}
    float riverD(vec2 p){ vec2 q = p - vec2(${C.x.toFixed(4)}, ${C.z.toFixed(4)}); vec2 A = vec2(${A.x.toFixed(5)}, ${A.z.toFixed(5)});
      return riverCourse(dot(q, A), dot(q, vec2(-A.y, A.x))); }
    float waterDepth(vec2 p){
      float d = riverD(p);
      if (d >= ${W.toFixed(4)}) return -1.0;
      float bed = -${BED.toFixed(3)} * (1.0 - (d / ${W.toFixed(4)}) * (d / ${W.toFixed(4)}));
      return ${WATER_Y.toFixed(3)} - bed;
    }`;
  // Which way the water goes at each point (flow.ts), first without a waterfall; it adds itself later.
  const FLOW_TO = 46;
  const flowTex = { value: null as THREE.Texture | null };
  function setFlow(splashes: Splash[], stones: Stone[]) {
    flowTex.value?.dispose();
    flowTex.value = bakeFlow({
      from: HEAD,
      to: FLOW_TO,
      half: W * 1.2,
      splashes,
      stones,
      world: (s, vs, vd) => {
        const slope = (wander(s + 0.1) - wander(s - 0.1)) / 0.2;
        const across = vd + vs * slope;
        return [A.x * vs + N.x * across, A.z * vs + N.z * across];
      },
      lite: opts.lite,
    });
  }
  setFlow([], []);
  const flowMap = {
    texture: flowTex,
    uvGLSL: `vec2 flowUv(vec2 p){ vec2 q = p - vec2(${C.x.toFixed(4)}, ${C.z.toFixed(4)}); vec2 A = vec2(${A.x.toFixed(5)}, ${A.z.toFixed(5)});
      float s = dot(q, A); float k = clamp((s - 6.0) / 28.0, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
      float d = dot(q, vec2(-A.y, A.x)) - (${MEANDER.toFixed(2)} * sin(s * ${WAVE.toFixed(3)}) - 7.5 * k * sin((s - 6.0) * 0.055));
      return vec2((s - ${HEAD.toFixed(1)}) / ${(FLOW_TO - HEAD).toFixed(1)}, d / ${(W * 2.4).toFixed(4)} + 0.5); }`,
  };
  const water = makeWater({
    geometry: wg,
    level: WATER_Y,
    depthGLSL: riverConst,
    size: opts.lite ? [512, 288] : [1024, 576],
    ripple: 0.035,
    flowMap,
    absorb: [2.2, 1.5, 1.6],
    shore: 0.06,
  });
  water.mesh.visible = false;
  scene.add(water.mesh);
  const wSun = scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as
    THREE.DirectionalLight | undefined;
  const wHemi = scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as
    THREE.HemisphereLight | undefined;
  const wSunDir = new THREE.Vector3();
  const wSunCol = new THREE.Color();
  const wFloor = new THREE.Color();
  const wDeep = new THREE.Color();

  // ── Fireflies, and their reflections ───────────────────────────────────────────────────────────
  const count = opts.lite ? 110 : 220;
  const home = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const nearWater = rand() < 0.75;
    const s = nearWater ? (rand() * 2 - 1) * 16 : (rand() * 2 - 1) * 34;
    const d = nearWater ? (rand() * 2 - 1) * (HW + 3) : (rand() * 2 - 1) * (HW + 14);
    const y = nearWater ? 0.25 + Math.pow(rand(), 1.6) * 1.9 : 0.4 + rand() * 3.2;
    at(s, d, y, v).toArray(home, i * 3);
    seed[i * 4] = rand() * 100; // phase
    seed[i * 4 + 1] = 3.2 + rand() * 3.2; // seconds between flashes
    seed[i * 4 + 2] = 0.25 + rand() * 0.6; // wander radius, m
    seed[i * 4 + 3] = 0.6 + rand() * 0.7; // wander speed
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute("position", new THREE.BufferAttribute(home, 3));
  fg.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const flyUniforms = {
    ...uniforms,
    uSize: { value: 400 },
    uGlow: { value: 0.2 },
    uMirror: { value: 0 },
  };
  const flyMat = (mirror: boolean) =>
    new THREE.ShaderMaterial({
      uniforms: { ...flyUniforms, uMirror: { value: mirror ? 1 : 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `${riverGLSL}
        uniform float uTime; uniform float uSize; uniform float uGlow; uniform float uMirror;
        attribute vec4 aSeed; varying float vA; varying float vCore;
        void main(){
          float t = uTime * aSeed.w + aSeed.x;
          vec3 p = position + vec3(
            sin(t * 0.31 + aSeed.x) * aSeed.z + sin(t * 0.73) * 0.2,
            sin(t * 0.47 + aSeed.y) * 0.3,
            cos(t * 0.29 + aSeed.y) * aSeed.z + cos(t * 0.61) * 0.2);
          // A short double pulse, then dark (a faint glow stays) until the next.
          float ph = mod(uTime + aSeed.x, aSeed.y);
          float flash = exp(-pow((ph - 0.3) / 0.11, 2.0)) + 0.55 * exp(-pow((ph - 0.72) / 0.09, 2.0));
          float a = 0.22 + flash;
          if (uMirror > 0.5) {
            float over = 1.0 - smoothstep(uHW - 0.6, uHW, riverD(p.xz));
            p.y = 2.0 * ${WATER_Y.toFixed(3)} - p.y;
            p.x += sin(uTime * 1.4 + p.z * 2.0) * 0.025;
            a *= 0.42 * over;
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(0.2, -mv.z);
          gl_PointSize = clamp(uSize * (0.6 + 0.6 * flash) / dist, 3.0, 46.0);
          vA = a * uGlow * exp(-dist * 0.03);
          vCore = flash;
        }`,
      fragmentShader: `varying float vA; varying float vCore;
        void main(){
          vec2 q = gl_PointCoord - 0.5; float r2 = dot(q, q) * 4.0;
          float core = exp(-r2 * 22.0); float halo = max(0.0, exp(-r2 * 4.0) - 0.0183) * 0.5;
          float a = (core + halo) * vA;
          if (a < 0.002) discard;
          vec3 c = vec3(0.78, 1.0, 0.3) * a * 3.2 + vec3(1.0, 1.0, 0.85) * core * vA * vCore * 0.8;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
  const flies = new THREE.Points(fg, flyMat(false));
  const mirrored = new THREE.Points(fg, flyMat(true));
  for (const p of [flies, mirrored]) p.frustumCulled = false;
  flies.renderOrder = 3;
  mirrored.renderOrder = 1;
  scene.add(mirrored, flies);
  const flyMats = [flies.material, mirrored.material] as THREE.ShaderMaterial[];

  /** More fireflies, waking in the undergrowth away from the water (chapter 09, at dusk). */
  function addSwarm(center: THREE.Vector3, radius: number, n: number) {
    const h = new Float32Array(n * 3);
    const sd = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      h[i * 3] = center.x + Math.cos(a) * r;
      h[i * 3 + 1] = 0.3 + Math.pow(rand(), 1.4) * 2.2;
      h[i * 3 + 2] = center.z + Math.sin(a) * r;
      sd[i * 4] = rand() * 100;
      sd[i * 4 + 1] = 3.2 + rand() * 3.2;
      sd[i * 4 + 2] = 0.2 + rand() * 0.5;
      sd[i * 4 + 3] = 0.6 + rand() * 0.7;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(h, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 4));
    const pts = new THREE.Points(g, flyMat(false));
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    scene.add(pts);
    flyMats.push(pts.material as THREE.ShaderMaterial);
    return pts.material as THREE.ShaderMaterial;
  }

  // ── Banks: plants along both sides, none in the camera's way in ─────────────────────────────────
  /** Plant the banks, keeping clear of the given lines on the ground (the camera's way in). */
  function plantBanks(keepClear: [THREE.Vector3, THREE.Vector3][]) {
    const clearOf = (x: number, z: number, r: number) =>
      keepClear.every(([a, b]) => {
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const t = Math.min(
          1,
          Math.max(0, ((x - a.x) * abx + (z - a.z) * abz) / Math.max(1e-6, abx * abx + abz * abz)),
        );
        return Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t)) >= r;
      });
    const nBank = opts.lite ? 22 : 40;
    for (let tries = 0, placed = 0; placed < nBank && tries < 400; tries++) {
      const s = (rand() * 2 - 1) * 30;
      const side = rand() < 0.5 ? -1 : 1;
      const d = side * (HW + 0.35 + rand() * 2.6);
      at(s, d, 0, v);
      if (!clearOf(v.x, v.z, 1.4)) continue;
      const shrub = rand() < 0.3;
      const o = opts.understory(rand(), shrub);
      o.position.copy(v);
      o.rotation.y = rand() * Math.PI * 2;
      o.scale.setScalar(shrub ? 0.9 + rand() * 0.6 : 1.1 + rand() * 1.3);
      o.userData.riverBank = true;
      scene.add(o);
      placed++;
    }
  }

  /** Clear the stream bed: anything planted in it (from the forest built before) is taken out. */
  function clearBed() {
    const inBed = (x: number, z: number, margin: number) => {
      const l = local(x, z);
      return (
        l.s > HEAD && l.s < LENGTH && Math.abs(l.d) < HW * bankAt(l.s, l.d < 0 ? -1 : 1) + margin
      );
    };
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    scene.traverse((o) => {
      const inst = o as THREE.InstancedMesh;
      if (inst.isInstancedMesh) {
        inst.updateMatrixWorld(true);
        let changed = false;
        for (let i = 0; i < inst.count; i++) {
          inst.getMatrixAt(i, m);
          p.setFromMatrixPosition(m).applyMatrix4(inst.matrixWorld);
          if (inBed(p.x, p.z, 0.4)) {
            inst.setMatrixAt(i, zero);
            changed = true;
          }
        }
        if (changed) inst.instanceMatrix.needsUpdate = true;
      }
    });
    for (const o of [...scene.children]) {
      if (
        o === ground ||
        o === bed ||
        o === water.mesh ||
        o.userData.water ||
        o === flies ||
        o === mirrored ||
        o.userData.riverBank
      )
        continue;
      if ((o as THREE.Light).isLight || (o as THREE.InstancedMesh).isInstancedMesh) continue;
      if (o.renderOrder === -10) continue; // the sky
      if (o.position.lengthSq() === 0) continue; // whole-scene groups placed at the origin
      if (inBed(o.position.x, o.position.z, 0.8)) o.visible = false;
    }
  }

  // ── Night ──────────────────────────────────────────────────────────────────────────────────────
  const hemi = scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as
    THREE.HemisphereLight | undefined;
  const hemiBase = hemi
    ? { i: hemi.intensity, c: hemi.color.clone(), g: hemi.groundColor.clone() }
    : null;
  const dome = scene.children.find((o) => o.renderOrder === -10) as THREE.Mesh | undefined;
  const domeU = (dome?.material as THREE.ShaderMaterial | undefined)?.uniforms;
  const domeBase = domeU ? { i: domeU.uIntensity.value as number } : null;
  const domeFog = domeU ? (domeU.uFog.value as THREE.Color).clone() : null;
  if (domeU && domeFog) domeU.uFog.value = domeFog.clone();
  const nightSky = new THREE.Color(0x0b1626);
  const nightHemi = new THREE.Color(0x8aa2d6);
  const nightGround = new THREE.Color(0x070a08);

  /** 0 = day as the opening built it, 1 = night on the stream. */
  function setNight(n: number) {
    if (hemi && hemiBase) {
      hemi.intensity = THREE.MathUtils.lerp(hemiBase.i, 0.34, n);
      hemi.color.copy(hemiBase.c).lerp(nightHemi, n);
      hemi.groundColor.copy(hemiBase.g).lerp(nightGround, n);
    }
    if (domeU && domeBase && domeFog) {
      domeU.uIntensity.value = THREE.MathUtils.lerp(domeBase.i, 0.06, n);
      (domeU.uFog.value as THREE.Color).copy(domeFog).lerp(nightSky, n);
    }
    // They show in the dark, not by day: faint until dusk is well on, then full at night.
    for (const m of flyMats) m.uniforms.uGlow.value = 0.08 + 0.92 * n * n;
  }

  /**
   * The mirror costs a second render of the forest, so it only runs where the stream is the subject
   * (the finale); further off it is a dark sheet with the fireflies' reflections drawn as points.
   */
  function setReflect(on: boolean) {
    water.mesh.visible = on;
    mirrored.visible = !on;
  }
  // While the mirror is off, the same water without it: ripples, depth, soft shore, the sky's colour.
  const farWater = makeWater({
    geometry: wg,
    level: WATER_Y,
    depthGLSL: riverConst,
    size: [1, 1],
    ripple: 0.035,
    flowMap,
    absorb: [2.2, 1.5, 1.6],
    shore: 0.06,
    mirror: false,
  });
  const far = farWater.mesh;
  far.userData.water = true;
  scene.add(far);
  const wSky = new THREE.Color();
  const wFoam = new THREE.Color();
  const wSky2 = new THREE.Color();

  /** Per frame: time (s), and the pixel scale of the lens (for the fireflies' size). */
  function update(time: number, camera: THREE.PerspectiveCamera, heightPx: number) {
    uniforms.uTime.value = time;
    far.visible = !water.mesh.visible;
    {
      if (wSun) wSunDir.copy(wSun.position).sub(wSun.target.position).normalize();
      wSunCol.copy(wSun?.color ?? wSunCol).multiplyScalar((wSun?.intensity ?? 0) * 0.5);
      // Wet mud under the water, lit by the sky; the deep water nearly black, brown-green.
      wFloor
        .set(0x3a3128)
        .multiply(wHemi?.color ?? new THREE.Color(1, 1, 1))
        .multiplyScalar((wHemi?.intensity ?? 1) * 0.6);
      wDeep.set(0x0a0d08).multiplyScalar((wHemi?.intensity ?? 1) * 0.5);
      const fog = scene.fog as THREE.FogExp2 | null;
      // Without the mirror the surface shows the forest's light: the sky seen through the canopy.
      wSky.copy(wHemi?.color ?? wSky).multiplyScalar((wHemi?.intensity ?? 1) * 0.35);
      if (fog) wSky.lerp(fog.color, 0.5);
      // Foam is water and air: pale grey whatever the hour.
      wFoam.copy(wHemi?.color ?? wFoam).multiplyScalar((wHemi?.intensity ?? 1) * 0.3);
      wFoam.add(wSky2.copy(wSun?.color ?? wFoam).multiplyScalar((wSun?.intensity ?? 0) * 0.13));
      const grey = wFoam.r * 0.3 + wFoam.g * 0.59 + wFoam.b * 0.11;
      wFoam.lerp(wSky2.setRGB(grey, grey, grey), 0.6).multiplyScalar(0.85);
      const w = water.mesh.visible ? water : farWater;
      w.update({
        time,
        sunDir: wSunDir,
        sunCol: wSunCol,
        floor: wFloor,
        deep: wDeep,
        fog,
        sky: wSky,
        foam: wFoam,
      });
    }
    const px = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    for (const m of flyMats) {
      m.uniforms.uTime.value = time;
      m.uniforms.uSize.value = 0.17 * px;
    }
  }

  return {
    mirror: water.mesh,
    at,
    local,
    setNight,
    setReflect,
    setFlow,
    update,
    plantBanks,
    clearBed,
    addSwarm,
    nightSky,
    halfWidth: HW,
  };
}
