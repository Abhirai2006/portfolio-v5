/**
 * Water that reads as water (shared by the Sahara's oasis and the Amazon's stream).
 *
 * A planar mirror (three's Reflector renders the scene from below the surface) seen through small
 * moving ripples, mixed by Fresnel: at a low angle water is nearly a mirror, looking down into it you
 * see its floor. The floor is seen through the water's colour, which absorbs red first (so it turns
 * green-blue with depth), and the water fades out where it gets shallow, so the shore is soft and
 * follows the real ground. The sun (or moon) glints off the ripples.
 *
 * The caller gives the depth under any point as GLSL (`float waterDepth(vec2 xz)`, metres), and
 * updates the light, floor colour and fog each frame.
 */
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

export type WaterOptions = {
  /** Flat geometry in the XY plane (it is turned to lie level). Cover the whole basin; dry parts discard. */
  geometry: THREE.BufferGeometry;
  /** Height of the surface. */
  level: number;
  /** GLSL defining `float waterDepth(vec2 xz)`: metres of water under that point (≤ 0: dry). */
  depthGLSL: string;
  /** Reflection texture size, pixels. */
  size: [number, number];
  /** Ripple strength (slope), and flow (m/s, along xz) for a stream; 0 for a still pool. */
  ripple: number;
  flow?: [number, number];
  /** Absorption per metre (r, g, b): how fast each colour fades with the path through the water. */
  absorb: [number, number, number];
  /** Depth (metres) over which the water fades in from the shore. */
  shore: number;
  /**
   * false: no mirror render (cheap; for water seen from afar or while the camera is elsewhere). The
   * surface then reflects the sky's colour, with the same ripples, depth and soft shore.
   */
  mirror?: boolean;
  /**
   * A flow map (forest/flow.ts) instead of one even `flow`: a texture of velocity, foam and chop, and
   * GLSL for where a point lies on it (`vec2 flowUv(vec2 xz)`).
   */
  flowMap?: { texture: { value: THREE.Texture | null }; uvGLSL: string };
};

const VERT = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWP;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = (depthGLSL: string) => /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform float uTime, uRipple, uShore, uFogDensity;
uniform vec2 uFlow;
uniform vec3 uSunDir, uSunCol, uFloor, uDeep, uAbsorb, uFogColor, uSky;
varying vec4 vUv;
varying vec3 vWP;
${depthGLSL}
float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
// Ripple height: a few octaves drifting in different directions (and with the flow, for a stream).
float ripples(vec2 p){
  vec2 q = p - uFlow * uTime;
  return wn(q * 2.1 + vec2(uTime * 0.21, -uTime * 0.17)) * 0.55
       + wn(q * 4.7 + vec2(-uTime * 0.33, uTime * 0.29)) * 0.3
       + wn(q * 11.0 + vec2(uTime * 0.6, uTime * 0.47)) * 0.15;
}
#ifdef FLOW_MAP
uniform sampler2D tFlow; uniform vec3 uFoam;
vec4 gFlow; vec2 gPhase; float gMix;
// The pattern is carried along by the water. Left alone it would be drawn out into threads, so two
// copies take turns: each starts afresh while the other is the one seen.
float flowRipples(vec2 p){
  float a = ripples(p - gFlow.xy * gPhase.x); float b = ripples(p + 31.7 - gFlow.xy * gPhase.y);
  return mix(a, b, gMix);
}
float lace(vec2 p){
  vec2 w = vec2(wn(p * 1.3 + 3.0), wn(p * 1.3 + 19.0)) * 0.9;
  float a = 1.0 - abs(2.0 * wn(p * 3.4 + w) - 1.0); float b = 1.0 - abs(2.0 * wn(p * 8.7 - w * 2.0) - 1.0);
  return a * 0.55 + b * 0.3 + wn(p * 23.0) * 0.15;
}
#define RIPPLES flowRipples
#else
#define RIPPLES ripples
#endif
void main() {
  float depth = waterDepth(vWP.xz);
  if (depth <= 0.0) discard;
#ifdef FLOW_MAP
  gFlow = texture2D(tFlow, flowUv(vWP.xz));
  const float TURN = 2.4; float ph = uTime / TURN + wn(vWP.xz * 0.6) * 0.5;
  gPhase = (fract(vec2(ph, ph + 0.5)) - 0.5) * TURN; gMix = abs(2.0 * fract(ph) - 1.0);
  float uRippleHere = uRipple * (1.0 + 3.2 * gFlow.w);
#else
  float uRippleHere = uRipple;
#endif
  float e = 0.05;
  float h0 = RIPPLES(vWP.xz);
  vec2 g = vec2(RIPPLES(vWP.xz + vec2(e, 0.0)) - h0, RIPPLES(vWP.xz + vec2(0.0, e)) - h0) / e;
  vec3 N = normalize(vec3(-g.x * uRippleHere, 1.0, -g.y * uRippleHere));
  vec3 V = normalize(cameraPosition - vWP);
  float cosT = max(dot(N, V), 0.0);
  float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
  // The mirror image, shifted by the ripples.
#ifdef NO_MIRROR
  vec3 refl = uSky * (0.75 + 0.25 * N.y);
#else
  vec4 uv = vUv;
  uv.xy += N.xz * uv.w * 0.035;
  vec3 refl = texture2DProj(tDiffuse, uv).rgb;
#endif
  // Looking into the water: the floor, seen through the water's colour along the light's path.
  float path = depth / max(cosT, 0.2);
  vec3 through = exp(-uAbsorb * path);
  vec3 under = uFloor * through + uDeep * (1.0 - through);
  vec3 col = mix(under, refl, F);
  // The sun's glint on the ripples.
  vec3 H = normalize(uSunDir + V);
  col += uSunCol * pow(max(dot(N, H), 0.0), 260.0) * 5.0;
#ifdef FLOW_MAP
  if (gFlow.z > 0.01) {
    float l = mix(lace(vWP.xz - gFlow.xy * gPhase.x), lace(vWP.xz + 31.7 - gFlow.xy * gPhase.y), gMix);
    float f = smoothstep(0.98 - gFlow.z * 0.8, 1.2 - gFlow.z * 0.62, l + 0.08);
    col = mix(col, uFoam * (0.35 + 0.8 * l), f * 0.85);
  }
#endif
  float d = length(cameraPosition - vWP);
  col = mix(col, uFogColor, 1.0 - exp(-uFogDensity * uFogDensity * d * d));
  gl_FragColor = vec4(col, smoothstep(0.0, uShore, depth));
}`;

export type Water = {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  /** Per frame: time, light (direction towards it, colour × strength), the floor's lit colour, fog. */
  update: (o: {
    time: number;
    sunDir: THREE.Vector3;
    sunCol: THREE.Color;
    floor: THREE.Color;
    deep: THREE.Color;
    fog?: THREE.Fog | THREE.FogExp2 | null;
    /** What the surface reflects when it has no mirror. */
    sky?: THREE.Color;
    /** Foam, lit (with a flow map). */
    foam?: THREE.Color;
  }) => void;
};

export function makeWater(o: WaterOptions): Water {
  const uniforms = {
    color: { value: new THREE.Color(1, 1, 1) },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uRipple: { value: o.ripple },
    uShore: { value: o.shore },
    uFlow: { value: new THREE.Vector2(...(o.flow ?? [0, 0])) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color() },
    uFloor: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color() },
    uAbsorb: { value: new THREE.Vector3(...o.absorb) },
    uFogColor: { value: new THREE.Color() },
    uFogDensity: { value: 0 },
    uSky: { value: new THREE.Color() },
    tFlow: o.flowMap?.texture ?? { value: null },
    uFoam: { value: new THREE.Color() },
  };
  const frag = (o.flowMap ? `#define FLOW_MAP\n${o.flowMap.uvGLSL}\n` : "") + FRAG(o.depthGLSL);
  let mesh: THREE.Mesh;
  if (o.mirror === false) {
    uniforms.textureMatrix.value = new THREE.Matrix4() as unknown as null;
    mesh = new THREE.Mesh(
      o.geometry,
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERT,
        fragmentShader: "#define NO_MIRROR\n" + frag,
      }),
    );
  } else {
    mesh = new Reflector(o.geometry, {
      textureWidth: o.size[0],
      textureHeight: o.size[1],
      clipBias: 0.003,
      shader: { name: "Water", uniforms, vertexShader: VERT, fragmentShader: frag },
    });
  }
  const mat = mesh.material as THREE.ShaderMaterial;
  mat.transparent = true;
  mat.depthWrite = false;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = o.level;
  mesh.renderOrder = 2;
  const u = mat.uniforms;
  // (Reflector copies its uniforms: keep the flow map shared, so a later bake reaches it.)
  if (o.flowMap) u.tFlow = o.flowMap.texture;
  return {
    mesh,
    uniforms: u,
    update({ time, sunDir, sunCol, floor, deep, fog, sky, foam }) {
      u.uTime.value = time;
      if (foam) (u.uFoam.value as THREE.Color).copy(foam);
      if (sky) (u.uSky.value as THREE.Color).copy(sky);
      (u.uSunDir.value as THREE.Vector3).copy(sunDir);
      (u.uSunCol.value as THREE.Color).copy(sunCol);
      (u.uFloor.value as THREE.Color).copy(floor);
      (u.uDeep.value as THREE.Color).copy(deep);
      if (fog && (fog as THREE.FogExp2).isFogExp2) {
        (u.uFogColor.value as THREE.Color).copy(fog.color);
        u.uFogDensity.value = (fog as THREE.FogExp2).density;
      } else if (fog) {
        // Linear fog: an equivalent exponential density, near enough for water a few tens of metres off.
        (u.uFogColor.value as THREE.Color).copy(fog.color);
        u.uFogDensity.value = 1.2 / Math.max(1, (fog as THREE.Fog).far);
      } else u.uFogDensity.value = 0;
    },
  };
}
