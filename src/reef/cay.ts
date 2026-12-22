/**
 * What the opening sees over the water (V83): a sand cay, one of the low islands of broken coral that
 * waves pile up on a reef (the Great Barrier Reef has about 300), pale shallows and a line of surf round
 * it, and a few terns fishing.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import { fbm } from "./ground";
import { sea } from "./sea";

const AT = new THREE.Vector3(-34, 0, -150);
const LONG = 34;
const WIDE = 9;

export function buildCay(scene: THREE.Scene, lite: boolean) {
  const group = new THREE.Group();
  group.position.copy(AT);
  group.rotation.y = 0.16;
  scene.add(group);
  /** 0 at the water's edge, 1 in the middle; the outline is uneven, with a spit at one end. */
  const inside = (x: number, z: number) => {
    const a = Math.atan2(z / WIDE, x / LONG);
    const r = Math.hypot(x / LONG, z / WIDE);
    const edge =
      0.86 +
      0.13 * Math.sin(a * 2 + 0.6) +
      0.07 * Math.sin(a * 5 + 1) +
      0.24 * Math.exp(-Math.pow(a / 0.22, 2));
    return 1 - r / edge;
  };
  const g = new THREE.PlaneGeometry(LONG * 2.9, WIDE * 3, lite ? 110 : 200, lite ? 30 : 54).rotateX(
    -Math.PI / 2,
  );
  const P = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(P.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    const z = P.getZ(i);
    const k = inside(x, z);
    const up =
      k > 0
        ? 1.75 * (1 - Math.exp(-k * 3.4)) +
          (fbm(x * 0.14, z * 0.2) - 0.45) * 0.7 * Math.min(1, k * 4)
        : k * 3.5;
    P.setY(i, up);
    // Wet and darker at the edge, dry and nearly white above it.
    c.setRGB(0.52, 0.45, 0.34).lerp(
      new THREE.Color(0.86, 0.8, 0.68),
      THREE.MathUtils.smoothstep(up, 0.12, 0.7),
    );
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  group.add(
    new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })),
  );

  // The shallows: turquoise over pale sand, and white water where the swell breaks on it.
  const flat = new THREE.Mesh(
    new THREE.PlaneGeometry(LONG * 5, WIDE * 9).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uSeaTime: sea.uSeaTime, uAir: sea.uAir },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vP; varying float vD; void main(){ vP = position.xz; vec4 v = modelViewMatrix * vec4(position + vec3(0.0, 0.16, 0.0), 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vP; varying float vD; uniform float uSeaTime; uniform vec3 uAir;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ vec2 q = vP / vec2(${LONG.toFixed(1)}, ${WIDE.toFixed(1)}); float a = atan(q.y, q.x);
          float r = length(q) / (0.86 + 0.13 * sin(a * 2.0 + 0.6) + 0.07 * sin(a * 5.0 + 1.0) + 0.24 * exp(-pow(a / 0.22, 2.0)));
          float shoal = smoothstep(2.35, 1.0, r); vec3 c = mix(vec3(0.03, 0.36, 0.46), vec3(0.30, 0.68, 0.64), shoal);
          float surf = 0.0;
          for (int i = 0; i < 3; i++) { float f = fract(uSeaTime * 0.07 + float(i) / 3.0); float at = mix(1.75, 1.03, f); surf += smoothstep(0.05, 0.0, abs(r - at + 0.05 * (n(vP * 0.5 + float(i) * 9.0) - 0.5))) * smoothstep(0.0, 0.3, f) * smoothstep(1.0, 0.9, f); }
          surf *= smoothstep(0.32, 0.62, n(vP * 0.7 + uSeaTime * 0.12));
          c = mix(c, vec3(0.92, 0.96, 0.97), clamp(surf, 0.0, 1.0)); c = mix(c, uAir, 1.0 - exp(-vD * 0.0014));
          gl_FragColor = vec4(c, max(shoal * 0.86, surf * 0.9)); }`,
    }),
  );
  flat.renderOrder = 4;
  group.add(flat);

  // Terns: narrow, bent wings on a slim white body.
  const wing = (s: number) => {
    const w = [
      [0, 0, 0.09],
      [0, 0, -0.07],
      [s * 0.24, 0.05, 0.11],
      [s * 0.24, 0.05, -0.02],
      [s * 0.56, 0.0, -0.13],
    ];
    const idx = s > 0 ? [0, 2, 1, 1, 2, 3, 2, 4, 3] : [0, 1, 2, 1, 3, 2, 2, 3, 4];
    return idx.flatMap((i) => w[i]);
  };
  const pos = [
    ...wing(1),
    ...wing(-1),
    ...[
      [0, 0.02, 0.24],
      [0.035, 0, 0],
      [-0.035, 0, 0],
      [0, 0, -0.26],
      [-0.035, 0, 0],
      [0.035, 0, 0],
    ].flat(),
  ];
  const bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  bg.computeVertexNormals();
  const n = lite ? 6 : 9;
  const r = rng(19);
  const beat = new Float32Array(n);
  const birds = Array.from({ length: n }, (_, i) => {
    beat[i] = r() * 6.283;
    return {
      x: -30 + r() * 46,
      y: 4 + r() * 8,
      z: -48 - r() * 50,
      R: 5 + r() * 9,
      w: (0.24 + r() * 0.16) * (r() < 0.5 ? -1 : 1),
      ph: r() * 6.283,
    };
  });
  bg.setAttribute("aBeat", new THREE.InstancedBufferAttribute(beat, 1));
  const bm = new THREE.MeshStandardMaterial({
    color: 0xf2f4f5,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  bm.onBeforeCompile = (sh) => {
    sh.uniforms.uSeaTime = sea.uSeaTime;
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aBeat; uniform float uSeaTime;",
      )
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = position; { float glide = smoothstep(-0.3, 0.5, sin(uSeaTime * 0.6 + aBeat)); float f = sin(uSeaTime * 13.0 + aBeat * 3.0) * glide; float s = abs(position.x); transformed.y += s * (0.18 + 0.75 * f) - s * s * 0.35 * f; }",
      );
  };
  const flock = new THREE.InstancedMesh(bg, bm, n);
  flock.frustumCulled = false;
  scene.add(flock);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  return {
    update(eyeY: number, t: number) {
      group.visible = flock.visible = eyeY > -0.5;
      if (!group.visible) return;
      birds.forEach((b, i) => {
        const a = t * b.w + b.ph;
        const s = Math.sign(b.w);
        q.setFromEuler(e.set(0, a + (s > 0 ? 0 : Math.PI), -s * 0.35, "YXZ"));
        m.compose(
          new THREE.Vector3(
            b.x + Math.cos(a) * -b.R,
            b.y + Math.sin(a * 1.7) * 0.8,
            b.z + Math.sin(a) * b.R,
          ),
          q,
          new THREE.Vector3(1, 1, 1),
        );
        flock.setMatrixAt(i, m);
      });
      flock.instanceMatrix.needsUpdate = true;
    },
  };
}
