/**
 * Chapter 07 · clearwings in a sunbeam (DECISIONS V57, V75). Clearwing butterflies (the Ithomiini, a
 * large group of the American tropics, many of them in the Amazon) have clear wing panes between dark
 * veins and a dark border; the forewing has white marks near its tip, and the border can be tinted
 * orange. About 6 cm across the wings. They rest with their wings closed above the body and gather in
 * numbers in patches of light in the understory. (The best known one, the glasswing Greta oto, lives
 * mainly in Central America, so the caption does not name it.) Each is drawn here in code: body, four
 * wings, antennae.
 *
 *   wings    two layers on the same shape: the veins, border and white marks (opaque, so they keep
 *            their depth for the lens blur), and the clear pane (transparent, it only shows the
 *            glint of the sun off its surface and a faint sheen at grazing angles)
 *   gathering a dozen drift round a shaft of sun and settle on the leaves inside it, then lift
 *            again; all of them are in place from the first frame
 */
import * as THREE from "three";
import { rng } from "./physics";

export type GlasswingOpts = {
  /** Middle of the gathering (on the ground, in the beam). */
  center: THREE.Vector3;
  /** Direction the sunlight travels (from the sun into the scene). */
  sunDir: THREE.Vector3;
  /** Leaves they can settle on (raycast from above to find perches). */
  perchOn: THREE.Object3D[];
  lite: boolean;
};

// ── The wing outlines, in cm: x along the body (head +x), y out from the body. ───────────────────────
const FORE: [number, number][] = [
  [0.25, 0.05],
  [0.55, 0.9],
  [0.85, 1.9],
  [1.0, 2.65],
  [0.8, 3.05],
  [0.35, 3.1],
  [-0.15, 2.75],
  [-0.45, 2.1],
  [-0.6, 1.3],
  [-0.5, 0.5],
  [-0.15, 0.05],
];
const HIND: [number, number][] = [
  [-0.05, 0.05],
  [-0.35, 0.75],
  [-0.8, 1.45],
  [-1.35, 1.85],
  [-1.85, 1.75],
  [-2.05, 1.25],
  [-1.85, 0.6],
  [-1.3, 0.15],
  [-0.6, 0.0],
];

function outline(pts: [number, number][]) {
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape();
  const curve = new THREE.SplineCurve([...v, v[0]]);
  shape.setFromPoints(curve.getPoints(48));
  return shape;
}

/** The wing's pattern, drawn on a canvas in the same frame as the outline. */
function wingTexture(fore: THREE.Shape, hind: THREE.Shape) {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  // Both wings share one texture: the canvas spans x −2.2..1.2, y 0..3.2 (cm).
  const X0 = -2.2;
  const W = 3.4;
  const H = 3.4;
  const px = (x: number, y: number): [number, number] => [((x - X0) / W) * S, S - (y / H) * S];
  const path = (sh: THREE.Shape) => {
    g.beginPath();
    sh.getPoints(64).forEach((p, i) => {
      const [a, b] = px(p.x, p.y);
      if (i) g.lineTo(a, b);
      else g.moveTo(a, b);
    });
    g.closePath();
  };
  const vein = "rgba(43,27,16,1)";
  for (const [sh, root, tips] of [
    [
      fore,
      [0.05, 0.1],
      [
        [0.95, 2.6],
        [0.55, 3.0],
        [0.1, 2.95],
        [-0.35, 2.5],
        [-0.55, 1.7],
        [-0.5, 0.9],
      ],
    ],
    [
      hind,
      [-0.3, 0.1],
      [
        [-0.7, 1.4],
        [-1.3, 1.8],
        [-1.85, 1.6],
        [-1.95, 1.0],
        [-1.6, 0.4],
      ],
    ],
  ] as [THREE.Shape, number[], number[][]][]) {
    // The clear pane: almost no colour, a faint alpha so the glass layer knows where it is.
    path(sh);
    g.fillStyle = "rgba(240,244,240,0.12)";
    g.fill();
    g.save();
    path(sh);
    g.clip();
    // Veins from the root out to the edge, and one cross-vein closing the cell.
    g.strokeStyle = vein;
    g.lineWidth = S * 0.012;
    for (const t of tips) {
      g.beginPath();
      g.moveTo(...px(root[0], root[1]));
      g.lineTo(...px(t[0], t[1]));
      g.stroke();
    }
    if (sh === fore) {
      // The dark bar across the end of the cell, and the white marks beyond it near the tip.
      g.lineWidth = S * 0.04;
      g.beginPath();
      g.moveTo(...px(0.75, 1.95));
      g.lineTo(...px(-0.4, 1.75));
      g.stroke();
      g.fillStyle = "rgba(245,242,232,1)";
      for (const [x, y, r] of [
        [0.55, 2.45, 0.2],
        [0.15, 2.55, 0.18],
        [-0.2, 2.35, 0.15],
      ]) {
        g.beginPath();
        g.ellipse(...px(x, y), (r / W) * S, ((r * 0.7) / H) * S, 0.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    // The border: dark brown, with an orange tint just inside it on the outer edge.
    path(sh);
    g.strokeStyle = "rgba(196,98,38,1)";
    g.lineWidth = S * 0.075;
    g.stroke();
    path(sh);
    g.strokeStyle = vein;
    g.lineWidth = S * 0.05;
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, X0, W, H };
}

/** UVs in the texture's frame (the ShapeGeometry's own UVs are raw shape coordinates). */
function remapUV(g: THREE.BufferGeometry, X0: number, W: number, H: number) {
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) - X0) / W;
    uv[i * 2 + 1] = p.getY(i) / H;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

type Fly = {
  root: THREE.Group;
  left: THREE.Group;
  right: THREE.Group;
  // flight state
  state: "rest" | "fly";
  t: number; // time left in this state
  from: THREE.Vector3;
  to: THREE.Vector3;
  c1: THREE.Vector3;
  c2: THREE.Vector3;
  dur: number;
  perch: number;
  normal: THREE.Vector3;
  heading: number;
  seed: number;
};

export function buildGlasswings(scene: THREE.Scene, opts: GlasswingOpts) {
  const rand = rng(707);
  const fore = outline(FORE);
  const hind = outline(HIND);
  const { tex, X0, W, H } = wingTexture(fore, hind);
  const wingGeo = new THREE.ShapeGeometry([fore, hind], 10);
  remapUV(wingGeo, X0, W, H);
  // Lie the wing in the body's x–z plane (out from the body along +z), cm → m.
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.scale(0.01, 0.01, -0.01);

  const veinMat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  const sun = opts.sunDir.clone().normalize().negate(); // towards the sun
  const glassMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uSun: { value: sun } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){
        vec4 t = texture2D(uMap, vUv);
        if (t.a < 0.05 || t.a > 0.5) discard; // only the clear pane
        vec3 V = normalize(cameraPosition - vP);
        vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
        float spec = pow(max(dot(reflect(-uSun, N), V), 0.0), 60.0);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float a = 0.05 + fres * 0.22 + spec * 0.9;
        gl_FragColor = vec4(mix(vec3(0.85, 0.9, 0.88), vec3(1.0, 0.98, 0.9), spec), a);
      }`,
  });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x24170e, roughness: 0.7 });

  const thorax = new THREE.SphereGeometry(0.0032, 10, 8).scale(1.4, 1, 1);
  const abdomen = new THREE.CapsuleGeometry(0.0018, 0.012, 4, 8)
    .rotateZ(Math.PI / 2)
    .translate(-0.0105, -0.0006, 0);
  const head = new THREE.SphereGeometry(0.0022, 8, 6).translate(0.0052, 0.0004, 0);
  const antenna = (side: number) => {
    const pts = [
      new THREE.Vector3(0.006, 0.001, 0.0008 * side),
      new THREE.Vector3(0.012, 0.005, 0.003 * side),
      new THREE.Vector3(0.018, 0.008, 0.0055 * side),
    ];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.00025, 4);
  };

  const flies: Fly[] = [];
  const N = opts.lite ? 10 : 18;
  // Perches: drop rays onto the leaves in the beam, keep the ones that face up.
  const perches: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
  const ray = new THREE.Raycaster();
  for (const o of opts.perchOn) o.updateMatrixWorld(true);
  for (let i = 0; i < 900 && perches.length < N * 3; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.36;
    const from = opts.center.clone().add(new THREE.Vector3(Math.cos(a) * r, 3, Math.sin(a) * r));
    ray.set(from, new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(opts.perchOn, true)[0];
    if (!hit || !hit.face || hit.point.y < 0.15) continue;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.y < 0) n.negate();
    if (n.y < 0.55) continue;
    if (perches.some((q) => q.p.distanceTo(hit.point) < 0.042)) continue;
    perches.push({ p: hit.point.clone(), n });
  }
  // Without leaves to land on (should not happen), they settle on the air at leaf height.
  while (perches.length < N + 2) {
    const a = rand() * Math.PI * 2;
    perches.push({
      p: opts.center
        .clone()
        .add(new THREE.Vector3(Math.cos(a) * 0.3, 0.35 + rand() * 0.3, Math.sin(a) * 0.3)),
      n: new THREE.Vector3(0, 1, 0),
    });
  }
  // They crowd onto a few leaves, as such gatherings do: the perches closest to the best one.
  {
    const around = (q: { p: THREE.Vector3 }) =>
      perches
        .map((o) => o.p.distanceTo(q.p))
        .sort((a, b) => a - b)
        .slice(0, N)
        .reduce((a, b) => a + b, 0);
    const best = perches.reduce((a, b) => (around(b) < around(a) ? b : a));
    perches.sort((a, b) => a.p.distanceTo(best.p) - b.p.distanceTo(best.p)).splice(N + 3);
  }
  const taken = new Set<number>();
  /** The perches in the middle of the shot, once the lens has its place: the first few keep to them. */
  let front: number[] = [];
  const FRONT = 3;
  const freePerch = (fly = Infinity) => {
    if (fly < FRONT && front.length) {
      const open = front.filter((i) => !taken.has(i));
      if (open.length) return open[Math.floor(rand() * open.length)];
    }
    for (let k = 0; k < 20; k++) {
      const i = Math.floor(rand() * perches.length);
      if (!taken.has(i)) return i;
    }
    return Math.floor(rand() * perches.length);
  };

  for (let i = 0; i < N; i++) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    for (const g of [thorax, abdomen, head, antenna(1), antenna(-1)])
      body.add(new THREE.Mesh(g, bodyMat));
    root.add(body);
    const mk = (side: number) => {
      const w = new THREE.Group();
      const v = new THREE.Mesh(wingGeo, veinMat);
      const gl = new THREE.Mesh(wingGeo, glassMat);
      gl.renderOrder = 4;
      if (side < 0) {
        v.scale.z = -1;
        gl.scale.z = -1;
      }
      w.add(v, gl);
      root.add(w);
      return w;
    };
    const left = mk(1);
    const right = mk(-1);
    root.traverse((o) => {
      (o as THREE.Mesh).castShadow = false;
      o.frustumCulled = false;
    });
    const perch = freePerch();
    taken.add(perch);
    const half = i % 2 === 0; // half of them start in the air, so the gathering is moving from the first frame
    const f: Fly = {
      root,
      left,
      right,
      state: half ? "fly" : "rest",
      t: half ? 1 + rand() * 4 : 0.5 + rand() * 5,
      from: perches[perch].p.clone(),
      to: perches[perch].p.clone(),
      c1: new THREE.Vector3(),
      c2: new THREE.Vector3(),
      dur: 1,
      perch,
      normal: perches[perch].n.clone(),
      heading: rand() * Math.PI * 2,
      seed: rand() * 100,
    };
    if (half) plan(f, true);
    root.userData.keep = true;
    scene.add(root);
    flies.push(f);
  }

  /** A new flight: from where it is to a free leaf, wandering up through the beam on the way. */
  function plan(f: Fly, fromAir = false) {
    taken.delete(f.perch);
    const next = freePerch(flies.indexOf(f));
    taken.add(next);
    f.from.copy(
      fromAir
        ? opts.center
            .clone()
            .add(new THREE.Vector3((rand() - 0.5) * 0.8, 0.4 + rand() * 0.5, (rand() - 0.5) * 0.8))
        : f.to,
    );
    f.to.copy(perches[next].p);
    f.normal.copy(perches[next].n);
    f.perch = next;
    // They stay in the light: short, looping hops up through the shaft and down to another leaf.
    const up = 0.15 + rand() * 0.45;
    f.c1.copy(f.from).add(new THREE.Vector3((rand() - 0.5) * 0.4, up * 0.7, (rand() - 0.5) * 0.4));
    f.c2.copy(f.to).add(new THREE.Vector3((rand() - 0.5) * 0.4, up * 0.6, (rand() - 0.5) * 0.4));
    f.dur = f.t = 1.8 + rand() * 2.4;
    f.state = "fly";
  }

  const bez = (f: Fly, s: number, out: THREE.Vector3) => {
    const a = 1 - s;
    return out
      .copy(f.from)
      .multiplyScalar(a * a * a)
      .addScaledVector(f.c1, 3 * a * a * s)
      .addScaledVector(f.c2, 3 * a * s * s)
      .addScaledVector(f.to, s * s * s);
  };
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();

  /** Where the lens stands, and the way a butterfly turns to show it the flat of its wings. */
  const watcher = new THREE.Vector3();
  const sideOn = (f: Fly, k: number) => {
    const d = p.copy(watcher).sub(f.to);
    return Math.atan2(-d.z, d.x) + (k % 2 ? 1 : -1) * (1.15 + 0.35 * Math.sin(f.seed));
  };

  function update(dt: number, time: number) {
    for (const [k, f] of flies.entries()) {
      const watched = k < FRONT && front.length > 0;
      f.t -= dt;
      let wing: number;
      if (f.state === "rest") {
        if (f.t <= 0) plan(f);
        // Settled, wings closed above the back; now and then they part a little and close again.
        p.copy(f.to);
        const breathe = Math.max(0, Math.sin(time * 0.9 + f.seed)) ** 6;
        // (Those in front of the lens bask, wings half open, moving slowly.)
        wing = watched ? 0.78 + 0.3 * Math.sin(time * 0.7 + f.seed) : 1.45 - breathe * 0.5;
        qa.setFromUnitVectors(up, f.normal);
        qb.setFromAxisAngle(up, f.heading);
        f.root.quaternion.copy(qa).multiply(qb);
        f.root.position.copy(p).addScaledVector(f.normal, 0.004);
      } else {
        const s = 1 - Math.max(0, f.t) / f.dur;
        if (f.t <= 0) {
          f.state = "rest";
          f.t = (watched ? 7 : 3) + rand() * 8;
          f.heading = watched ? sideOn(f, k) : rand() * Math.PI * 2;
        }
        bez(f, s, p);
        bez(f, Math.min(1, s + 0.02), q);
        // Fluttering, bouncy flight: beats in bursts, the body lifting a little on each downstroke.
        const t = time + f.seed;
        const beat = t * Math.PI * 2 * 9;
        const gliding = Math.sin(t * 2.1) > 0.75;
        wing = gliding ? 0.15 : 0.55 + Math.sin(beat) * 0.95;
        p.y += gliding ? 0 : Math.max(0, -Math.cos(beat)) * 0.006;
        p.x += Math.sin(t * 3.7) * 0.012;
        p.z += Math.cos(t * 3.1) * 0.012;
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        if (dx * dx + dz * dz > 1e-8) f.heading = Math.atan2(-dz, dx);
        // Land facing the leaf's slope over the last part of the flight.
        const land = Math.max(0, (s - 0.85) / 0.15);
        qa.setFromUnitVectors(up, f.normal);
        qb.setFromAxisAngle(up, f.heading);
        f.root.quaternion.identity().slerp(qa, land).multiply(qb);
        f.root.position.copy(p);
      }
      // (The first wing lies along −z, its mirror along +z: each lifts by turning the other way.)
      f.left.rotation.x = wing;
      f.right.rotation.x = -wing;
    }
  }

  /** The middle of the leaves they settle on that are nearest to a lens at `eye`. */
  const heart = (eye: THREE.Vector3) => {
    const near = [...perches].sort((a, b) => a.p.distanceTo(eye) - b.p.distanceTo(eye)).slice(0, 9);
    return near.reduce((s, q) => s.add(q.p), new THREE.Vector3()).divideScalar(near.length);
  };
  /**
   * Bring the first few to leaves near `at` that every one of `eyes` can see, and keep them there: the
   * lens is looking. Gives the middle of those places, and the first of them.
   */
  const gather = (at: THREE.Vector3, eyes: THREE.Vector3[]) => {
    const to = new THREE.Vector3();
    const inView = (q: { p: THREE.Vector3; n: THREE.Vector3 }) =>
      eyes.every((eye) => {
        to.copy(q.p).addScaledVector(q.n, 0.012).sub(eye);
        ray.far = to.length() - 0.004;
        ray.set(eye, to.normalize());
        return !ray.intersectObjects(opts.perchOn, true).length;
      });
    front = perches
      .map((q, i) => ({ i, q, d: q.p.distanceTo(at) }))
      .sort((a, b) => a.d - b.d)
      .filter(({ q }) => inView(q))
      .slice(0, FRONT + 1)
      .map((c) => c.i);
    ray.far = Infinity;
    if (!front.length) return { middle: at, first: at };
    watcher.copy(eyes[0]);
    flies.slice(0, FRONT).forEach((f, k) => {
      taken.delete(f.perch);
      f.perch = front[k] ?? freePerch();
      taken.add(f.perch);
      f.to.copy(perches[f.perch].p);
      f.normal.copy(perches[f.perch].n);
      f.state = "rest";
      // (The first one basks and stays: a narrow screen has room for one.)
      f.t = k ? 5 + k * 5 : Infinity;
      f.heading = sideOn(f, k);
    });
    const middle = front
      .reduce((sum, i) => sum.add(perches[i].p), new THREE.Vector3())
      .divideScalar(front.length);
    return { middle, first: perches[front[0]].p.clone() };
  };
  return { update, heart, gather };
}

/**
 * The shaft of sun the glasswings gather in: a soft glowing column along the sunlight (brightest
 * where you look through its middle, fading at its edges and up into the canopy), a spotlight down it
 * so the leaves and wings inside are lit, and dust motes drifting in it.
 */
export function buildBeam(
  scene: THREE.Scene,
  at: THREE.Vector3,
  sunFrom: THREE.Vector3,
  lite: boolean,
) {
  const L = 16;
  const geo = new THREE.CylinderGeometry(0.5, 0.62, L, 28, 1, true);
  geo.translate(0, L / 2, 0); // foot at the origin, up the column along +y
  const uniforms = { uTime: { value: 0 }, uStrength: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform float uStrength; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){
        vec3 V = normalize(cameraPosition - vP);
        float face = abs(dot(normalize(vN), V));
        float a = pow(face, 2.0);
        a *= smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        a *= 0.8 + 0.2 * sin(vUv.x * 37.0 + uTime * 0.15) * sin(vUv.x * 13.0 - uTime * 0.1);
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.76) * a * 0.09 * uStrength, 1.0);
      }`,
  });
  const column = new THREE.Mesh(geo, mat);
  column.position.copy(at);
  column.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunFrom.clone().normalize());
  column.renderOrder = 5;
  column.frustumCulled = false;
  column.userData.keep = true;
  scene.add(column);

  const spot = new THREE.SpotLight(0xfff0d0, 3.2, 0, Math.atan(0.8 / 12), 0.5, 0);
  spot.position.copy(at).addScaledVector(sunFrom, 12);
  spot.target.position.copy(at);
  spot.userData.keep = true;
  scene.add(spot, spot.target);

  // Dust in the light.
  const n = lite ? 160 : 320;
  const rand = rng(708);
  const p = new Float32Array(n * 3);
  const sd = new Float32Array(n);
  const side = new THREE.Vector3(1, 0, 0);
  if (Math.abs(sunFrom.x) > 0.9) side.set(0, 0, 1);
  const u = new THREE.Vector3().crossVectors(sunFrom, side).normalize();
  const v = new THREE.Vector3().crossVectors(sunFrom, u).normalize();
  for (let i = 0; i < n; i++) {
    const h = Math.pow(rand(), 1.5) * 3.2;
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (0.5 + h * 0.01);
    const q = at
      .clone()
      .addScaledVector(sunFrom, h / Math.max(0.3, sunFrom.y))
      .addScaledVector(u, Math.cos(a) * r)
      .addScaledVector(v, Math.sin(a) * r);
    q.toArray(p, i * 3);
    sd[i] = rand() * 100;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(p, 3));
  dg.setAttribute("aSeed", new THREE.BufferAttribute(sd, 1));
  const dust = new THREE.Points(
    dg,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; attribute float aSeed; varying float vA;
        void main(){
          vec3 q = position + vec3(sin(uTime * 0.13 + aSeed) * 0.12, sin(uTime * 0.09 + aSeed * 1.7) * 0.15, cos(uTime * 0.11 + aSeed * 0.6) * 0.12);
          vec4 mv = modelViewMatrix * vec4(q, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = max(0.3, -mv.z);
          gl_PointSize = clamp(9.0 / d, 1.0, 6.0);
          vA = (0.5 + 0.5 * sin(uTime * 0.7 + aSeed * 3.0)) * clamp(1.5 / d, 0.0, 1.0);
        }`,
      fragmentShader: `uniform float uStrength; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 18.0) * vA * 0.55 * uStrength;
          if (a < 0.003) discard; gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * a, 1.0); }`,
    }),
  );
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  dust.userData.keep = true;
  scene.add(dust);

  return {
    update(time: number) {
      uniforms.uTime.value = time;
    },
    /** 1 by day; the shaft and its light go as the sun does. */
    setStrength(k: number) {
      uniforms.uStrength.value = k;
      spot.intensity = 6 * k;
    },
  };
}
