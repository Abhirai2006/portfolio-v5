/**
 * The animals of the reef's floor (V83):
 *   02  a coral rock lobster (*Panulirus longipes*, Smithsonian scan, CC0) in its hole by day
 *   05  a peacock mantis shrimp (model by "all of life", CC BY) at its burrow, and its strike
 *   08  a decorator crab (Monterey Bay Aquarium scan, CC BY) wearing bits of the reef
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { alive, type CoralName, type Garden, parts } from "./garden";
import { AT } from "./journey";
import { fineBed, HOLE, rockAt } from "./ground";
import { sea } from "./sea";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A coral or rock from the garden set down by hand; it sits on the ground. Returns its foot. */
export function setDown(
  garden: Garden,
  name: CoralName,
  o: { x: number; z: number; size: number; turn: number; sink?: number; tint?: number },
) {
  const at = V(o.x, fineBed(o.x, o.z) - (o.sink ?? 0) * o.size, o.z);
  garden.add(
    name,
    new THREE.Matrix4().compose(
      at,
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), o.turn),
      V(o.size, o.size, o.size),
    ),
    new THREE.Color(o.tint ?? 0xffffff),
  );
  return at;
}

/** Broken bits of old coral, as lie about on every reef: small, pale, and grown over with pink crust. */
export function scatterRubble(
  scene: THREE.Scene,
  garden: Garden,
  spots: {
    x: number;
    z: number;
    r: number;
    n: number;
    size?: [number, number];
    clear?: { x: number; z: number; r: number }[];
  }[],
  lite: boolean,
) {
  const r = rng(404);
  const kinds: [CoralName, number][] = [
    ["valenciennesi", 0.42],
    ["pocillopora", 0.2],
    ["seriatopora", 0.24],
    ["boulders", 0.24],
  ];
  const tints = [0xcfc4ae, 0xb9a98f, 0xb58d8f, 0x9d8f7c, 0xa3707c, 0xd8d0bf];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  kinds.forEach(([name, tall], j) => {
    const list: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    for (const s of spots) {
      const n = Math.round((s.n * (lite ? 0.6 : 1)) / kinds.length);
      for (let i = 0; i < n; i++) {
        const a = r() * 6.283;
        const d = Math.sqrt(r()) * s.r;
        const x = s.x + Math.cos(a) * d;
        const z = s.z + Math.sin(a) * d;
        if (s.clear?.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) continue;
        const long =
          (s.size?.[0] ?? 0.012) +
          ((s.size?.[1] ?? 0.05) - (s.size?.[0] ?? 0.012)) * Math.pow(r(), 2.2);
        const k = long / tall;
        // Lying on its side, half in the sand.
        q.setFromEuler(e.set(r() * 6.283, r() * 6.283, Math.PI / 2 + (r() - 0.5) * 0.7));
        list.push({
          m: new THREE.Matrix4().compose(
            V(x, fineBed(x, z) + long * 0.05, z),
            q.clone(),
            V(k, k * (name === "valenciennesi" ? 0.6 : 1), k),
          ),
          c: new THREE.Color(tints[Math.floor(r() * tints.length)]),
        });
      }
    }
    const g = garden.light.get(`${name}_2`)!.clone();
    const tint = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    const mesh = new THREE.InstancedMesh(
      g,
      alive(new THREE.MeshStandardMaterial(), {
        tip: 0,
        top: 1,
        keep: j === 3 ? 0.5 : 0,
        tinted: true,
        onPoints: "linear",
      }),
      list.length,
    );
    g.setAttribute("aTint", tint);
    list.forEach((o, i) => {
      mesh.setMatrixAt(i, o.m);
      tint.setXYZ(i, o.c.r, o.c.g, o.c.b);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  });
}

/** Tufts of soft seaweed on rock, swaying together. */
export function growWeed(
  scene: THREE.Scene,
  spots: {
    x: number;
    z: number;
    r: number;
    n: number;
    clear?: { x: number; z: number; r: number }[];
  }[],
  lite: boolean,
) {
  const r = rng(808);
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const idx: number[] = [];
  const S = 4;
  for (let i = 0; i <= S; i++) {
    const t = i / S;
    const w = 0.5 * Math.sin(Math.PI * (0.22 + 0.74 * t));
    pos.push(-w, t, 0, w, t, 0);
    if (i < S) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSeaTime = sea.uSeaTime;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uSeaTime; attribute float aSeed; varying float vUpWeed;",
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position; vUpWeed = position.y;
  { float t = position.y; float s = uSeaTime; vec3 at = instanceMatrix[3].xyz;
    transformed.x += 0.0; transformed.z += t * t * (0.55 * sin(s * 0.8 + at.x * 3.0 + at.z * 2.0) + 0.2 * sin(s * 2.1 + aSeed * 6.3) + (aSeed - 0.5) * 0.9); }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vUpWeed;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= 0.35 + 0.95 * vUpWeed;",
      )
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.3;",
      );
  };
  const list: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const kinds = [
    new THREE.Color(0.16, 0.2, 0.06),
    new THREE.Color(0.26, 0.16, 0.07),
    new THREE.Color(0.3, 0.09, 0.1),
    new THREE.Color(0.17, 0.17, 0.07),
  ];
  for (const s of spots) {
    const tufts = Math.round(s.n * (lite ? 0.5 : 1));
    for (let i = 0; i < tufts; i++) {
      const a = r() * 6.283;
      const d = Math.sqrt(r()) * s.r;
      const cx = s.x + Math.cos(a) * d;
      const cz = s.z + Math.sin(a) * d;
      if (rockAt(cx, cz) < 0.55) continue;
      if (s.clear?.some((c) => Math.hypot(c.x - cx, c.z - cz) < c.r)) continue;
      const kind = kinds[Math.floor(r() * kinds.length)];
      const tall = 0.008 + 0.02 * r() * r();
      const blades = 12 + Math.floor(r() * 16);
      for (let b = 0; b < blades; b++) {
        const x = cx + (r() - 0.5) * 0.026;
        const z = cz + (r() - 0.5) * 0.022;
        const k = tall * (0.6 + r() * 0.7);
        const q = new THREE.Quaternion().setFromEuler(
          new THREE.Euler((r() - 0.5) * 0.9, r() * 6.283, (r() - 0.5) * 0.9),
        );
        list.push({
          m: new THREE.Matrix4().compose(
            V(x, fineBed(x, z) - 0.001, z),
            q,
            V(k * (0.07 + r() * 0.09), k, k),
          ),
          c: kind.clone().multiplyScalar(0.75 + r() * 0.7),
        });
      }
    }
  }
  const seed = new Float32Array(list.length);
  const mesh = new THREE.InstancedMesh(g, mat, list.length);
  list.forEach((o, i) => {
    mesh.setMatrixAt(i, o.m);
    mesh.setColorAt(i, o.c);
    seed[i] = r();
  });
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// ── 02 ──────────────────────────────────────────────────────────────────────────────────────────
export function buildLobster(scene: THREE.Scene, file: GLTF) {
  const g = new THREE.Group();
  for (const p of parts(file)) {
    const mat = p.mat.clone();
    mat.roughness = 0.5;
    mat.onBeforeCompile = (sh) => {
      // The museum's dried shell is faded; alive it is a deep brown-red with pale spots and stripes.
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)); vec3 c = mix(diffuseColor.rgb, l * vec3(1.6, 0.62, 0.42), 0.6); diffuseColor.rgb = mix(c, vec3(0.95, 0.86, 0.68), smoothstep(0.42, 0.7, l) * 0.7); }",
      );
    };
    const m = new THREE.Mesh(p.geo, mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  scene.add(g);
  // Two long feelers, thick at the base, whipping slowly about: how it knows what is outside.
  const feelers = [1, -1].map((side) => {
    const S = 26;
    const Q = 7;
    const geo = new THREE.BufferGeometry();
    const n = (S + 1) * Q;
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const col = new Float32Array(n * 3);
    const idx: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i <= S; i++)
      for (let j = 0; j < Q; j++) {
        c.set(i % 5 === 0 ? 0x9a6a48 : 0x4a1c12).multiplyScalar(0.7);
        col.set([c.r, c.g, c.b], (i * Q + j) * 3);
        if (i < S) {
          const p = i * Q + j;
          const q = i * Q + ((j + 1) % Q);
          idx.push(p, q, p + Q, q, q + Q, p + Q);
        }
      }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    );
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    g.add(mesh);
    return { mesh, side, S, Q };
  });
  const place = { root: V(0.105, 0.062, 0.02), spread: 0.2, length: 0.3 };
  const a = V(0, 0, 0);
  const b = V(0, 0, 0);
  const n = V(0, 0, 0);
  const s = V(0, 0, 0);
  const point = (f: (typeof feelers)[number], t: number, time: number, out: THREE.Vector3) => {
    const k = f.side;
    const sw = Math.sin(time * 0.7 + k) * 0.16 + Math.sin(time * 1.63 + k * 2) * 0.05;
    const yaw = k * (0.42 + place.spread * t) + sw * t;
    const lift = 0.95 - 0.3 * t + 0.13 * Math.sin(time * 0.52 + k * 1.4) * t;
    return out.set(
      place.root.x + Math.cos(yaw) * t * place.length,
      place.root.y + lift * t * place.length * 0.8,
      place.root.z + k * 0.016 + Math.sin(yaw) * t * place.length,
    );
  };
  return {
    group: g,
    place,
    update(p: number, t: number) {
      g.visible = p > 1.2 && p < 4.2;
      if (!g.visible) return;
      for (const f of feelers) {
        const P = f.mesh.geometry.attributes.position as THREE.BufferAttribute;
        const N = f.mesh.geometry.attributes.normal as THREE.BufferAttribute;
        for (let i = 0; i <= f.S; i++) {
          const u = i / f.S;
          point(f, u, t, a);
          point(f, u + 0.02, t, b)
            .sub(a)
            .normalize();
          s.crossVectors(b, V(0, 1, 0)).normalize();
          n.crossVectors(s, b);
          const w = 0.0026 * (1 - 0.82 * u) * (1 + (i % 5 === 0 ? 0.16 : 0));
          for (let j = 0; j < f.Q; j++) {
            const h = (j / f.Q) * Math.PI * 2;
            const cx = Math.cos(h);
            const cy = Math.sin(h);
            const nx = s.x * cx + n.x * cy;
            const ny = s.y * cx + n.y * cy;
            const nz = s.z * cx + n.z * cy;
            P.setXYZ(i * f.Q + j, a.x + nx * w, a.y + ny * w, a.z + nz * w);
            N.setXYZ(i * f.Q + j, nx, ny, nz);
          }
        }
        P.needsUpdate = N.needsUpdate = true;
      }
    },
  };
}

// ── 05 ──────────────────────────────────────────────────────────────────────────────────────────
/** A small turban shell, wound as snails wind them: each turn a fixed share wider than the last. */
function snailShell() {
  const pos: number[] = [];
  const idx: number[] = [];
  const U = 130;
  const W = 14;
  const TURNS = 5.2;
  const end = Math.PI * 2 * TURNS;
  for (let i = 0; i <= U; i++) {
    const a = (i / U) * end;
    const g = Math.exp(0.083 * (a - end)); // each turn about 1.7 times the last
    for (let j = 0; j <= W; j++) {
      const b = (j / W) * Math.PI * 2;
      const rib = 1 + 0.05 * Math.sin(b * 5) + 0.035 * Math.sin(a * 13);
      const d = g * (0.52 + 0.46 * Math.cos(b) * rib);
      pos.push(Math.cos(a) * d, 1.5 * (1 - g) + g * 0.5 * Math.sin(b) * rib, Math.sin(a) * d);
      if (i < U && j < W) {
        const p = i * (W + 1) + j;
        idx.push(p, p + 1, p + W + 1, p + 1, p + W + 2, p + W + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildMantis(scene: THREE.Scene, file: GLTF) {
  const LONG = 0.15;
  const p = parts(file)[0];
  const g = p.geo;
  const k = LONG / 1.18;
  const mat = p.mat.clone();
  mat.roughness = 0.34;
  mat.metalness = 0;
  const uniforms = { uStrike: { value: 0 }, uAlert: { value: 0 }, uSeaTime: sea.uSeaTime };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uStrike, uAlert, uSeaTime;
mat2 turn2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void act(inout vec3 p, inout vec3 n){
  // The clubs: folded under the head, swung out and forward about the elbow when it strikes.
  float side = abs(p.x); float arm = step(0.066, side) * step(side, 0.15) * step(0.84, p.z) * step(p.z, 1.004) * smoothstep(0.062, 0.028, p.y);
  if (arm > 0.0) { float a = uStrike * 1.7 * arm; vec2 c = vec2(0.985, 0.055);
    p.zy = turn2(a) * (p.zy - c) + c; n.zy = turn2(a) * n.zy; p.z += uStrike * 0.07 * arm; }
  // Its eyes turn each on their own, looking all about.
  float eye = smoothstep(0.215, 0.25, p.y) * step(0.95, p.z);
  if (eye > 0.0) { float w = p.x > 0.016 ? 1.0 : -1.0; vec3 c = vec3(w * 0.03 + 0.016, 0.2, 0.99); float a = eye * (0.22 * sin(uSeaTime * 0.9 + w * 1.7) + 0.1 * sin(uSeaTime * 2.3 + w));
    p.xz = turn2(a) * (p.xz - c.xz) + c.xz; p.zy = turn2(eye * 0.16 * sin(uSeaTime * 0.7 + w)) * (p.zy - c.zy) + c.zy; }
  // Feelers and the fringed swimming legs are never still.
  float feel = smoothstep(1.03, 1.17, p.z) * step(0.0, p.y + 0.06); p.x += feel * 0.03 * sin(uSeaTime * 2.1 + p.y * 9.0); p.y += feel * 0.03 * sin(uSeaTime * 1.7 + p.x * 11.0);
  float legs = smoothstep(-0.0, -0.12, p.y) * step(p.z, 0.64); p.z += legs * 0.035 * sin(uSeaTime * 5.0 - p.z * 13.0);
}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nvec3 acted = position; act(acted, objectNormal);",
      )
      .replace("#include <begin_vertex>", "vec3 transformed = acted;");
  };
  // (Its picture is brighter than any living one under water.)
  mat.color.setScalar(0.82);
  const body = new THREE.Mesh(g, mat);
  body.castShadow = body.receiveShadow = true;
  const group = new THREE.Group();
  body.scale.setScalar(k);
  // The head end is the origin, so it can lean out of its hole.
  body.position.set(-0.016 * k, 0, -0.8 * k);
  group.add(body);
  scene.add(group);

  const shell = new THREE.Mesh(
    snailShell(),
    new THREE.MeshStandardMaterial({ color: 0x9a7f5e, roughness: 0.55, side: THREE.DoubleSide }),
  );
  shell.scale.setScalar(0.0092);
  shell.castShadow = shell.receiveShadow = true;
  scene.add(shell);
  const facing = 0.55;
  const ahead = V(Math.sin(facing), 0, Math.cos(facing));
  const home = V(AT.burrow.x, 0, AT.burrow.z).addScaledVector(ahead, 0.09);
  home.y = fineBed(home.x, home.z);

  // What the blow leaves in the water: a bubble that bursts with a spark, bits of shell, and sand.
  const N = 90;
  const r = rng(12);
  const puff = new THREE.BufferGeometry();
  const vel = new Float32Array(N * 3);
  const kind = new Float32Array(N);
  puff.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  for (let i = 0; i < N; i++) {
    const a = r() * 6.283;
    vel.set(
      [
        Math.cos(a) * r() * 0.16 + ahead.x * 0.06,
        r() * 0.13,
        Math.sin(a) * r() * 0.16 + ahead.z * 0.06,
      ],
      i * 3,
    );
    kind[i] = i < 16 ? 1 : 0;
  }
  puff.setAttribute("aVel", new THREE.BufferAttribute(vel, 3));
  puff.setAttribute("aKind", new THREE.BufferAttribute(kind, 1));
  const pu = {
    uT: { value: 9 },
    uAt: { value: home.clone() },
    uPx: { value: 900 },
    uLit: { value: new THREE.Color(1, 1, 1) },
  };
  const dust = new THREE.Points(
    puff,
    new THREE.ShaderMaterial({
      uniforms: pu,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec3 aVel; attribute float aKind; uniform float uT, uPx; uniform vec3 uAt; varying float vA; varying float vK;
        void main(){ float slow = (1.0 - exp(-uT * 3.0)) / 3.0; vec3 p = uAt + vec3(0.0, 0.006, 0.0) + aVel * slow * (aKind > 0.5 ? 2.2 : 1.1); p.y -= aKind > 0.5 ? min(uT * uT * 0.12, 0.05) : uT * 0.004; p.y = max(p.y, uAt.y + 0.001);
          vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; vK = aKind;
          gl_PointSize = (aKind > 0.5 ? 0.0024 : 0.012 + 0.03 * slow) * uPx / -v.z; vA = uT > 8.0 ? 0.0 : (aKind > 0.5 ? 1.0 - smoothstep(4.0, 6.0, uT) : 0.2 * smoothstep(0.0, 0.1, uT) * exp(-uT * 0.7)); }`,
      fragmentShader: `uniform vec3 uLit; varying float vA; varying float vK;
        void main(){ float q = length(gl_PointCoord - 0.5) * 2.0; float a = vA * (vK > 0.5 ? step(q, 0.9) : pow(max(0.0, 1.0 - q), 1.5)); if (a < 0.004) discard; gl_FragColor = vec4(uLit * (vK > 0.5 ? vec3(0.42, 0.34, 0.24) : vec3(0.62, 0.58, 0.5)), a); }`,
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.6, 1.9, 2.2),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  bubble.visible = false;
  scene.add(bubble);

  let since = 99;
  const hole = V(HOLE.x, fineBed(HOLE.x + 0.05, HOLE.z), HOLE.z);
  return {
    /** One blow: the clubs swing at 12 to 23 metres a second in life; here the clock slows so it can be seen. */
    strike() {
      since = 0;
    },
    head: home,
    update(p: number, dt: number, t: number, lit: THREE.Color, px: number) {
      group.visible = shell.visible = dust.visible = p > 3.6 && p < 7.2;
      if (!group.visible) return;
      since += dt;
      // It watches from the hole, then rises out of it as the lens settles.
      const out = smooth((p - 5.18) / 0.26);
      uniforms.uAlert.value = out;
      const swing = since < 0.05 ? since / 0.05 : Math.exp(-(since - 0.05) * 5);
      uniforms.uStrike.value = since > 3 ? 0 : swing;
      const lunge = since > 3 ? 0 : swing * 0.012;
      group.position.copy(hole).addScaledVector(ahead, 0.012 + 0.016 * out + lunge);
      group.position.y += -0.012 + 0.028 * out + Math.sin(t * 1.1) * 0.0008;
      group.rotation.set(
        -0.62 + 0.3 * out + Math.sin(t * 0.6) * 0.02,
        facing + Math.sin(t * 0.37) * 0.07,
        0,
        "YXZ",
      );
      // The snail shell is knocked away and rolls to rest.
      const roll = since > 60 ? 0 : 1 - Math.exp(-Math.max(0, since - 0.05) * 2.6);
      shell.position.copy(home).addScaledVector(ahead, roll * 0.06);
      shell.position.y =
        fineBed(shell.position.x, shell.position.z) +
        0.004 +
        Math.sin(Math.min(1, roll) * Math.PI) * 0.012;
      shell.rotation.set(0.5 + roll * 7, 0.7, 1.1 + roll * 3);
      pu.uT.value = since;
      pu.uPx.value = px;
      pu.uLit.value.copy(lit);
      const b = (since - 0.045) / 0.05;
      bubble.visible = b > 0 && b < 1;
      if (bubble.visible) {
        bubble.position.copy(home).y += 0.01;
        bubble.scale.setScalar(0.007 * Math.sin(Math.PI * Math.min(1, b)));
        (bubble.material as THREE.MeshBasicMaterial).opacity = 0.75;
      }
    },
  };
}

// ── 08 ──────────────────────────────────────────────────────────────────────────────────────────
export function buildCrab(scene: THREE.Scene, file: GLTF, lite: boolean) {
  const group = new THREE.Group();
  const src = parts(file);
  for (const p of src) {
    const mat = p.mat.clone();
    mat.roughness = 0.85;
    mat.color.setRGB(1.05, 0.98, 0.9);
    const m = new THREE.Mesh(p.geo, mat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  scene.add(group);
  // Its coat: tufts of seaweed and small lumps of sponge hooked onto the back and the legs.
  const r = rng(515);
  const geo = src[0].geo;
  const P = geo.attributes.position as THREE.BufferAttribute;
  const N = geo.attributes.normal as THREE.BufferAttribute;
  const tuft = new THREE.ConeGeometry(0.09, 1, 5, 5).translate(0, 0.5, 0);
  const lump = new THREE.IcosahedronGeometry(1, 3);
  const L = lump.attributes.position as THREE.BufferAttribute;
  const v = V(0, 0, 0);
  for (let i = 0; i < L.count; i++) {
    v.fromBufferAttribute(L, i);
    const d =
      1 + 0.16 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4) + 0.12 * Math.sin(v.z * 7 + v.x * 3);
    L.setXYZ(i, v.x * d, v.y * d * 0.8, v.z * d);
  }
  lump.computeVertexNormals();
  const coat = (
    g: THREE.BufferGeometry,
    n: number,
    size: [number, number],
    cols: number[],
    sway: number,
  ) => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    mat.customProgramCacheKey = () => `coat|${sway}`;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSeaTime = sea.uSeaTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uSeaTime;")
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = position; { float s = uSeaTime * 1.1 + instanceMatrix[3].x * 60.0 + instanceMatrix[3].z * 40.0; transformed.x += ${sway.toFixed(2)} * position.y * position.y * (sin(s) + 0.4 * sin(s * 2.3)); transformed.z += ${sway.toFixed(2)} * 0.6 * position.y * position.y * cos(s * 0.8); }`,
        );
    };
    const mesh = new THREE.InstancedMesh(g, mat, n);
    const q = new THREE.Quaternion();
    const nn = V(0, 0, 0);
    const up = V(0, 1, 0);
    let i = 0;
    for (let tries = 0; i < n && tries < n * 60; tries++) {
      const j = Math.floor(r() * P.count);
      nn.fromBufferAttribute(N, j);
      v.fromBufferAttribute(P, j);
      if (nn.y < 0.25 || v.y < 0.006) continue;
      const centre = Math.hypot(v.x, v.z) < 0.028;
      if (!centre && r() < 0.55) continue;
      const k = size[0] + (size[1] - size[0]) * Math.pow(r(), 1.7);
      q.setFromUnitVectors(up, nn.lerp(up, 0.35).normalize()).multiply(
        new THREE.Quaternion().setFromAxisAngle(up, r() * 6.283),
      );
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().compose(
          v.clone().addScaledVector(nn, -k * 0.12),
          q,
          V(k, k * (0.8 + r() * 0.6), k),
        ),
      );
      mesh.setColorAt(
        i,
        new THREE.Color(cols[Math.floor(r() * cols.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.08),
      );
      i++;
    }
    mesh.count = i;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  coat(tuft, lite ? 100 : 200, [0.003, 0.0085], [0x4a4f24, 0x5a4a26, 0x5e3230, 0x3f4a2a], 0.45);
  coat(lump, lite ? 11 : 15, [0.0018, 0.0046], [0x9a5a2c, 0x7c342e, 0x8f7a3e, 0x5f4260], 0);
  return {
    group,
    update(p: number, t: number) {
      group.visible = p > 6.9 && p < 10.2;
      if (!group.visible) return;
      // Decorator crabs rock from side to side as weed does in the swell.
      const s = Math.sin(t * 0.9) + 0.35 * Math.sin(t * 2.1 + 1);
      const { x, z } = AT.crab;
      group.position.set(x + s * 0.0016, fineBed(x, z) + 0.004, z);
      group.rotation.set(0.1 + s * 0.018, 0.9, s * 0.03, "YXZ");
    },
  };
}
