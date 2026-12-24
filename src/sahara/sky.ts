/**
 * The Sahara's sky through one day (V60): colours follow the sun's height, the sun is a real-size
 * disc (half a degree across), and when it is well below the horizon the stars and the Milky Way come
 * out. Also drives the sun light, the sky light, the haze and the exposure (the eye adjusting).
 */
import * as THREE from "three";
import { PUFFS_GLSL } from "@/lib/air";

export type SkyKey = {
  el: number; // sun elevation, degrees
  zenith: string;
  horizon: string;
  glow: string; // around the sun near the horizon
  bright: number; // sky radiance scale
  sun: string; // sunlight colour
  sunI: number; // sunlight intensity
  exposure: number;
  night: number; // stars and Milky Way, 0..1
};

// Read from photographs of desert skies at each sun height (twilight bands: civil 0..-6°, nautical
// to -12°, astronomical to -18°, after which the sky is fully dark).
const KEYS: SkyKey[] = [
  {
    el: -20,
    zenith: "#01030a",
    horizon: "#04070f",
    glow: "#04060c",
    bright: 0.35,
    sun: "#000000",
    sunI: 0,
    exposure: 2.6,
    night: 1,
  },
  {
    el: -12,
    zenith: "#060c22",
    horizon: "#121a34",
    glow: "#1c1a36",
    bright: 0.45,
    sun: "#000000",
    sunI: 0,
    exposure: 2.2,
    night: 0.85,
  },
  {
    el: -6,
    zenith: "#15265a",
    horizon: "#4c4f78",
    glow: "#a55c58",
    bright: 0.7,
    sun: "#000000",
    sunI: 0,
    exposure: 1.7,
    night: 0.25,
  },
  {
    el: -2,
    zenith: "#2a4683",
    horizon: "#b98a86",
    glow: "#f07c45",
    bright: 0.95,
    sun: "#ff7a36",
    sunI: 0,
    exposure: 1.4,
    night: 0,
  },
  {
    el: 1,
    zenith: "#3a5d9c",
    horizon: "#e6a77e",
    glow: "#ff8a3a",
    bright: 1.1,
    sun: "#ff8c42",
    sunI: 1.6,
    exposure: 1.15,
    night: 0,
  },
  {
    el: 6,
    zenith: "#4677b8",
    horizon: "#ecc5a0",
    glow: "#ffb066",
    bright: 1.25,
    sun: "#ffbf80",
    sunI: 3.0,
    exposure: 0.95,
    night: 0,
  },
  {
    el: 18,
    zenith: "#5f8fc2",
    horizon: "#ddd8cb",
    glow: "#ffe0b0",
    bright: 1.35,
    sun: "#ffe4c2",
    sunI: 3.6,
    exposure: 0.78,
    night: 0,
  },
  {
    el: 45,
    zenith: "#86a7c4",
    horizon: "#e4dccb",
    glow: "#fff0d8",
    bright: 1.45,
    sun: "#fff1de",
    sunI: 4.0,
    exposure: 0.68,
    night: 0,
  },
  {
    el: 90,
    zenith: "#90aec8",
    horizon: "#e6decd",
    glow: "#fff4e4",
    bright: 1.5,
    sun: "#fff4e6",
    sunI: 4.2,
    exposure: 0.64,
    night: 0,
  },
];

const lin = (hex: string) => new THREE.Color(hex); // THREE.Color converts sRGB hex to linear

function sample(elDeg: number, KEYS: SkyKey[]) {
  let i = 0;
  while (i < KEYS.length - 2 && elDeg > KEYS[i + 1].el) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = THREE.MathUtils.clamp((elDeg - a.el) / (b.el - a.el), 0, 1);
  const mix = (x: string, y: string) => lin(x).lerp(lin(y), t);
  const num = (x: number, y: number) => x + (y - x) * t;
  return {
    zenith: mix(a.zenith, b.zenith),
    horizon: mix(a.horizon, b.horizon),
    glow: mix(a.glow, b.glow),
    bright: num(a.bright, b.bright),
    sun: mix(a.sun, b.sun),
    sunI: num(a.sunI, b.sunI),
    exposure: num(a.exposure, b.exposure),
    night: num(a.night, b.night),
  };
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always at the far plane
}`;

const FRAG = /* glsl */ `
uniform vec3 uZenith, uHorizon, uGlow, uSunDir, uSunCol;
uniform float uCirrus; uniform float uBright, uNight, uSunVis, uDust, uGlare; uniform vec3 uPole, uCore; uniform vec4 uVeil; uniform float uDrift; ${PUFFS_GLSL}
varying vec3 vDir;
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, mix(0.55, 0.85, uDust), h), mix(0.55, 0.9, uDust)));
  // Light scattered around the sun, strongest near the horizon (long path through the air).
  float c = max(dot(d, uSunDir), 0.0);
  float low = 1.0 - smoothstep(-0.05, 0.45, uSunDir.y);
  col += uGlow * mix(0.62, 1.0, uGlare) * (pow(c, 6.0) * (0.35 + 0.65 * low) + pow(c, 48.0) * 0.8) * (1.0 - 0.6 * h);
  // A thin warm band right on the horizon at dawn and dusk.
  col += uGlow * low * 0.35 * exp(-abs(d.y) * 18.0) * (0.4 + 0.6 * pow(c, 2.0));
  col *= uBright;
  // The sun: 0.53° across, with a little limb darkening; very bright so it reads as the sun.
  float r = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  float disc = 1.0 - smoothstep(0.0040, 0.0050, r);
  col += uSunCol * disc * 60.0 * uSunVis * (0.75 + 0.25 * smoothstep(0.0048, 0.0, r));
  // Glare: the eye (and any lens) spreads the sun's light around its disc.
  float day = smoothstep(0.0, 0.25, uSunDir.y);
  col += uSunCol * uSunVis * (exp(-r * r / 0.0011) * 2.6 + exp(-r / 0.045) * 0.9 + exp(-r / 0.19) * 0.22) * mix(0.35, 1.0, day) * uGlare;
  // The Milky Way: a band of faint light with dark dust lanes, brightest towards its core.
  if (uNight > 0.001) {
    // Where it really stands (GALAXY below): core is Sagittarius, n the galactic pole.
    vec3 n = uPole; vec3 core = uCore;
    float b = dot(d, n);
    float clump = fbm(d * 11.0 + vec3(1.7));
    float fine = fbm(d * 38.0);
    float wob = b + 0.03 * (fbm(d * 5.0) - 0.5);
    float fine2 = fbm(d * 95.0 + 7.0);
    float band = exp(-wob * wob / 0.011) * pow(clump, 1.6) * 2.1 * (0.35 + 0.8 * fine + 0.6 * fine2 * fine2);
    float glow = exp(-wob * wob / 0.05) * 0.2;
    float lane = exp(-pow((wob - 0.012) / 0.04, 2.0)) * smoothstep(0.38, 0.62, fbm(d * 9.0 + 3.0) * 0.7 + fine * 0.35);
    float coreBoost = 0.5 + 2.5 * pow(max(dot(d, core), 0.0), 8.0);
    vec3 mw = mix(vec3(0.75, 0.8, 1.0), vec3(1.0, 0.86, 0.68), coreBoost * 0.3) * (band + glow) * coreBoost * (1.0 - 0.9 * lane) * 0.035;
    // Extinction: faint near the horizon.
    col += mw * uNight * smoothstep(0.0, 0.25, d.y);
  }
  // High cloud of ice, combed into streaks by the wind. At sunrise and sunset it is lit from below: gold by
  // the sun, then orange, rose, and violet on the far side (Everest, V101).
  if (uCirrus > 0.0 && d.y > 0.004) {
    vec2 q = d.xz / (d.y + 0.09); q = mat2(0.82, -0.57, 0.57, 0.82) * q + vec2(uDrift * 0.004, 0.0);
    vec2 w = vec2(fbm(vec3(q * 0.55, 3.0)), fbm(vec3(q * 0.55 + 7.0, 5.0))) - 0.5;
    vec2 s = q + w * 1.0;
    float sheet = fbm(vec3(s.x * 0.42, s.y * 1.15, 1.0));
    float hair = fbm(vec3(s.x * 1.1 + w.y * 1.0, s.y * 6.5, 11.0));
    float fine = fbm(vec3(s.x * 3.2, s.y * 17.0, 21.0));
    float a = smoothstep(0.46, 0.76, sheet * 0.66 + hair * 0.30 + fine * 0.12) * smoothstep(0.01, 0.10, d.y) * (1.0 - 0.45 * smoothstep(0.5, 0.95, d.y));
    float near = pow(c, 5.0); float side = 0.5 + 0.5 * dot(d, uSunDir);
    float set = smoothstep(-0.13, -0.03, uSunDir.y) * (1.0 - smoothstep(0.10, 0.32, uSunDir.y));
    vec3 fire = mix(vec3(0.42, 0.20, 0.42), vec3(0.95, 0.27, 0.24), smoothstep(0.15, 0.7, side)); fire = mix(fire, vec3(1.5, 0.62, 0.20), smoothstep(0.62, 0.98, side)); fire += vec3(1.6, 0.9, 0.35) * near * 0.9;
    vec3 day_ = uHorizon * 0.9 + vec3(0.5) * smoothstep(0.1, 0.4, uSunDir.y);
    vec3 lit = mix(uHorizon * 0.55, day_, smoothstep(-0.1, 0.35, uSunDir.y)) ; lit = mix(lit, fire * (0.75 + 0.5 * hair), set);
    col = mix(col, lit * mix(1.0, uBright, 0.6), a * uCirrus * mix(0.42, 0.88, set));
  }
  // Low over the edge of the world the sun burns gold and spreads.
  if (uCirrus > 0.0) { float r2 = acos(clamp(dot(d, uSunDir), -1.0, 1.0)); col += vec3(1.0, 0.55, 0.18) * uSunVis * low * (exp(-r2 / 0.035) * 1.9 + exp(-r2 / 0.13) * 0.42); }
  if (uVeil.a > 0.0) col = mix(col, uVeil.rgb * puffs(d, uDrift), uVeil.a);
  gl_FragColor = vec4(col, 1.0);
}`;

const STAR_VERT = /* glsl */ `
attribute float aMag; attribute vec3 aCol; attribute float aSeed;
uniform float uNight, uTime, uPx;
varying vec3 vCol; varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w; // at the far plane
  float alt = normalize(position).y;
  // Twinkle, stronger near the horizon (more air), and extinction low down.
  float tw = 1.0 + 0.35 * (1.0 - alt) * sin(uTime * (2.0 + aSeed * 5.0) + aSeed * 40.0);
  vA = aMag * uNight * tw * smoothstep(0.0, 0.2, alt);
  vCol = aCol;
  gl_PointSize = uPx * (1.2 + 1.8 * aMag);
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vCol; varying float vA;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float f = exp(-dot(q, q) * 22.0);
  gl_FragColor = vec4(vCol * vA * f * 3.0, 1.0);
}`;

export type Sky = {
  update: (sunDir: THREE.Vector3, time: number, camPos: THREE.Vector3) => void;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  /** Exposure the stage should use now. */
  exposure: number;
  /** How dark it is (0 day … 1 full night). */
  night: number;
  /** Horizon haze colour (also the fog colour). */
  haze: THREE.Color;
  /** Cloud over the sky: colour and cover (0..1). */
  veil: THREE.Vector4;
};

/** The Sahara (V72): the September equinox at 23.4 N, 20:30 local solar time; the core in the south-west. */
const GALAXY = { pole: [-0.808, -0.162, -0.566], core: [-0.578, 0.41, 0.706] };

export function buildSky(
  scene: THREE.Scene,
  {
    lite,
    pixelRatio,
    keys = KEYS,
    galaxy = GALAXY,
    desert = true,
    glare = 1,
    cirrus = 0,
  }: {
    lite: boolean;
    pixelRatio: number;
    /** Another place's sky colours by sun height (Everest's, V85). */
    keys?: SkyKey[];
    galaxy?: { pole: number[]; core: number[] };
    /** Desert haze, dust and warm light thrown back by the sand. */
    desert?: boolean;
    /** How far the sun's light spreads round its disc: less in thin, clean air. */
    glare?: number;
    /** High streaked cloud, 0..1. */
    cirrus?: number;
  },
): Sky {
  const uniforms = {
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color() },
    uBright: { value: 1 },
    uNight: { value: 0 },
    uSunVis: { value: 1 },
    /** Dust lifted by the day's heat, 0..1: the haze reaches higher up the sky. */
    uDust: { value: 0 },
    uPole: { value: new THREE.Vector3(...galaxy.pole).normalize() },
    uCore: { value: new THREE.Vector3(...galaxy.core).normalize() },
    uGlare: { value: glare },
    uCirrus: { value: cirrus },
    /** Cloud closing in: its colour, and how much of the sky it hides. */
    uVeil: { value: new THREE.Vector4(0, 0, 0, 0) },
    uDrift: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(800, 48, 24),
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  // Stars: about as many as the eye sees on a moonless desert night, brightest few rare.
  const n = lite ? 6000 : 15000;
  const pos = new Float32Array(n * 3);
  const mag = new Float32Array(n);
  const col = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  let s = 12345;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    let y = rnd();
    let a = rnd() * Math.PI * 2;
    const band = i > n * 0.45;
    if (band) {
      // More than half the faint stars crowd towards the galaxy's plane (seen edge-on from inside it).
      for (let k = 0; k < 40; k++) {
        const rr = Math.sqrt(1 - y * y);
        const [px, py, pz] = galaxy.pole;
        const lat = Math.cos(a) * rr * px + y * py + Math.sin(a) * rr * pz;
        if (rnd() < Math.exp(-(lat * lat) / 0.014)) break;
        y = rnd();
        a = rnd() * Math.PI * 2;
      }
    }
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 780, y * 780, Math.sin(a) * r * 780], i * 3);
    mag[i] = band ? 0.012 + 0.1 * Math.pow(rnd(), 3) : Math.pow(rnd(), 6);
    const t = rnd();
    const c =
      t < 0.15
        ? [1, 0.78, 0.6]
        : t < 0.4
          ? [1, 0.93, 0.85]
          : t < 0.85
            ? [0.95, 0.97, 1]
            : [0.78, 0.86, 1];
    col.set(c, i * 3);
    seed[i] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aMag", new THREE.BufferAttribute(mag, 1));
  g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const starU = { uNight: { value: 0 }, uTime: { value: 0 }, uPx: { value: pixelRatio } };
  const stars = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: starU,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  scene.add(stars);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  const haze = new THREE.Color();
  if (desert) scene.fog = new THREE.FogExp2(haze, 0.00125);

  const sky: Sky = {
    sun,
    hemi,
    exposure: 1,
    night: 0,
    haze,
    veil: uniforms.uVeil.value,
    update(sunDir, time, camPos) {
      dome.position.copy(camPos);
      stars.position.copy(camPos);
      const el = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(sunDir.y, -1, 1)));
      const k = sample(el, keys);
      uniforms.uZenith.value.copy(k.zenith);
      uniforms.uHorizon.value.copy(k.horizon);
      uniforms.uGlow.value.copy(k.glow);
      uniforms.uSunDir.value.copy(sunDir);
      uniforms.uSunCol.value.copy(k.sun);
      uniforms.uBright.value = k.bright;
      uniforms.uNight.value = k.night;
      uniforms.uSunVis.value = THREE.MathUtils.smoothstep(el, -0.6, 0.4);
      const dust = desert ? THREE.MathUtils.smoothstep(el, 14, 42) : 0;
      uniforms.uDust.value = dust;
      // Air clear enough to see the far megadunes; hazier once the day has lifted the dust.
      if (scene.fog) (scene.fog as THREE.FogExp2).density = 0.00125 + 0.0005 * dust;
      starU.uNight.value = k.night * (1 - uniforms.uVeil.value.w);
      starU.uTime.value = time;
      uniforms.uDrift.value = time;
      sun.color.copy(k.sun);
      sun.intensity = k.sunI;
      sun.visible = k.sunI > 0.01;
      // Sky light from above, warm light thrown back by the sand from below.
      hemi.color
        .copy(k.zenith)
        .lerp(k.horizon, 0.35)
        .multiplyScalar(0.9 * k.bright);
      // Bright sand throws back about a third of the sunlight: by day it lights the shadows from below.
      hemi.groundColor
        .set(desert ? "#c08550" : "#8f98a6")
        .multiplyScalar(desert ? 0.12 + 0.3 * k.sunI : 0.05 + 0.13 * k.sunI);
      hemi.intensity = 1.0 + 0.55 * THREE.MathUtils.smoothstep(el, 4, 30) + 2.4 * k.night;
      // At night the starlit sand still shows a little (the eye adapts; this is the floor of it).
      if (k.night > 0) hemi.color.lerp(new THREE.Color("#2a3a66"), k.night * 0.8);
      haze
        .copy(k.horizon)
        .multiplyScalar(k.bright)
        .lerp(k.glow.clone().multiplyScalar(k.bright), 0.15);
      if (scene.fog) (scene.fog as THREE.FogExp2).color.copy(haze);
      sky.exposure = k.exposure;
      sky.night = k.night;
    },
  };
  return sky;
}
