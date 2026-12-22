/**
 * Humid air: the exponential fog (aerial perspective) gains a low-lying mist that hugs the ground,
 * as it does in a rainforest after rain, and the 360° photo sky fades into the same mist at the
 * horizon so the photo and the 3D forest share one atmosphere. Used by opening.ts.
 */
import * as THREE from "three";

let restore: (() => void) | null = null;

/**
 * Light through the canopy (V73). Only a percent or two of the sun reaches a rainforest's floor, most
 * of it as small moving flecks and shafts. `OPEN` lists where the roof is open instead: lines on the
 * ground (x0, z0, x1, z1) with a half-width in metres. The same pattern is written twice, here and in
 * GLSL, so the shafts (canopy.ts) stand exactly where the floor is lit.
 */
const OPEN: [number, number, number, number, number][] = [
  [0, 6, -2, -62, 12.5], // the treefall gap the walk starts in
  [27.7, -94.4, 27.7, -94.4, 1.9], // the heliconia's small gap (05)
  [24.9, -92.8, 24.9, -92.8, 0.7], // a fleck on the leafcutters' trail (03)
  [26.3, -93.6, 26.5, -93.9, 0.75], // and one over the frogs' hollow (04)
  [10.7, -93.2, 10.7, -93.2, 0.62], // the shaft where the clearwings gather (07)
  [-1.79, -89.51, -1.79, -89.51, 0.85], // the termites' nest on the giant's flank (08)
  [-17, -94.8, 29.7, -117.7, 5.5], // over the stream, from the waterfall to its first bend
];
const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => {
  const a = fract(x * 0.1031);
  const b = fract(y * 0.103);
  const d = a * (b + 33.33) + b * (a + 33.33);
  return fract((a + b + 2 * d) * (a + d + b * 0.7));
};
function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let u = x - ix;
  let v = y - iy;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u;
  const b = hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u;
  return a * (1 - v) + b * v;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How much direct sun reaches the ground at (x, z) through the closed canopy, 0..1. */
export function fleckAt(x: number, z: number) {
  const n =
    noise(x * 1.05 + 300, z * 1.05 + 300) * 0.62 + noise(x * 2.9 + 340, z * 2.9 + 340) * 0.38;
  const gap = noise(x * 0.17 + 320, z * 0.17 + 320) - 0.5;
  return smooth(0.62, 0.74, n + gap * 0.42);
}
const f1 = (n: number) => n.toFixed(3);
const CANOPY_GLSL = `
float cHash(vec2 p){ float a = fract(p.x * 0.1031); float b = fract(p.y * 0.103); float d = a * (b + 33.33) + b * (a + 33.33);
  return fract((a + b + 2.0 * d) * (a + d + b * 0.7)); }
float cNoise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float cOpen(vec2 p, vec2 a, vec2 b, float r){ vec2 d = b - a; float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-4), 0.0, 1.0);
  return 1.0 - smoothstep(r * 0.82, r * 1.12, length(p - a - d * t)); }
float canopyLight(vec3 w){
  float under = 1.0 - smoothstep(17.0, 25.0, w.y);
  if (under <= 0.0) return 1.0;
  vec2 p = w.xz - SUN_XZ * w.y; // along the sun's ray, down to the ground
  float n = cNoise(p * 1.05 + 300.0) * 0.62 + cNoise(p * 2.9 + 340.0) * 0.38;
  float gap = cNoise(p * 0.17 + 320.0) - 0.5;
  float lit = smoothstep(0.62, 0.74, n + gap * 0.42);
${OPEN.map((o) => `  lit = max(lit, cOpen(p, vec2(${f1(o[0])}, ${f1(o[1])}), vec2(${f1(o[2])}, ${f1(o[3])}), ${f1(o[4])}));`).join("\n")}
  // Inside the hollow fig (06) the woven roots shut the sun out.
  lit *= smoothstep(1.1, 1.5, length(w.xz - vec2(15.86, -92.24)));
  return mix(1.0, 0.02 + 0.98 * lit, under);
}`;

const canopyGLSL = (sunDir: THREE.Vector3) =>
  CANOPY_GLSL.replace("SUN_XZ", `vec2(${f1(sunDir.x / sunDir.y)}, ${f1(sunDir.z / sunDir.y)})`);
/** The same light in the air, for the beams (lib/air.ts): humid air, thickest low down. */
export const airLightGLSL = (sunDir: THREE.Vector3) =>
  `${canopyGLSL(sunDir)}
float airLight(vec3 w){ if (w.y < -0.3 || w.y > 21.0) return 0.0;
  float l = smoothstep(0.3, 1.0, canopyLight(w));
  return l * (0.35 + 0.65 * exp(-max(w.y, 0.0) / 7.0)) * (1.0 - smoothstep(12.0, 21.0, w.y)); }`;

/**
 * Height fog for every built-in material (thicker near the ground, thinner up in the canopy), and the
 * canopy's light pattern on the sun. three.js keeps these snippets for the whole page, so
 * `unpatchAir` puts the originals back when the forest is left for another world.
 */
export function patchGroundMist(
  sunDir: THREE.Vector3,
  mistHeight = 3,
  mistDistance = 35,
  strength = 0.85,
  baseDensity = 0.0042,
) {
  if (restore) return;
  const C = THREE.ShaderChunk;
  const keys = [
    "fog_pars_vertex",
    "fog_vertex",
    "fog_pars_fragment",
    "fog_fragment",
    "lights_fragment_begin",
  ] as const;
  const old = keys.map((k) => C[k]);
  restore = () => {
    keys.forEach((k, i) => {
      C[k] = old[i];
    });
  };
  C.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif`;
  C.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vec4 fogWP = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    fogWP = instanceMatrix * fogWP;
  #endif
  fogWP = modelMatrix * fogWP;
  vFogWorld = fogWP.xyz;
#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${canopyGLSL(sunDir)}
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    // The mist thins with the air: where the fog is lighter (a sunlit glade), so is the mist.
    float humid = clamp( fogDensity / ${baseDensity.toFixed(5)}, 0.0, 1.5 );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    float humid = 1.0;
  #endif
  float mist = ( 1.0 - exp( - vFogDepth / ${mistDistance.toFixed(1)} ) ) * exp( - max( vFogWorld.y, 0.0 ) / ${mistHeight.toFixed(1)} ) * ${strength.toFixed(2)} * humid;
  // Looked down on from above the crowns, the floor is a dark gap between them, not a lake of mist.
  mist *= 1.0 - 0.88 * smoothstep( 9.0, 34.0, cameraPosition.y );
  fogFactor = clamp( max( fogFactor, mist ), 0.0, 1.0 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
  const call = "getDirectionalLightInfo( directionalLight, directLight );";
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    call,
    `${call}
		#ifdef USE_FOG
			directLight.color *= canopyLight( vFogWorld );
		#endif`,
  );
}
export function unpatchAir() {
  restore?.();
  restore = null;
}

/**
 * A photo sky dome that melts into the mist colour below ~20° of elevation. The photo was taken inside
 * a forest, so above the canopy (`uOpen` 1) it gives way to an open tropical sky: blue overhead, white
 * with moisture at the horizon, fair-weather cumulus. `uDim` darkens it under the trees.
 */
export function skyDome(
  map: THREE.Texture,
  fogColor: THREE.Color,
  rotationY: number,
  intensity: number,
) {
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      tSky: { value: map },
      uFog: { value: fogColor },
      uRot: { value: rotationY },
      uIntensity: { value: intensity },
      uOpen: { value: 0 },
      uDim: { value: 1 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position;
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform sampler2D tSky; uniform vec3 uFog; uniform float uRot; uniform float uIntensity; uniform float uOpen; uniform float uDim; varying vec3 vDir;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * n2(p); p = p * 2.07 + 3.1; a *= 0.5; } return s; }
      vec3 openSky(vec3 d){
        float h = max(d.y, 0.0);
        vec3 col = mix(vec3(0.62, 0.70, 0.73), vec3(0.17, 0.33, 0.58), pow(smoothstep(0.0, 0.7, h), 0.7));
        vec2 p = d.xz / (h + 0.12) * 0.9;
        float base = fbm(p + 4.0);
        float c = smoothstep(0.50, 0.68, base);
        float thick = smoothstep(0.55, 0.85, fbm(p * 1.02 + vec2(4.06, 3.98)));
        vec3 cloud = mix(vec3(0.93, 0.94, 0.93), vec3(0.60, 0.65, 0.68), thick * 0.7);
        return mix(col, cloud, c * smoothstep(0.015, 0.14, h) * 0.9);
      }
      void main(){
        vec3 d = normalize(vDir);
        float c = cos(uRot), s = sin(uRot);
        vec3 r = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
        vec2 uv = vec2(atan(r.z, r.x) / 6.2831853 + 0.5, asin(clamp(r.y, -1.0, 1.0)) / 3.1415927 + 0.5);
        vec3 sky = texture2D(tSky, uv).rgb * uIntensity;
        float elev = asin(clamp(d.y, -1.0, 1.0));
        float mist = 1.0 - smoothstep(0.12, 0.8, elev);
        vec3 inside = mix(sky, uFog, mist * 0.94);
        vec3 above = mix(openSky(d), uFog, (1.0 - smoothstep(-0.02, 0.13, elev)) * 0.9);
        gl_FragColor = vec4(mix(inside, above, uOpen) * uDim, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), mat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}
