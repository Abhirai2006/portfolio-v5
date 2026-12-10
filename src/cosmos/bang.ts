/**
 * The Big Bang (DECISIONS V26–V30). One scroll value c (0..1) drives it; nothing moves until they
 * scroll (V27). Cinematic but true to science (V30): no centre and no debris. The point of light
 * flares into a white flash that fills the screen; the hot plasma cools white → gold → deep red as
 * space expands, then fades to black (the dark ages); the first stars spark; gravity draws the gas
 * into filaments (the cosmic web), and galaxies light up where the filaments meet.
 *
 *   c 0.00–0.035  a tiny trembling point of light (the title card is over it)
 *   c 0.035–0.11  the point flares; the light spreads until it fills the screen
 *   c 0.11–0.46   plasma: expanding, cooling (≈16 000 K → 800 K colour), dimming
 *   c 0.42–0.52   the dark ages: the last red glow fades to black
 *   c 0.47–0.66   first stars ignite, densest places first
 *   c 0.52–0.86   gas falls into the web; the camera pulls straight back to show its scale
 *   c 0.64–0.90   galaxies light up at the knots and along the filaments
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";

export type BangTier = "high" | "lite";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Half the size of the cube the web fills (world units). */
const HALF = 60;

const NOISE = /* glsl */ `
float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    s += a * vnoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}
`;

/** Colour of a black body at temperature t (K), linear RGB (Tanner Helland's fit). */
const BLACKBODY = /* glsl */ `
vec3 blackbody(float t) {
  t = clamp(t, 800.0, 40000.0) / 100.0;
  float r = t <= 66.0 ? 1.0 : clamp(1.29293618606 * pow(t - 60.0, -0.1332047592), 0.0, 1.0);
  float g = t <= 66.0 ? clamp(0.39008157876 * log(t) - 0.63184144378, 0.0, 1.0)
                      : clamp(1.12989086089 * pow(t - 60.0, -0.0755148492), 0.0, 1.0);
  float b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : clamp(0.54320678911 * log(t - 10.0) - 1.19625408914, 0.0, 1.0));
  return pow(vec3(r, g, b), vec3(2.2));
}
`;

/** The point of light, the flash and the plasma: one full-screen pass behind everything. */
function makePlasma(tier: BangTier) {
  const mat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uC: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uOct: { value: tier === "high" ? 5 : 4 },
      uSteps: { value: tier === "high" ? 7 : 4 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uC, uTime, uAspect;
      uniform int uOct, uSteps;
      varying vec2 vUv;
      ${NOISE}
      ${BLACKBODY}
      void main() {
        vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
        float r = length(uv);
        vec3 col = vec3(0.0);

        // The point of light: trembling, then flaring as the first scroll sets it off.
        float flare = smoothstep(0.02, 0.105, uC);
        float trem = 0.82 + 0.18 * vnoise(vec3(uTime * 7.0, 0.0, 0.0)) + 0.1 * vnoise(vec3(uTime * 23.0, 4.0, 0.0));
        vec2 jit = (vec2(vnoise(vec3(uTime * 3.0, 1.0, 0.0)), vnoise(vec3(uTime * 3.0, 7.0, 0.0))) - 0.5) * 0.002;
        float sig = 0.0035 * exp(5.5 * flare * flare);
        float pr = length(uv - jit * (1.0 - flare));
        float point = exp(-pr * pr / (sig * sig)) * (5.0 + 30.0 * flare) * trem;
        point += exp(-pr / (sig * 7.0)) * 0.3 * trem * (1.0 + 3.0 * flare);
        col += vec3(1.0, 0.97, 0.92) * point * (1.0 - smoothstep(0.1, 0.13, uC));

        // The light spreads until it fills the screen: everywhere at once is the same as nowhere.
        // Its edge is torn and boiling, not a soft disc, and it glows hotter at the heart than at the rim.
        float R = 4.0 * pow(smoothstep(0.05, 0.12, uC), 1.6);
        vec2 nd = uv / max(r, 1e-4);
        float tear = fbm(vec3(nd * 2.3, uTime * 0.35), 4) - 0.5;
        float Re = R * (1.0 + 0.34 * tear);
        float inside = uC < 0.12 ? smoothstep(Re, Re * 0.8, r) : 1.0;
        float early = 1.0 - smoothstep(0.1, 0.125, uC);
        float front = exp(-pow((r - Re) / (0.03 + 0.12 * R), 2.0)) * early;
        float halo = exp(-max(r - Re, 0.0) / (0.04 + 0.12 * R)) * (1.0 - inside) * smoothstep(0.05, 0.065, uC) * early;
        float rr = clamp(r / max(Re, 1e-3), 0.0, 1.0);

        // Plasma: temperature falls on a log scale as space expands; brightness falls faster.
        float x = clamp((uC - 0.1) / 0.36, 0.0, 1.0);
        float cool = 1.0 - pow(1.0 - x, 1.5);
        float T = exp(mix(log(16000.0), log(800.0), cool));
        float L = 6.0 * pow(T / 16000.0, 1.2);
        float on = smoothstep(0.05, 0.1, uC) * (1.0 - smoothstep(0.42, 0.53, uC));
        if (on > 0.0 && (inside > 0.0 || front > 0.0)) {
          // Space expands: the same gas seen at ever larger scale (no centre; it grows everywhere).
          float a = 1.0 + 4.0 * cool;
          vec3 dir = normalize(vec3(uv * 0.62, -1.0));
          float em = 0.0, warm = 0.0;
          for (int i = 0; i < 8; i++) {
            if (i >= uSteps) break;
            float s = 0.7 + float(i) * 0.6;
            vec3 p = dir * s * 3.2 / a + vec3(0.0, 0.0, uTime * 0.02);
            vec3 q = p + 1.1 * vec3(vnoise(p * 1.7), vnoise(p * 1.7 + 5.2), vnoise(p * 1.7 + 9.7));
            float d = fbm(q * 3.6, uOct);
            float e = pow(clamp(d * 1.7 - 0.38, 0.0, 1.0), 2.4);
            em += e;
            warm += e * d;
          }
          em /= float(uSteps);
          warm /= max(1e-4, em * float(uSteps));
          // Early on the plasma is nearly uniform (a smooth white glow); structure shows as it cools.
          float smoothness = 1.0 - smoothstep(0.1, 0.22, uC);
          // While it is a ball, keep it below white so its boiling shows; it whites out as it fills the screen.
          float density = mix(em, 0.3, smoothness * mix(0.4, 0.8, smoothstep(0.085, 0.1, uC)));
          density *= mix(0.55, 1.0, smoothstep(0.08, 0.1, uC));
          // While it is still a ball of light, the rim is cooler (gold) than the blue-white heart.
          float rim = uC < 0.12 ? pow(rr, 3.0) * early : 0.0;
          vec3 c = blackbody(T * (0.85 + 0.3 * warm) * mix(1.0, 0.42, rim));
          col += c * L * density * on * inside * 2.2;
          col += blackbody(5200.0) * front * L * 0.5;
        }
        // Light spilling past the edge into the dark: amber, never grey.
        col += vec3(1.0, 0.42, 0.1) * halo * 0.7;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, mat };
}

type Web = {
  nodes: THREE.Vector3[];
  edges: [number, number, THREE.Vector3][]; // a, b, bend control point
};

/** Knots (where galaxy clusters will be) spread through the cube, joined to their nearest neighbours. */
function makeWeb(rand: () => number): Web {
  const nodes: THREE.Vector3[] = [];
  for (let tries = 0; nodes.length < 95 && tries < 4000; tries++) {
    const p = new THREE.Vector3(
      (rand() * 2 - 1) * HALF,
      (rand() * 2 - 1) * HALF,
      (rand() * 2 - 1) * HALF,
    );
    if (nodes.every((n) => n.distanceTo(p) > 15)) nodes.push(p);
  }
  const seen = new Set<string>();
  const edges: Web["edges"] = [];
  nodes.forEach((n, i) => {
    const near = nodes
      .map((m, j) => [j, m.distanceTo(n)] as const)
      .filter(([j]) => j !== i)
      .sort((x, y) => x[1] - y[1])
      .slice(0, 3);
    for (const [j, d] of near) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key) || d > 40) continue;
      seen.add(key);
      // Filaments are not straight: bend each through a displaced midpoint.
      const mid = n.clone().lerp(nodes[j], 0.5);
      const off = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)
        .normalize()
        .multiplyScalar(d * 0.18 * rand());
      edges.push([i, j, mid.add(off)]);
    }
  });
  return { nodes, edges };
}

function gauss(rand: () => number) {
  const u = Math.max(1e-6, rand());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

const bez = (a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) =>
  out
    .copy(a)
    .multiplyScalar((1 - t) * (1 - t))
    .addScaledVector(c, 2 * (1 - t) * t)
    .addScaledVector(b, t * t);

/** Gas and stars of the web: each particle's place in the web, and where its gas was before gravity. */
function makeMatter(web: Web, rand: () => number, tier: BangTier) {
  const nGas = tier === "high" ? 220_000 : 70_000;
  const nStar = tier === "high" ? 28_000 : 9_000;
  const n = nGas + nStar;
  const pos = new Float32Array(n * 3);
  const start = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4); // random, kind (0 gas, 1 star), ignition, size
  const lens = web.edges.map(([a, b]) => web.nodes[a].distanceTo(web.nodes[b]));
  const total = lens.reduce((s, l) => s + l, 0);
  const tmp = new THREE.Vector3();
  const pickEdge = () => {
    let r = rand() * total;
    for (let i = 0; i < lens.length; i++) if ((r -= lens[i]) <= 0) return i;
    return lens.length - 1;
  };
  for (let i = 0; i < n; i++) {
    const star = i >= nGas;
    const r = rand();
    let dens: number; // 1 at a knot, lower along a filament, 0 in a void
    if (r < 0.3) {
      // Knot: a dense ball where filaments meet.
      const k = web.nodes[Math.floor(rand() * web.nodes.length)];
      const s = 2.6 * (0.5 + rand());
      tmp.set(k.x + gauss(rand) * s, k.y + gauss(rand) * s, k.z + gauss(rand) * s);
      dens = 1;
    } else if (r < 0.93) {
      // Filament: along a bent edge, thicker near its ends.
      const [a, b, c] = web.edges[pickEdge()];
      const t = rand();
      bez(web.nodes[a], c, web.nodes[b], t, tmp);
      const end = 1 - 4 * t * (1 - t); // 1 at the ends, 0 mid-way
      const s = 0.9 + 1.3 * end;
      tmp.x += gauss(rand) * s;
      tmp.y += gauss(rand) * s;
      tmp.z += gauss(rand) * s;
      dens = 0.45 + 0.4 * end;
    } else {
      // Void: a thin scatter.
      tmp.set((rand() * 2 - 1) * HALF, (rand() * 2 - 1) * HALF, (rand() * 2 - 1) * HALF);
      dens = 0;
    }
    pos.set([tmp.x, tmp.y, tmp.z], i * 3);
    // Before gravity, the gas was spread almost evenly: it falls in from about 10 units around.
    start.set(
      [tmp.x + gauss(rand) * 10, tmp.y + gauss(rand) * 10, tmp.z + gauss(rand) * 10],
      i * 3,
    );
    // Stars light first where matter is densest.
    const ign = 0.47 + 0.15 * (1 - dens) * rand() + 0.05 * rand();
    // kind: stars 1; gas 0..0.4, carrying how dense its place is (warmer in the knots).
    seed.set(
      [rand(), star ? 1 : dens * 0.4, ign, star ? 0.5 + rand() * 0.9 : 0.6 + rand() * 1.2],
      i * 4,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), HALF * 3);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uC: { value: 0 }, uPx: { value: 500 }, uExpand: { value: 1 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uC, uPx, uExpand;
      attribute vec3 aStart;
      attribute vec4 aSeed;
      varying vec3 vCol;
      void main() {
        bool star = aSeed.y > 0.5;
        // Gravity draws the gas into the web; stars are born in it, so they sit there already.
        float pull = star ? 1.0 : smoothstep(0.5, 0.86, uC);
        vec3 p = mix(aStart, position, pull) * uExpand;
        // The web has no edge: it thins out towards a sphere's rim instead of stopping at a cube's faces.
        float rim = 1.0 - smoothstep(${(HALF * 0.55).toFixed(1)}, ${(HALF * 1.0).toFixed(1)}, length(position));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(0.01, -mv.z);
        float b;
        if (star) {
          float t = uC - aSeed.z;
          // A blue-white flash at ignition, settling to a steady glow.
          b = t < 0.0 ? 0.0 : smoothstep(0.0, 0.004, t) * (1.2 + 7.0 * exp(-t * 55.0));
          vec3 hot = vec3(0.62, 0.74, 1.0), warm = vec3(1.0, 0.86, 0.66);
          vCol = mix(hot, warm, aSeed.x * aSeed.x) * b;
        } else {
          b = smoothstep(0.52, 0.76, uC) * (0.018 + 0.04 * pull * pull);
          float dens = aSeed.y / 0.4;
          vec3 cool = mix(vec3(0.38, 0.5, 1.0), vec3(0.72, 0.46, 0.95), aSeed.x);
          vCol = mix(cool, vec3(1.0, 0.74, 0.5), smoothstep(0.75, 1.0, dens) * 0.75) * b * (0.8 + 0.6 * dens);
        }
        float size = aSeed.w * (star ? 0.32 : 0.95) * uPx / dist;
        // Tiny points: keep the light, not the size (no shimmering sub-pixel dots).
        float keep = clamp(size, 0.0, 1.0);
        vCol *= keep * keep * rim * (star ? smoothstep(6.0, 22.0, dist) : smoothstep(2.0, 10.0, dist));
        gl_PointSize = clamp(size, 1.0, 42.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying vec3 vCol;
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float a = exp(-dot(d, d) * 16.0);
        gl_FragColor = vec4(vCol * a * uFade, 1.0);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, mat };
}

/** Galaxies: spirals and ellipticals drawn in the shader, each on its own tilted card. */
function makeGalaxies(web: Web, rand: () => number, tier: BangTier) {
  const count = tier === "high" ? 650 : 260;
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uC: { value: 0 }, uExpand: { value: 1 }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uC, uExpand;
      attribute vec4 aG; // seed, type, ignition, unused
      varying vec2 vUv;
      varying vec4 vG;
      varying float vOn;
      void main() {
        vUv = uv;
        vG = aG;
        vOn = smoothstep(aG.z, aG.z + 0.06, uC)
            * (1.0 - smoothstep(${(HALF * 0.55).toFixed(1)}, ${(HALF * 1.0).toFixed(1)}, length(instanceMatrix[3].xyz)));
        // A galaxy gathers itself as it lights: it grows from a smaller, dimmer knot.
        vec3 local = position * (0.45 + 0.55 * vOn);
        vec4 wp = instanceMatrix * vec4(local, 1.0);
        wp.xyz += (uExpand - 1.0) * instanceMatrix[3].xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying vec2 vUv;
      varying vec4 vG;
      varying float vOn;
      ${NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0 || vOn <= 0.0) discard;
        float seed = vG.x;
        vec3 col;
        if (vG.y < 0.3) {
          // Elliptical: a smooth old-star glow, warm.
          float e = exp(-r * 5.5) + 0.25 * exp(-r * 2.4);
          col = vec3(1.0, 0.82, 0.62) * e * 4.0;
        } else {
          // Spiral: a warm bulge, a bluish disc with logarithmic arms, pink star-forming knots.
          float th = atan(p.y, p.x);
          float arms = 2.0 + floor(seed * 2.99);
          float pitch = 0.22 + 0.2 * fract(seed * 7.13);
          float spiral = cos(arms * (th - log(r + 0.02) / pitch) + seed * 6.283);
          float clumps = vnoise(vec3(p * 9.0, seed * 31.0));
          float arm = smoothstep(0.1, 0.95, spiral) * (0.55 + 0.9 * clumps);
          float disc = exp(-r * 4.2);
          float bulge = exp(-r * r * 60.0);
          float knots = smoothstep(0.78, 0.95, clumps) * arm * smoothstep(0.15, 0.4, r);
          col = vec3(1.0, 0.84, 0.6) * bulge * 7.0
              + vec3(0.62, 0.72, 1.0) * disc * (0.4 + 2.4 * arm)
              + vec3(1.0, 0.45, 0.62) * knots * disc * 4.0;
        }
        col *= smoothstep(1.0, 0.75, r) * vOn * uFade;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const g = new Float32Array(count * 4);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let dens: number;
    if (rand() < 0.55) {
      const k = web.nodes[Math.floor(rand() * web.nodes.length)];
      p.set(k.x + gauss(rand) * 2.4, k.y + gauss(rand) * 2.4, k.z + gauss(rand) * 2.4);
      dens = 1;
    } else {
      const [a, b, c] = web.edges[Math.floor(rand() * web.edges.length)];
      bez(web.nodes[a], c, web.nodes[b], rand(), p);
      p.x += gauss(rand) * 1.2;
      p.y += gauss(rand) * 1.2;
      p.z += gauss(rand) * 1.2;
      dens = 0.5;
    }
    e.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
    q.setFromEuler(e);
    const size = 1.0 + Math.pow(rand(), 3) * 3.6;
    s.set(size, size, size);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    // Ellipticals sit mostly in the dense knots; spirals along the filaments.
    const elliptical = rand() < (dens > 0.9 ? 0.4 : 0.12);
    g.set(
      [rand(), elliptical ? 0.1 : 0.9, 0.64 + 0.2 * (1 - dens) * rand() + 0.06 * rand(), 0],
      i * 4,
    );
  }
  geo.setAttribute("aG", new THREE.InstancedBufferAttribute(g, 4));
  mesh.frustumCulled = false;
  return { mesh, mat };
}

export function buildBang(scene: THREE.Scene, camera: THREE.PerspectiveCamera, tier: BangTier) {
  const rand = rng(1907);
  const plasma = makePlasma(tier);
  const web = makeWeb(rand);
  const matter = makeMatter(web, rand, tier);
  const galaxies = makeGalaxies(web, rand, tier);
  scene.add(plasma.mesh, matter.points, galaxies.mesh);

  return {
    update(c: number, time: number, viewport: { w: number; h: number }) {
      plasma.mat.uniforms.uC.value = c;
      plasma.mat.uniforms.uTime.value = time;
      plasma.mat.uniforms.uAspect.value = viewport.w / viewport.h;

      // The camera starts inside the web and pulls straight back along one line to show its scale.
      camera.position.set(0, 0, 4 + 116 * smooth(0.5, 1, c));
      camera.lookAt(0, 0, -1e3);
      camera.updateMatrixWorld();

      const expand = 1 + 0.25 * smooth(0.5, 1, c);
      const px = viewport.h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      matter.mat.uniforms.uC.value = c;
      matter.mat.uniforms.uPx.value = px;
      matter.mat.uniforms.uExpand.value = expand;
      galaxies.mat.uniforms.uC.value = c;
      galaxies.mat.uniforms.uExpand.value = expand;
      matter.points.visible = galaxies.mesh.visible = c > 0.44;
    },
    /** Dims the cosmic web (1 = full) once we are inside our own galaxy (galaxy.ts). */
    fade(v: number) {
      matter.mat.uniforms.uFade.value = v;
      galaxies.mat.uniforms.uFade.value = v;
      matter.points.visible = galaxies.mesh.visible = matter.points.visible && v > 0.001;
    },
    dispose() {
      for (const o of [plasma.mesh, matter.points, galaxies.mesh]) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
        scene.remove(o);
      }
    },
  };
}
