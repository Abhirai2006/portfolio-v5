/**
 * The small bodies of the solar system (V92), in astronomical units, on the planets' plane.
 *   belt      the asteroid belt between Mars and Jupiter, with its real gaps (where Jupiter's pull keeps
 *             clearing the stones away) and its real spread above and below the plane; Ceres and Vesta in it
 *   stones    the ones we fly past on the way to Earth. The real ones are far apart; these are drawn larger
 *             and closer, as the planets are, and the note beside them says so
 *   trojans   the two swarms that share Jupiter's orbit, 60° ahead of it and behind
 *   kuiper    the icy ring beyond Neptune, and Pluto on its own tilted, stretched orbit
 *   comet     with both its tails: the straight blue one of gas and the curved pale one of dust. Both point
 *             away from the Sun
 *   moons     Jupiter's four big ones (drawn nearer to it than they are)
 *   meteors   short streaks in the air over Earth
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import type { BangTier } from "./bang";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Frame = { U: THREE.Vector3; V: THREE.Vector3; N: THREE.Vector3 };
type Way = [THREE.Vector3, THREE.Vector3];

export function buildBelts(
  scene: THREE.Scene,
  o: {
    tier: BangTier;
    frame: Frame;
    /** The straight lines the camera flies through the belt. */
    ways: Way[];
    jupiter: { mesh: THREE.Object3D; deg: number };
    earth: { mesh: THREE.Object3D; R: number };
  },
) {
  const high = o.tier === "high";
  const { U, V, N } = o.frame;
  const r = rng(92);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
  const uniforms = {
    uTime: { value: 0 },
    uPx: { value: 900 },
    uShow: { value: 0 },
    uView: { value: new THREE.Vector2(1600, 900) },
  };

  // ── Swarms of points. Each keeps its own orbit: radius, angle, tilt; the inner ones go round faster. ──
  const swarm = (
    n: number,
    make: () => { a: number; ang: number; h: number; tint: [number, number, number] },
    size: number,
    gain: number,
    still = false,
  ) => {
    const orbit = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const m = make();
      const s = Math.pow(r(), 5);
      orbit.set([m.a, m.ang, m.h, 0.35 + 1.9 * s], i * 4);
      const k = 0.55 + 0.6 * r();
      col.set([m.tint[0] * k, m.tint[1] * k, m.tint[2] * k], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aOrbit", new THREE.BufferAttribute(orbit, 4));
    g.setAttribute("aCol", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        ...uniforms,
        uU: { value: U },
        uV: { value: V },
        uN: { value: N },
        uSize: { value: size },
        uGain: { value: gain },
        uTurn: { value: still ? 0 : 0.03 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aOrbit; attribute vec3 aCol;
        uniform vec3 uU, uV, uN; uniform float uTime, uPx, uSize, uTurn;
        varying vec3 vC; varying float vA;
        void main() {
          float t = aOrbit.y + uTime * uTurn * pow(aOrbit.x, -1.5);
          vec3 p = aOrbit.x * (uU * cos(t) + uV * sin(t)) + uN * aOrbit.z * sin(t + fract(aOrbit.w * 91.7 + aOrbit.z * 57.3 + aOrbit.x * 13.1) * 6.2832);
          vec4 v = viewMatrix * vec4(p, 1.0);
          float s = uSize * aOrbit.w * uPx / max(-v.z, 1e-4);
          // Below a pixel and a half a stone cannot get smaller, so it gets fainter.
          gl_PointSize = clamp(s, 1.5, 5.0);
          vA = clamp(pow(s / 1.5, 0.75), 0.10, 1.0) * smoothstep(0.02, 0.25, -v.z);
          vC = aCol;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uShow, uGain; varying vec3 vC; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vC * smoothstep(1.0, 0.35, d) * vA * uGain * uShow, 1.0);
        }`,
    });
    const p = new THREE.Points(g, mat);
    p.frustumCulled = false;
    scene.add(p);
    return p;
  };
  // Stones are missing where one would keep meeting Jupiter at the same places (the Kirkwood gaps).
  const GAPS: [number, number][] = [
    [2.5, 0.022],
    [2.82, 0.02],
    [2.95, 0.012],
    [3.27, 0.03],
  ];
  const inBelt = () => {
    for (;;) {
      const a = 2.08 + 1.3 * r();
      const dense = smooth(2.08, 2.25, a) * (1 - smooth(3.15, 3.38, a));
      if (r() < dense && GAPS.every(([g, w]) => Math.abs(a - g) > w)) return a;
    }
  };
  const all: THREE.Points[] = [];
  all.push(
    swarm(
      high ? 15000 : 5500,
      () => {
        const a = inBelt();
        const stony = r() < 1.25 - (a - 2.1) * 0.75; // stony ones nearer the Sun, dark ones further out
        return {
          a,
          ang: r() * 6.2832,
          h: a * Math.abs(gauss()) * 0.115,
          tint: stony ? [0.95, 0.76, 0.56] : [0.62, 0.6, 0.6],
        };
      },
      0.0062,
      0.62,
    ),
  );
  const jupiterAngle = THREE.MathUtils.degToRad(o.jupiter.deg);
  all.push(
    swarm(
      high ? 2600 : 1000,
      () => ({
        a: 5.2 + gauss() * 0.13,
        ang: jupiterAngle + (r() < 0.58 ? 1 : -1) * 1.0472 + gauss() * 0.17,
        h: 5.2 * Math.abs(gauss()) * 0.13,
        tint: [0.72, 0.56, 0.46],
      }),
      0.011,
      0.5,
      true,
    ),
    swarm(
      high ? 11000 : 4200,
      () => {
        const far = r() < 0.12;
        const a = far ? 48 + 26 * r() * r() : 43.6 + gauss() * 2.1;
        return {
          a: Math.max(a, 38.5),
          ang: r() * 6.2832,
          h: a * Math.abs(gauss()) * (far ? 0.2 : 0.075),
          tint: r() < 0.4 ? [0.86, 0.58, 0.46] : [0.6, 0.72, 0.92],
        };
      },
      0.105,
      0.6,
    ),
  );

  // ── Round worlds of their own: Ceres and Vesta in the belt, Pluto beyond Neptune. ────────────────────
  const at = (a: number, deg: number, up = 0) => {
    const t = THREE.MathUtils.degToRad(deg);
    return U.clone()
      .multiplyScalar(a * Math.cos(t))
      .addScaledVector(V, a * Math.sin(t))
      .addScaledVector(N, up);
  };
  const world = (p: THREE.Vector3, color: number, px: number) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      new THREE.ShaderMaterial({
        uniforms: { uShow: uniforms.uShow, uCol: { value: new THREE.Color(color) } },
        vertexShader:
          "varying vec3 vN; varying vec3 vL; varying vec3 vO; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vL = normalize(-w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader:
          "varying vec3 vN; varying vec3 vL; varying vec3 vO; uniform vec3 uCol; uniform float uShow; void main(){ float d = max(dot(normalize(vN), vL), 0.0); float patches = 0.82 + 0.18 * sin(vO.x * 5.0 + sin(vO.y * 7.0)) * sin(vO.z * 6.0); gl_FragColor = vec4(uCol * patches * (0.07 + 1.1 * d) * uShow, 1.0); }",
      }),
    );
    m.position.copy(p);
    m.frustumCulled = false;
    scene.add(m);
    return { m, px };
  };
  // Pluto's orbit: 39.5 AU on average, stretched (0.249) and tilted 17° to the planets' (NASA).
  const PL = { a: 39.48, e: 0.249, tilt: THREE.MathUtils.degToRad(17.2), turn: 1.9 };
  const pluto = (t: number) => {
    const b = PL.a * Math.sqrt(1 - PL.e * PL.e);
    const x = PL.a * (Math.cos(t) - PL.e);
    const y = b * Math.sin(t);
    const node = U.clone().multiplyScalar(Math.cos(PL.turn)).addScaledVector(V, Math.sin(PL.turn));
    const side = new THREE.Vector3().crossVectors(N, node);
    return node
      .multiplyScalar(x)
      .addScaledVector(side, y * Math.cos(PL.tilt))
      .addScaledVector(N, y * Math.sin(PL.tilt));
  };
  const worlds = [
    world(at(2.77, 62, 0.2), 0x9a948c, 1.7),
    world(at(2.36, 172, -0.1), 0xcabfae, 1.3),
    world(pluto(1.15), 0xd9b896, 2.2),
  ];
  const plutoPath = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 360 }, (_, i) => pluto((i / 360) * Math.PI * 2)),
    ),
    new THREE.LineBasicMaterial({
      color: 0xa88a72,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  plutoPath.frustumCulled = false;
  scene.add(plutoPath);

  // ── The stones beside our way. ───────────────────────────────────────────────────────────────────────
  const rock = (seed: number) => {
    const g = new THREE.IcosahedronGeometry(1, high ? 12 : 6);
    const p = g.getAttribute("position");
    const q = rng(seed);
    const pits = Array.from({ length: 16 }, () => ({
      d: new THREE.Vector3(q() - 0.5, q() - 0.5, q() - 0.5).normalize(),
      w: 0.14 + 0.42 * q() * q(),
    }));
    const flats = Array.from({ length: 9 }, () => ({
      d: new THREE.Vector3(q() - 0.5, q() - 0.5, q() - 0.5).normalize(),
      h: 0.7 + 0.22 * q(),
    }));
    const long = new THREE.Vector3(1.25, 0.72 + 0.25 * q(), 0.8 + 0.2 * q());
    const f = [q() * 9, q() * 9, q() * 9];
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let k =
        1 +
        0.12 * Math.sin(v.x * 2.6 + f[0]) * Math.sin(v.y * 3.1 + f[1]) +
        0.07 * Math.sin(v.z * 5.3 + f[2] + v.x * 3);
      // Faces broken flat by old collisions, then hollows with raised edges.
      for (const c of flats) k = Math.min(k, c.h / Math.max(0.35, v.dot(c.d)));
      for (const c of pits) {
        const d = v.angleTo(c.d) / c.w;
        if (d < 1.35) k += c.w * (d < 1 ? -0.34 * (1 - d * d) + 0.06 : 0.06 * (1 - (d - 1) / 0.35));
      }
      v.multiplyScalar(k).multiply(long);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    // (Icosahedra come with every triangle apart: smooth over the shared points.)
    const n = g.getAttribute("normal");
    const sum = new Map<string, THREE.Vector3>();
    const key = (i: number) =>
      `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    for (let i = 0; i < p.count; i++) {
      const s = sum.get(key(i)) ?? new THREE.Vector3();
      sum.set(key(i), s.add(new THREE.Vector3().fromBufferAttribute(n, i)));
    }
    for (let i = 0; i < p.count; i++) {
      const s = sum.get(key(i))!.clone().normalize();
      n.setXYZ(i, s.x, s.y, s.z);
    }
    return g;
  };
  // (Drawn after the Sun's glare and the orbits, which would otherwise shine through them.)
  const stoneMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      attribute vec4 aSpin; attribute vec3 aTint;
      uniform float uTime;
      varying vec3 vN, vL, vO, vT, vV; varying float vD;
      vec3 turn(vec3 p, vec3 k, float a) { float c = cos(a), s = sin(a); return p * c + cross(k, p) * s + k * dot(k, p) * (1.0 - c); }
      void main() {
        vec3 k = normalize(aSpin.xyz);
        vec3 p = turn(position, k, uTime * aSpin.w + aSpin.x * 9.0);
        vec3 n = turn(normal, k, uTime * aSpin.w + aSpin.x * 9.0);
        vec4 w = instanceMatrix * vec4(p, 1.0);
        vN = normalize(mat3(instanceMatrix) * n);
        vL = normalize(-w.xyz); vO = position; vT = aTint;
        vV = normalize(cameraPosition - w.xyz);
        vD = distance(cameraPosition, w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uShow;
      uniform vec2 uView;
      varying vec3 vN, vL, vO, vT, vV; varying float vD;
      float h(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float rough(vec3 p) { return n3(p * 5.0) * 0.5 + n3(p * 13.0) * 0.3 + n3(p * 34.0) * 0.2; }
      void main() {
        // Grit and small pits, from the slope of the noise.
        float e = 0.02, c = rough(vO);
        vec3 g = vec3(rough(vO + vec3(e,0,0)) - c, rough(vO + vec3(0,e,0)) - c, rough(vO + vec3(0,0,e)) - c) / e;
        vec3 N = normalize(normalize(vN) - 0.075 * (g - dot(g, normalize(vN)) * normalize(vN)));
        // No air: hard light on one side. The other side is lifted a little, so the stone can be read.
        float d = max(dot(N, vL), 0.0);
        float fill = 0.10 + 0.13 * max(dot(N, normalize(vV + vec3(0.0, 0.5, 0.0))), 0.0) + 0.16 * smoothstep(-0.75, 0.3, dot(N, vL));
        float rim = pow(1.0 - max(dot(N, vV), 0.0), 3.0) * smoothstep(-0.35, 0.4, dot(N, vL));
        vec3 col = vT * (0.6 + 0.65 * c) * (1.7 * pow(d, 0.8) + fill + 0.16 * rim);
        // They come out of the dark as we near them, and go back into it.
        // (Behind the side note, lower left, they are faint, so the words can be read.)
        vec2 at = gl_FragCoord.xy / uView;
        float words = smoothstep(0.62, 0.42, at.x * min(1.0, uView.x / uView.y)) * smoothstep(0.42, 0.28, at.y);
        gl_FragColor = vec4(col * uShow * (1.0 - 0.8 * words), smoothstep(1.35, 0.5, vD) * uShow);
      }`,
  });
  const stones: THREE.InstancedMesh[] = [];
  const near = (p: THREE.Vector3) =>
    Math.min(
      ...o.ways.map(([a, b]) =>
        new THREE.Line3(a, b).closestPointToPoint(p, false, new THREE.Vector3()).distanceTo(p),
      ),
    );
  const m = new THREE.Matrix4();
  for (let kind = 0; kind < 4; kind++) {
    const n = high ? 95 : 48;
    const g = rock(400 + kind * 7);
    const spin = new Float32Array(n * 4);
    const tint = new Float32Array(n * 3);
    const mesh = new THREE.InstancedMesh(g, stoneMat, n);
    for (let i = 0; i < n;) {
      // Along one of the ways, more of them close to it than far.
      const [a, b] = o.ways[r() < 0.72 ? 1 : 0];
      const z = 1.75 + 1.95 * r();
      const p = a.clone().lerp(b, (z - a.z) / (b.z - a.z));
      const away = 0.05 + 0.85 * Math.pow(r(), 1.3);
      const t = r() * 6.2832;
      p.x += Math.cos(t) * away;
      p.y += Math.sin(t) * away * 0.7;
      const size = Math.min(0.0035 + 0.03 * Math.pow(r(), 3.2), away * 0.2);
      if (near(p) < 0.04 + size * 1.6) continue;
      mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p));
      spin.set([r() - 0.5, r() - 0.5, r() - 0.5, 0.05 + 0.3 * r()], i * 4);
      const k = 0.55 + 0.5 * r();
      tint.set(r() < 0.6 ? [0.62 * k, 0.5 * k, 0.39 * k] : [0.44 * k, 0.43 * k, 0.43 * k], i * 3);
      i++;
    }
    g.setAttribute("aSpin", new THREE.InstancedBufferAttribute(spin, 4));
    g.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    scene.add(mesh);
    stones.push(mesh);
  }

  // ── The comet, about 1.5 AU from the Sun, where the ice boils off. ───────────────────────────────────
  const head = new THREE.Vector3(0.95, 0.82, -0.75);
  const outward = head.clone().normalize();
  const lag = new THREE.Vector3(0.5, -0.75, 0.2);
  lag.addScaledVector(outward, -lag.dot(outward)).normalize();
  const tailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...uniforms,
      uHead: { value: head },
      uOut: { value: outward },
      uLag: { value: lag },
    },
    vertexShader: /* glsl */ `
      uniform vec3 uHead, uOut, uLag; varying vec3 vQ;
      void main() {
        // x: along the tail; y: across, turned to face us; z: which tail.
        float gas = position.z;
        float len = mix(0.95, 1.35, gas), u = position.x;
        vec3 mid = uHead + uOut * u * len + uLag * mix(0.42, 0.0, gas) * u * u;
        vec3 way = normalize(uOut * len + uLag * mix(0.84, 0.0, gas) * u);
        vec3 side = normalize(cross(way, normalize(cameraPosition - mid)));
        float wide = mix(0.016 + 0.23 * u, 0.009 + 0.052 * u, gas);
        vQ = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(mid + side * position.y * wide, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uShow; varying vec3 vQ;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main() {
        float u = vQ.x, y = vQ.y, gas = vQ.z;
        float soft = exp(-y * y * mix(4.2, 5.5, gas)) - 0.012;
        float strands = mix(0.75 + 0.35 * n2(vec2(u * 2.0, y * 9.0 + 3.0)), 0.35 + 1.0 * n2(vec2(u * 5.0 - uTime * 0.16, y * 7.0)), gas);
        float fade = pow(1.0 - u, mix(1.7, 1.5, gas)) * smoothstep(0.0, 0.015, u);
        vec3 col = mix(vec3(0.98, 0.86, 0.66), vec3(0.26, 0.52, 1.0), gas);
        gl_FragColor = vec4(col * max(soft, 0.0) * strands * fade * mix(0.42, 0.55, gas) * uShow, 1.0);
      }`,
  });
  const tail = (gas: number) => {
    const g = new THREE.PlaneGeometry(1, 2, 60, 12).translate(0.5, 0, gas);
    const mesh = new THREE.Mesh(g, tailMat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const coma = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...uniforms, uSize: { value: 0.05 } },
      vertexShader:
        "varying vec2 vQ; uniform float uSize; void main(){ vQ = position.xy; vec4 v = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * uSize; gl_Position = projectionMatrix * v; }",
      fragmentShader:
        "varying vec2 vQ; uniform float uShow; void main(){ float d = length(vQ); float a = pow(max(0.0, 1.0 - d), 3.0); gl_FragColor = vec4((vec3(0.45, 0.85, 0.8) * a * 0.7 + vec3(1.0, 0.98, 0.9) * exp(-d * d * 240.0) * 2.2) * uShow, 1.0); }",
    }),
  );
  coma.position.copy(head);
  coma.frustumCulled = false;
  scene.add(coma);
  const comet = [tail(0), tail(1), coma];

  // ── Jupiter's four big moons, carried by it (so they grow and shrink with it). ───────────────────────
  const moons = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints([
      at(1.75, 20),
      at(2.35, 215),
      at(3.2, 160),
      at(4.5, 335),
    ]),
    new THREE.PointsMaterial({
      color: 0xd8c8ae,
      size: 1.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
    }),
  );
  moons.frustumCulled = false;
  o.jupiter.mesh.add(moons);

  // ── Meteors: grains that burn up high in Earth's air. ────────────────────────────────────────────────
  const COUNT = 5;
  const streaks = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "attribute float aGlow; varying vec2 vQ; varying float vG; void main(){ vQ = position.xy + 0.5; vG = aGlow; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader:
        "varying vec2 vQ; varying float vG; void main(){ float y = abs(vQ.y - 0.5) * 2.0; float a = pow(vQ.x, 2.2) * smoothstep(1.0, 0.0, y) * smoothstep(1.0, 0.95, vQ.x); gl_FragColor = vec4(mix(vec3(0.35, 0.75, 1.0), vec3(1.0, 0.97, 0.9), vQ.x) * a * vG, 1.0); }",
    }),
    COUNT,
  );
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
  streaks.geometry.setAttribute("aGlow", glow);
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);
  const hash = (a: number, b: number) => {
    const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const [cx, cy, cz, p0, p1, eye] = Array.from({ length: 6 }, () => new THREE.Vector3());

  return {
    /**
     * show: how far the planets are shown (0..1); wide: how far out the camera is; chooser: 0..1 once the
     * globe is in front of us.
     */
    update(
      camera: THREE.PerspectiveCamera,
      px: number,
      time: number,
      show: number,
      chooser: number,
      view: { w: number; h: number },
    ) {
      uniforms.uView.value.set(view.w, view.h);
      const d = camera.position.length();
      uniforms.uTime.value = time;
      uniforms.uPx.value = px;
      uniforms.uShow.value = show;
      const near = camera.position.distanceTo(o.earth.mesh.position);
      const on = show > 0.001;
      for (const p of all) p.visible = on;
      for (const s of stones) s.visible = on && d < 6 && near > 0.2;
      for (const c of comet) c.visible = on;
      for (const w of worlds) {
        w.m.visible = on;
        w.m.scale.setScalar((w.px * camera.position.distanceTo(w.m.position)) / px);
      }
      (coma.material as THREE.ShaderMaterial).uniforms.uSize.value = Math.max(
        0.055,
        (5 * camera.position.distanceTo(head)) / px,
      );
      const path = plutoPath.material as THREE.LineBasicMaterial;
      path.opacity = 0.26 * show * smooth(38, 58, d);
      plutoPath.visible = path.opacity > 0.001;
      const mm = moons.material as THREE.PointsMaterial;
      mm.opacity = 0.85 * show * smooth(4, 9, d);
      moons.visible = mm.opacity > 0.001;

      streaks.visible = chooser > 0.01;
      if (!streaks.visible) return;
      const E = o.earth.mesh.position;
      const R = o.earth.R;
      eye.copy(camera.position).sub(E).normalize();
      for (let i = 0; i < COUNT; i++) {
        const every = 3.1 + i * 1.37;
        const turn = Math.floor(time / every + i * 0.37);
        const u = (time / every + i * 0.37 - turn) * every; // seconds since this one began
        const life = 0.55 + 0.5 * hash(turn, i);
        // Somewhere on the half we see, mostly towards its edge and its night side.
        cx.set(
          hash(turn, i + 3) - 0.5,
          hash(turn, i + 5) - 0.5,
          hash(turn, i + 8) - 0.5,
        ).normalize();
        cx.addScaledVector(E, 0.9 / E.length())
          .addScaledVector(eye, 0.55 - Math.min(0, cx.dot(eye)))
          .normalize();
        cy.set(hash(turn, i + 11) - 0.5, hash(turn, i + 13) - 0.5, hash(turn, i + 17) - 0.5);
        cy.addScaledVector(cx, -cy.dot(cx)).normalize();
        const go = Math.min(1, u / life);
        const long = 0.1 + 0.12 * hash(turn, i + 19);
        p1.copy(cx)
          .addScaledVector(cy, long * 1.6 * go)
          .normalize()
          .multiplyScalar(R * (1.02 - 0.008 * go));
        p0.copy(cx)
          .addScaledVector(cy, long * (1.6 * go - Math.min(1, go * 2.5)))
          .normalize()
          .multiplyScalar(R * 1.022);
        cz.copy(p1).sub(p0);
        const len = Math.max(cz.length(), R * 1e-3);
        cz.divideScalar(len);
        cy.crossVectors(eye, cz)
          .normalize()
          .multiplyScalar(R * 0.006);
        m.makeBasis(
          cz.multiplyScalar(len),
          cy,
          cx.crossVectors(cz, cy).normalize().multiplyScalar(R),
        );
        m.setPosition(p0.add(p1).multiplyScalar(0.5).add(E));
        streaks.setMatrixAt(i, m);
        glow.setX(i, u < life ? 2.4 * chooser * smooth(0, 0.12, go) * (1 - smooth(0.7, 1, go)) : 0);
      }
      streaks.instanceMatrix.needsUpdate = glow.needsUpdate = true;
    },
  };
}
