/**
 * The solar system (V32, V44): after the flight into our galaxy, the bright star dead ahead is the
 * Sun. Scrolling flies straight at it until its boiling, flaring surface fills much of the view;
 * then the camera pulls straight back along the same line and the planets' orbits open out around
 * it; then, as in NASA's Eyes on the Solar System (V45), one smooth turn centres Earth and one
 * straight flight carries us to it: a blue dot that swells into a lit globe, with the Moon
 * coming out from behind it.
 *
 * Distances are true (NASA Planetary Fact Sheet: semi-major axes in AU, radii in km, the Moon at
 * 384,400 km). The planets are drawn larger than life while they are far away, so they can be seen
 * at all, and shrink to their true size as the camera nears them (V44): Earth is true size when we
 * arrive; the Moon, at its true distance, stays drawn larger so it can be seen. All orbits are
 * drawn as circles in one plane; the planets' places on them are chosen for the picture, not a
 * date.
 *
 * Its own scene and camera, in astronomical units, rendered over the galaxy's stars; the galaxy's
 * camera follows this one (galaxy.ts, SOLAR_K), so the stars behind keep moving.
 * Maps: Solar System Scope (CC BY 4.0), from NASA data.
 */
import * as THREE from "three";
import type { BangTier } from "./bang";
import { buildBelts } from "./belts";
import { FLIGHT_END_SLOPE } from "./galaxy";
import { GALAXY_VH, SOLAR_VH } from "./timeline";
import { WORLDS, type World } from "./worlds";

const KM = 1 / 149_597_871; // one km in AU
/** NASA Planetary Fact Sheet. */
const SUN_R = 695_700 * KM;
const PLANETS = [
  { name: "mercury", a: 0.387, r: 2_440 },
  { name: "venus", a: 0.723, r: 6_052 },
  { name: "earth", a: 1.0, r: 6_371 },
  { name: "mars", a: 1.524, r: 3_390 },
  { name: "jupiter", a: 5.203, r: 69_911 },
  { name: "saturn", a: 9.537, r: 58_232 },
  { name: "uranus", a: 19.19, r: 25_362 },
  { name: "neptune", a: 30.07, r: 24_622 },
] as const;
const MOON_R = 1_737.4 * KM;
const MOON_DIST = 384_400 * KM;

/** Where each planet sits on its orbit (degrees), chosen so none hides another from our path. */
const ANGLE: Record<(typeof PLANETS)[number]["name"], number> = {
  mercury: 40,
  venus: 250,
  earth: 150,
  mars: 300,
  jupiter: 205,
  saturn: 25,
  uranus: 110,
  neptune: 330,
};

/** The planets' plane, seen 72° from face-on: its far side rises on screen. */
const TILT = THREE.MathUtils.degToRad(18);
const U = new THREE.Vector3(1, 0, 0);
const V = new THREE.Vector3(0, Math.sin(TILT), -Math.cos(TILT));
const NORMAL = new THREE.Vector3().crossVectors(U, V).normalize();
const onPlane = (a: number, deg: number) => {
  const t = THREE.MathUtils.degToRad(deg);
  return U.clone()
    .multiplyScalar(a * Math.cos(t))
    .addScaledVector(V, a * Math.sin(t));
};

/** Camera path: in at the Sun, back out, then a turn and a straight flight to Earth. */
const START = 4000; // AU: the Sun is still a point
const CLOSE = 0.03; // AU: its disc fills about a third of the view's height
const WIDE = 64; // AU: all eight orbits in view, and the icy ring beyond them (V92)
/** Scroll stages (this part's progress s). */
const IN_END = 0.31;
const OUT = [0.33, 0.62] as const;
const TRIP = [0.62, 0.98] as const;
const TURN = [0.62, 0.72] as const;
/** The part of that flight spent in the asteroid belt (of the trip, 0..1). */
const BELT = [0.32, 0.55] as const;
/** The flight in begins at the pace the galaxy flight ended with (log distance per unit of s). */
const IN_SLOPE = (FLIGHT_END_SLOPE * SOLAR_VH) / GALAXY_VH;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const logLerp = (a: number, b: number, t: number) =>
  Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Cubic Hermite between v0 and v1 over [0, 1] with end slopes m0, m1 (per unit of t). */
const hermite = (v0: number, v1: number, m0: number, m1: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * m1
  );
};

const NOISE = /* glsl */ `
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n3(p); p *= 2.03; a *= 0.5; } return v; }
  vec3 h33(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453);
  }
  // Cells: distance to the nearest and second-nearest seed (their gap is the dark lane between granules).
  vec2 worley(vec3 p, float t) {
    vec3 i = floor(p), f = fract(p);
    float d1 = 9.0, d2 = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 o = h33(i + g);
      o = 0.5 + 0.45 * sin(t + 6.2831 * o);
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return vec2(d1, d2);
  }
`;

function makeSun() {
  // The surface: boiling granules, darker towards the rim (limb darkening), a few sunspots.
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGain: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vObj;
      varying vec3 vV;
      void main() {
        vObj = normal;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vV = normalize(cameraPosition - wp.xyz);
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uGain;
      varying vec3 vN;
      varying vec3 vObj;
      varying vec3 vV;
      ${NOISE}
      void main() {
        float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        vec3 n = normalize(vObj);
        // Granules: far too small to see one by one at this distance, so a fine grain of cells...
        vec3 q = n * 120.0 + 2.0 * vec3(fbm(n * 3.0 + uTime * 0.02), fbm(n * 3.0 + 7.0), fbm(n * 3.0 - 5.0));
        vec2 w = worley(q, uTime * 0.5);
        float grain = smoothstep(0.0, 0.25, w.y - w.x);
        // ...under larger boiling, mottled patches (supergranulation) and bright active regions.
        float boil = fbm(n * 7.0 + vec3(0.0, 0.0, uTime * 0.04) + fbm(n * 3.0 - uTime * 0.02));
        float actv = smoothstep(0.62, 0.8, fbm(n * 3.2 + 3.0));
        float gran = 0.25 + 0.2 * grain + 0.75 * smoothstep(0.3, 0.75, boil) + 0.35 * actv;
        float spots = smoothstep(0.74, 0.79, fbm(n * 2.2 + 11.0)) * smoothstep(0.55, 0.0, abs(n.y) - 0.2);
        // Limb darkening: deeper, redder light towards the rim.
        float limb = pow(mu, 0.5);
        vec3 deep = vec3(0.8, 0.18, 0.02), mid = vec3(1.0, 0.45, 0.08), hot = vec3(1.0, 0.7, 0.32);
        float heat = gran * (0.45 + 0.55 * limb);
        vec3 col = mix(deep, mix(mid, hot, smoothstep(0.55, 1.0, heat)), smoothstep(0.1, 0.6, heat));
        col *= 0.35 + 0.65 * limb;
        col *= 1.0 - 0.8 * spots;
        gl_FragColor = vec4(col * 0.95 * uGain, 1.0);
      }
    `,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 96, 64), mat);

  // The corona and flares: a billboard of flame around the rim; when far, a point of starlight.
  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 4 },
      uPoint: { value: 0 },
      uGain: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uScale, uPoint, uGain;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        float r = length(vUv) * uScale; // in Sun radii
        float ang = atan(vUv.y, vUv.x);
        vec2 dir = vec2(cos(ang), sin(ang));
        // Flames: radial noise streaming outwards, strongest just past the rim.
        float f = fbm(vec3(dir * 3.0, r * 2.2 - uTime * 0.25));
        float g = fbm(vec3(dir * 7.0 + 4.0, r * 5.0 - uTime * 0.4));
        float out1 = max(r - 1.0, 0.0);
        float corona = exp(-out1 * 3.2) * (0.35 + 0.9 * f) + exp(-out1 * 9.0) * 0.8;
        // Prominences: bright loops that lift off the rim here and there.
        float loops = smoothstep(0.58, 0.78, g) * smoothstep(1.4, 1.0, r) * smoothstep(0.5, 0.62, f);
        float tongues = pow(f, 3.0) * exp(-out1 * 5.0) * 2.2;
        vec3 col = vec3(1.0, 0.4, 0.08) * (corona * 0.5 + tongues) + vec3(1.0, 0.28, 0.06) * loops * 2.0;
        col *= smoothstep(0.98, 1.02, r); // the sphere draws the disc itself
        // From far away: a soft point of light.
        float pt = exp(-dot(vUv, vUv) * 18.0) * 7.0 + exp(-dot(vUv, vUv) * 4.0) * 0.6;
        col = mix(col, vec3(1.0, 0.9, 0.75) * pt, uPoint);
        gl_FragColor = vec4(col * uGain, 1.0);
      }
    `,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glowMat);
  glow.renderOrder = 2;
  glow.frustumCulled = false;
  return { sphere, mat, glow, glowMat };
}

function planetMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null as THREE.Texture | null },
      uHas: { value: 0 },
      uTint: { value: new THREE.Color(0.6, 0.6, 0.6) },
      uSun: { value: new THREE.Vector3() },
      uShow: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHas, uShow;
      uniform vec3 uTint, uSun;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec3 L = normalize(uSun - vW);
        float d = max(dot(normalize(vN), L), 0.0);
        vec3 c = mix(uTint, texture2D(uMap, vUv).rgb, uHas);
        gl_FragColor = vec4(c * (0.015 + 1.5 * d) * uShow, 1.0);
      }
    `,
  });
}

function earthMaterial(day: THREE.Texture, night: THREE.Texture, clouds: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: day },
      uNight: { value: night },
      uClouds: { value: clouds },
      uSun: { value: new THREE.Vector3() },
      uShow: { value: 1 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDay, uNight, uClouds;
      uniform vec3 uSun;
      uniform float uShow, uTime;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec3 N = normalize(vN);
        vec3 L = normalize(uSun - vW);
        vec3 V = normalize(cameraPosition - vW);
        float d = dot(N, L);
        float lit = smoothstep(-0.08, 0.25, d);
        vec3 day = texture2D(uDay, vUv).rgb * (0.02 + 1.25 * max(d, 0.0));
        float cl = texture2D(uClouds, vUv + vec2(uTime * 0.002, 0.0)).r;
        day = mix(day, vec3(1.0) * (0.02 + 1.3 * max(d, 0.0)), cl * 0.85);
        vec3 night = texture2D(uNight, vUv).rgb * vec3(1.0, 0.78, 0.5) * 1.4 * (1.0 - cl * 0.7);
        vec3 col = mix(night, day, lit);
        // The thin blue air at the rim, on the sunlit side.
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col += vec3(0.3, 0.55, 1.0) * rim * smoothstep(-0.25, 0.35, d) * 1.2;
        gl_FragColor = vec4(col * uShow, 1.0);
      }
    `,
  });
}

/** Rough colours shown until each map has loaded (from the same maps, averaged by eye). */
const TINT: Record<string, [number, number, number]> = {
  mercury: [0.55, 0.52, 0.5],
  venus: [0.85, 0.72, 0.5],
  earth: [0.3, 0.45, 0.7],
  mars: [0.75, 0.4, 0.25],
  jupiter: [0.8, 0.68, 0.55],
  saturn: [0.85, 0.75, 0.55],
  uranus: [0.6, 0.8, 0.85],
  neptune: [0.35, 0.5, 0.9],
  moon: [0.55, 0.55, 0.55],
};

export function buildSolar(tier: BangTier) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 1e-6, 400);
  const sun = makeSun();
  scene.add(sun.sphere, sun.glow);

  // Orbits: thin circles, Earth's a little brighter. Each shows only while the camera is well
  // outside it, so none is ever seen from inside as stray lines across the view.
  const orbits = PLANETS.map((p) => {
    const mat = new THREE.LineBasicMaterial({
      color: p.name === "earth" ? 0xb8d2ff : 0x8fa6d8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 360; i++) pts.push(onPlane(p.a, i));
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat);
    line.renderOrder = -1;
    line.frustumCulled = false;
    scene.add(line);
    return { line, mat, a: p.a, full: p.name === "earth" ? 0.55 : 0.28 };
  });

  // Planets: a plain colour until their maps load (only when the visitor gets near this part).
  const sphereGeo = new THREE.SphereGeometry(1, 64, 48);
  const tinted = (name: string) => {
    const m = planetMaterial();
    m.uniforms.uTint.value.setRGB(...TINT[name]);
    return m;
  };
  const bodies = PLANETS.map((p) => {
    const mesh = new THREE.Mesh(sphereGeo, tinted(p.name));
    mesh.position.copy(onPlane(p.a, ANGLE[p.name]));
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { ...p, R: p.r * KM, mesh };
  });
  const earth = bodies.find((b) => b.name === "earth")!;
  const saturn = bodies.find((b) => b.name === "saturn")!;
  let ring: THREE.Mesh | null = null;
  // The last move: from the wide view, one straight line to a point beside Earth, with the camera
  // aimed at Earth all the way (it never passes Earth, so the aim never swings). Earth stays
  // centred; the line ends SWING round from the way we came, away from the Sun, so in the last
  // moments the stars sweep past as the globe settles. The Sun lights Earth from the right and a
  // little behind it: about three-quarters lit, with the night lights along its left edge.
  const P0 = new THREE.Vector3(0, 0, WIDE);
  const E = earth.mesh.position.clone();
  const back = P0.clone().sub(E).normalize(); // from Earth towards where we come from
  const toSun = E.clone().negate().normalize();
  const sunSide = toSun.clone().addScaledVector(back, -toSun.dot(back)).normalize();
  const SWING = THREE.MathUtils.degToRad(15);
  const endDir = back
    .clone()
    .multiplyScalar(Math.cos(SWING))
    .addScaledVector(sunSide, -Math.sin(SWING));
  // The small bodies (V92): belts, a comet, meteors. The stones lie beside both ways through the belt.
  const belts = buildBelts(scene, {
    tier,
    frame: { U, V, N: NORMAL },
    ways: [
      [new THREE.Vector3(0, 0, CLOSE), P0],
      [P0, E.clone().addScaledVector(endDir, earth.R * 5)],
    ],
    jupiter: { mesh: bodies.find((b) => b.name === "jupiter")!.mesh, deg: ANGLE.jupiter },
    earth,
  });
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  // Heading (yaw, pitch; order YXZ, no roll) that looks along d.
  const yawOf = (d: THREE.Vector3) => Math.atan2(-d.x, -d.z);
  const pitchOf = (d: THREE.Vector3) => Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
  // Screen axes at the end, for placing the Moon.
  const endLook = endDir.clone().negate();
  const endQ = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(pitchOf(endLook), yawOf(endLook), 0, "YXZ"),
  );
  const endUp = new THREE.Vector3(0, 1, 0).applyQuaternion(endQ);
  const endRight = new THREE.Vector3(1, 0, 0).applyQuaternion(endQ);
  const endPos = new THREE.Vector3();
  const look = new THREE.Vector3();

  const moon = new THREE.Mesh(sphereGeo, tinted("moon"));
  // At its true distance, well behind Earth and up to the right of it as we arrive, so it shows
  // beside the globe on a laptop and above it on a phone.
  moon.position
    .copy(E)
    .addScaledVector(
      endLook
        .clone()
        .multiplyScalar(0.92)
        .addScaledVector(endUp, 0.36)
        .addScaledVector(endRight, 0.18)
        .normalize(),
      MOON_DIST,
    );
  moon.visible = false;
  moon.frustumCulled = false;
  scene.add(moon);

  let loaded = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    const L = new THREE.TextureLoader();
    const sfx = tier === "high" ? "" : "-lite";
    const tex = (n: string) => {
      const t = L.load(`/3d/solar/${n}${sfx}.webp`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const mapped = (m: THREE.Material, t: THREE.Texture) => {
      const u = (m as THREE.ShaderMaterial).uniforms;
      u.uMap.value = t;
      // Fade from the plain colour to the map once it has arrived, so nothing pops.
      const t0 = performance.now();
      const step = () => {
        if (!t.image) return requestAnimationFrame(step);
        u.uHas.value = Math.min(1, (performance.now() - t0) / 600);
        if (u.uHas.value < 1) requestAnimationFrame(step);
      };
      step();
    };
    for (const b of bodies) {
      if (b.name === "earth") continue;
      mapped(b.mesh.material as THREE.Material, tex(b.name));
    }
    mapped(moon.material as THREE.Material, tex("moon"));
    // Earth swaps to its own material (day, night lights, clouds) once all three maps are in.
    let earthMaps = 0;
    const done = () => {
      if (++earthMaps < 3) return;
      earth.mesh.material = earthMaterial(day, night, clouds);
    };
    const day = L.load(`/3d/solar/earth-day${sfx}.webp`, done);
    const night = L.load(`/3d/solar/earth-night${sfx}.webp`, done);
    const clouds = L.load(`/3d/solar/earth-clouds${sfx}.webp`, done);
    day.colorSpace = night.colorSpace = THREE.SRGBColorSpace;
    day.anisotropy = night.anisotropy = clouds.anisotropy = 4;
    clouds.wrapS = THREE.RepeatWrapping; // the clouds drift east, so the map must wrap round

    const rt = L.load("/3d/solar/saturn-ring.webp");
    rt.colorSpace = THREE.SRGBColorSpace;
    ring = new THREE.Mesh(
      new THREE.RingGeometry(1.24, 2.27, 128, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: {
          uMap: { value: rt },
          uShow: { value: 0 },
          uSun: { value: new THREE.Vector3() },
        },
        vertexShader: /* glsl */ `
          varying float vR;
          void main() { vR = (length(position.xy) - 1.24) / 1.03; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap; uniform float uShow; varying float vR;
          void main() { vec4 t = texture2D(uMap, vec2(vR, 0.5)); gl_FragColor = vec4(t.rgb * 1.2 * uShow, t.a * uShow); }
        `,
      }),
    );
    // Saturn's rings lie in its equator, tilted 26.7° to its orbit (NASA).
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), NORMAL);
    ring.rotateX(THREE.MathUtils.degToRad(26.7));
    saturn.mesh.add(ring);
  };

  // Planets far away are drawn larger so they can be seen (V44): never smaller than a few pixels,
  // the big ones a little bigger; up close each is its true size.
  const minPx = (R: number) => 2.4 * Math.sqrt(R / earth.R) + 1.0;
  const fit = (mesh: THREE.Object3D, R: number, px: number) => {
    const dist = camera.position.distanceTo(mesh.position);
    const shown = Math.max(R, (minPx(R) * dist) / px);
    mesh.scale.setScalar(shown);
    return shown / R;
  };

  // The Earth chooser (V33, V47). Earth spins about its own tilted axis (order ZYX: tilt applied
  // after the spin), slowly; hovering a world turns the globe until that place faces us on the
  // sunlit side; choosing the Amazon turns it to face us square on, then the camera dives straight
  // down to it.
  const TILT_E = THREE.MathUtils.degToRad(23.4); // Earth's axial tilt (NASA)
  const Z = new THREE.Vector3(0, 0, 1);
  earth.mesh.rotation.order = "ZYX";
  const placeLocal = new Map(
    WORLDS.map((w) => {
      // The maps are equirectangular with longitude -180° at u = 0 (three.js sphere layout).
      const lat = THREE.MathUtils.degToRad(w.lat);
      const phi = THREE.MathUtils.degToRad(w.lon + 180);
      return [
        w.id,
        new THREE.Vector3(
          -Math.cos(phi) * Math.cos(lat),
          Math.sin(lat),
          Math.sin(phi) * Math.cos(lat),
        ),
      ] as const;
    }),
  );
  /** The spin that turns local point p (on the unit sphere) as close as it can get to direction f. */
  const spinFor = (p: THREE.Vector3, f: THREE.Vector3) => {
    const g = f.clone().applyAxisAngle(Z, -TILT_E);
    return Math.atan2(g.x, g.z) - Math.atan2(p.x, p.z);
  };
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  let spin = 0;
  let lastTime = -1;
  let focus: World["id"] | null = null;
  let dive: {
    id: World["id"];
    t0: number;
    from: THREE.Vector3 | null;
    q0: THREE.Quaternion | null;
    done: (() => void) | null;
  } | null = null;
  const DIVE_TURN = 0.9; // seconds: the globe turns the place to face us
  const DIVE_FALL = 2.6; // seconds: the straight fall towards it
  const tmp = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const toSunE = new THREE.Vector3();
  const qAim = new THREE.Quaternion();
  const lookM = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);

  /** Distance from the camera to the nearest surface (for the near plane). */
  const nearest = () => {
    let d = camera.position.length() - SUN_R;
    for (const b of bodies)
      d = Math.min(d, camera.position.distanceTo(b.mesh.position) - b.mesh.scale.x);
    if (moon.visible) d = Math.min(d, camera.position.distanceTo(moon.position) - moon.scale.x);
    return Math.max(d, 1e-7);
  };

  const state = {
    scene,
    camera,
    /** Starts fetching the planet maps (called as the galaxy part nears its end). */
    preload: load,
    /** How bright the stars behind may be (the Sun's glare dims them). */
    skyDim: 1,
    /** How close the Sun's disc is, 0..1 (for the sound). */
    sunNear: 0,
    /**
     * The chooser, for the page: how far it is shown (0..1), the dive's fall (0..1, for the sound)
     * and its fade to black, and each world's marker in normalised device coordinates with how
     * squarely it faces us (0 behind the globe, 1 in front).
     */
    worlds: {
      show: 0,
      fall: 0,
      fade: 0,
      pts: WORLDS.map((w) => ({ id: w.id, x: 0, y: 0, front: 0 })),
    },
    /** Hovering or focusing a world turns the globe to it; null lets it spin again. */
    focus(id: World["id"] | null) {
      if (!dive) focus = id;
    },
    /** Choose a world: the globe turns it to face us, then the camera falls straight to it. */
    dive(id: World["id"], done: () => void) {
      if (dive) return;
      dive = { id, t0: -1, from: null, q0: null, done };
      focus = id;
    },
    /**
     * s: this part's progress (0..1); arrive: 0..1 over the last moments of the galaxy part, when
     * the Sun shows as the bright star ahead.
     */
    update(s: number, arrive: number, time: number, viewport: { w: number; h: number }) {
      const px = viewport.h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      // Where the flight ends: Earth about 43% of the view's height across; on a narrow screen,
      // further back so it still fits the width.
      const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
      const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
      const endAngle = Math.min(THREE.MathUtils.degToRad(12.6), 0.65 * halfH);
      const endD = earth.R / Math.sin(endAngle); // from Earth's centre
      const endPx = (earth.R / endD) * px; // Earth's radius on screen at the end

      // The camera: one line in at the Sun, the same line back out, then the turn and the flight.
      // Roll is always zero.
      let yaw = 0;
      let pitch = 0;
      if (s < OUT[0]) {
        // In: starts at the galaxy flight's pace (so the stars never stop), ends at rest.
        const lnd = hermite(
          Math.log(START),
          Math.log(CLOSE),
          IN_SLOPE * IN_END,
          0,
          Math.min(1, s / IN_END),
        );
        camera.position.set(0, 0, Math.exp(lnd));
      } else if (s < TRIP[0]) {
        // Out: a plain ease, so the turn-round at the wide view is only a moment.
        camera.position.set(0, 0, logLerp(CLOSE, WIDE, smooth(OUT[0], OUT[1], s)));
      } else {
        // Most of the scroll crosses the 50 AU to Earth's neighbourhood (the stars stream past);
        // it slows through the asteroid belt (V92), and the rest closes in on the globe. Distance left
        // along the line, in log, at rest at both ends.
        endPos.copy(E).addScaledVector(endDir, endD);
        const len = endPos.distanceTo(P0);
        const u = THREE.MathUtils.clamp((s - TRIP[0]) / (TRIP[1] - TRIP[0]), 0, 1);
        const [IN, BY] = BELT;
        const a0 = Math.log(len + endD);
        const a1 = Math.log(4.1);
        const a2 = Math.log(2.3);
        const a3 = Math.log(endD);
        const m = (a2 - a1) / (BY - IN); // the pace among the stones, per unit of u
        const q =
          u < IN
            ? hermite(a0, a1, 0, m * IN, u / IN)
            : u < BY
              ? a1 + m * (u - IN)
              : hermite(a2, a3, m * (1 - BY), 0, (u - BY) / (1 - BY));
        const left = Math.max(0, Math.exp(q) - endD);
        camera.position.copy(endPos).addScaledVector(P0.clone().sub(endPos).normalize(), left);
        // Aimed at Earth; the turn from the Sun to Earth is one eased segment at the start.
        look.copy(E).sub(camera.position).normalize();
        const w = smoother(smooth(TURN[0], TURN[1], s));
        yaw = yawOf(look) * w;
        pitch = pitchOf(look) * w;
      }
      euler.set(pitch, yaw, 0);
      camera.quaternion.setFromEuler(euler);
      camera.updateMatrixWorld();

      // Planets: shown from the pull-back on, larger than life while far.
      const planets = smooth(0.4, 0.55, s);
      for (const b of bodies) {
        b.mesh.visible = planets > 0.001;
        if (b !== earth) fit(b.mesh, b.R, px);
        const m = b.mesh.material as THREE.ShaderMaterial;
        m.uniforms.uShow.value = planets;
        if (m.uniforms.uTime) m.uniforms.uTime.value = time;
      }
      // Earth: a dot of a few pixels until we are within 1 AU of it, then it swells steadily
      // (evenly in log distance) to its true size at the end.
      const dE = camera.position.distanceTo(E);
      const gamma = Math.log(endPx / minPx(earth.R)) / Math.log(1 / endD);
      const earthPx = minPx(earth.R) * Math.pow(Math.max(1, 1 / dE), Math.max(0, gamma));
      const earthShown = Math.max(earth.R, (earthPx * dE) / px);
      earth.mesh.scale.setScalar(earthShown);
      // Spin: slow on its own; towards a place when one is chosen or hovered.
      const dt = lastTime < 0 ? 0 : THREE.MathUtils.clamp(time - lastTime, 0, 0.1);
      lastTime = time;
      const chooser = smooth(0.975, 0.995, s);
      toCam.copy(camera.position).sub(E).normalize();
      toSunE.copy(E).negate().normalize();
      if (dive && dive.t0 < 0) dive.t0 = time;
      const dTime = dive ? time - dive.t0 : 0;
      // With nothing hovered, the globe shows the world that is open (the Amazon).
      const shown = focus ?? WORLDS.find((w) => w.href)?.id ?? null;
      if (shown && (chooser > 0 || dive)) {
        // Hovered: the place comes round facing us, a little towards the Sun; chosen: square on.
        const f = dive ? toCam.clone() : tmp.copy(toCam).addScaledVector(toSunE, 0.3).normalize();
        const target = spinFor(placeLocal.get(shown)!, f);
        if (!dive || dTime < DIVE_TURN)
          spin += wrap(target - spin) * (1 - Math.exp(-dt * (dive ? 5 : 2.2)));
      } else spin += 0.02 * dt;
      earth.mesh.rotation.set(0, spin, TILT_E);
      earth.mesh.updateMatrixWorld();
      belts.update(camera, px, time, planets, chooser, viewport);
      if (ring) (ring.material as THREE.ShaderMaterial).uniforms.uShow.value = planets;
      // The Moon: hidden inside Earth's drawn dot until the dot shrinks back (in true terms) well
      // inside the Moon's orbit; then it comes out from behind Earth. Drawn larger, so it shows.
      const moonPx = 8;
      const dM = camera.position.distanceTo(moon.position);
      moon.scale.setScalar(Math.max(MOON_R, (moonPx * dM) / px));
      const moonOut = 1 - smooth(0.25, 0.4, earthShown / MOON_DIST);
      (moon.material as THREE.ShaderMaterial).uniforms.uShow.value = moonOut;
      moon.visible = moonOut > 0.001 && s > TRIP[0];

      // The dive: once the globe has turned, one straight fall at the place, aimed at it (the
      // camera never reaches it, so the aim never swings); the view fades to black at the end.
      let fall = 0;
      if (dive && dTime >= DIVE_TURN) {
        const S = earth.mesh.localToWorld(placeLocal.get(dive.id)!.clone());
        if (!dive.from) {
          dive.from = camera.position.clone();
          dive.q0 = camera.quaternion.clone();
        }
        fall = Math.min(1, (dTime - DIVE_TURN) / DIVE_FALL);
        const e = smoother(fall);
        const d0 = dive.from.distanceTo(S);
        const d = logLerp(d0, earth.R * 0.05, e);
        camera.position.copy(S).addScaledVector(dive.from.clone().sub(S).normalize(), d);
        lookM.lookAt(camera.position, S, UP);
        qAim.setFromRotationMatrix(lookM);
        camera.quaternion.copy(dive.q0!).slerp(qAim, smoother(Math.min(1, fall / 0.4)));
        camera.updateMatrixWorld();
        if (fall >= 1 && dive.done) {
          const cb = dive.done;
          dive.done = null;
          cb();
        }
      }

      // The markers: where each place is on screen and whether it faces us.
      for (const pt of state.worlds.pts) {
        const pw = earth.mesh.localToWorld(tmp.copy(placeLocal.get(pt.id)!));
        const n = pw.clone().sub(E).normalize();
        const facing = n.dot(camera.position.clone().sub(pw).normalize());
        pw.project(camera);
        pt.x = pw.x;
        pt.y = pw.y;
        pt.front = smooth(0.02, 0.3, facing);
      }
      state.worlds.show = chooser * (1 - smooth(0, 0.25, fall));
      state.worlds.fall = fall;
      state.worlds.fade = smooth(0.62, 1, fall);

      const near = Math.max(1e-8, Math.min(0.015, nearest() * 0.3));
      if (Math.abs(camera.near - near) > near * 0.05) {
        camera.near = near;
        camera.far = Math.max(near * 2e6, 1);
        camera.updateProjectionMatrix();
      }

      // The Sun: a point of light far away, a burning disc with flames up close.
      const dSun = camera.position.length();
      const sunPx = (SUN_R / dSun) * px;
      const point = 1 - smooth(1.5, 6, sunPx);
      const glowR = Math.max(SUN_R * 4, (12 * dSun) / px);
      sun.glow.scale.setScalar(glowR);
      sun.glow.quaternion.copy(camera.quaternion);
      sun.glowMat.uniforms.uScale.value = glowR / SUN_R;
      sun.glowMat.uniforms.uPoint.value = point;
      sun.glowMat.uniforms.uTime.value = time;
      sun.mat.uniforms.uTime.value = time;
      const show = s > 0 ? 1 : arrive;
      sun.glowMat.uniforms.uGain.value = show;
      sun.mat.uniforms.uGain.value = show;
      sun.sphere.visible = sunPx > 0.5;
      sun.glow.visible = show > 0.001;
      state.sunNear = smooth(6, 160, sunPx);
      // Its glare: the stars behind fade while the disc is large (they would hang still there
      // anyway), and stay a little quieter among the planets so small things can be seen.
      state.skyDim = (1 - 0.95 * smooth(6, 120, sunPx)) * (1 - 0.4 * smooth(0.36, 0.5, s));

      // Orbits: each once the camera is well outside it (they open out as we pull back, and each
      // fades as the flight to Earth crosses it), and only once the planets are shown.
      for (const o of orbits) {
        const v = smooth(1.05 * o.a, 1.5 * o.a, dSun) * smooth(0.36, 0.48, s);
        o.mat.opacity = o.full * v;
        o.line.visible = v > 0.001;
      }
      if (s > 0.25 || arrive > 0) load();
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.ShaderMaterial | undefined;
        if (mat) {
          for (const u of Object.values(mat.uniforms ?? {})) {
            const v = u.value as THREE.Texture | null;
            if (v && v.isTexture) v.dispose();
          }
          mat.dispose();
        }
      });
    },
  };
  return state;
}
