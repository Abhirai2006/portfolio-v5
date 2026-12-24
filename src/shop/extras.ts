/**
 * What makes it a shop (V96): the round stand with its ring of light, paper lanterns, a claw machine full of
 * plush toys, and a wall of merch. Every print on the merch is this site's own lettering.
 */
import * as THREE from "three";
import { rng } from "@/forest/physics";
import { SHOP, STAND } from "./layout";
import { Joiner, lettering, SIGNS } from "./room";

const std = (color: number, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...more });
const glow = (color: number, k: number) => {
  const m = new THREE.MeshBasicMaterial({ color });
  m.color.multiplyScalar(k);
  return m;
};
const add = (
  to: THREE.Object3D,
  g: THREE.BufferGeometry,
  m: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = cast;
  o.receiveShadow = true;
  to.add(o);
  return o;
};
/** Point a plane's picture at one cover of the sheet (ten across, six down). */
function print(g: THREE.BufferGeometry, i: number, crop = [0, 0, 1, 1]) {
  const uv = g.getAttribute("uv");
  const c = i % 10;
  const r = Math.floor(i / 10);
  for (let k = 0; k < uv.count; k++) {
    const u = crop[0] + uv.getX(k) * (crop[2] - crop[0]);
    const v = crop[1] + uv.getY(k) * (crop[3] - crop[1]);
    uv.setXY(k, (c + u) / 10, 1 - (r + 1 - v) / 6);
  }
  return g;
}

export function buildStand(scene: THREE.Scene) {
  const root = new THREE.Group();
  const { r, h } = STAND;
  const black = std(0x0d0e12, 0.22);
  const ring = glow(0xffc27a, 2.4);
  const cool = glow(0x4fd0ff, 2.0);
  add(root, new THREE.CylinderGeometry(r, r + 0.03, h - 0.05, 96), black, 0, (h - 0.05) / 2, 0);
  add(
    root,
    new THREE.CylinderGeometry(r - 0.03, r - 0.03, 0.05, 96),
    std(0x24262d, 0.3),
    0,
    h - 0.025,
    0,
  );
  add(
    root,
    new THREE.TorusGeometry(r - 0.005, 0.009, 10, 120).rotateX(Math.PI / 2),
    ring,
    0,
    h - 0.048,
    0,
    false,
  );
  add(
    root,
    new THREE.TorusGeometry(r + 0.035, 0.008, 10, 120).rotateX(Math.PI / 2),
    cool,
    0,
    0.02,
    0,
    false,
  );
  // A ring of light hung over it on three wires.
  add(
    root,
    new THREE.TorusGeometry(0.92, 0.022, 12, 128).rotateX(Math.PI / 2),
    glow(0xfff1dc, 3.0),
    0,
    2.94,
    0,
    false,
  );
  add(
    root,
    new THREE.TorusGeometry(0.92, 0.034, 12, 128).rotateX(Math.PI / 2),
    black,
    0,
    2.975,
    0,
    false,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    add(
      root,
      new THREE.CylinderGeometry(0.003, 0.003, 0.34, 6),
      black,
      Math.cos(a) * 0.92,
      3.14,
      Math.sin(a) * 0.92,
      false,
    );
  }
  root.position.set(STAND.x, 0, STAND.z);
  scene.add(root);
}

/** Paper lanterns, strung across the room. */
export function buildLanterns(scene: THREE.Scene) {
  const pts: THREE.Vector2[] = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const body = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - 1), 2.6)));
    pts.push(
      new THREE.Vector2(
        0.045 + 0.105 * body + 0.0028 * Math.cos(t * Math.PI * 2 * 13),
        (t - 0.5) * 0.36,
      ),
    );
  }
  const g = new THREE.LatheGeometry(pts, 36);
  const paper = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(0xff8a3c) } },
    vertexShader:
      "varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader:
      "varying vec3 vN; varying vec3 vV; varying float vY; uniform vec3 uCol; void main(){ float f = max(dot(normalize(vN), vV), 0.0); float heart = exp(-vY * vY * 60.0) * pow(f, 1.6); float rib = 0.86 + 0.14 * cos(vY / 0.36 * 81.7); gl_FragColor = vec4((uCol * (0.30 + 0.75 * f) + vec3(1.0, 0.62, 0.25) * heart * 0.95) * rib, 1.0); }",
  });
  const at: [number, number][] = [];
  for (const z of [-1.9, -3.3, -6.6, -8.4, -9.9])
    for (const x of [-1.6, -0.55, 0.55, 1.6]) at.push([x, z]);
  const lamps = new THREE.InstancedMesh(g, paper, at.length);
  const caps = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.4, 20, 1, false),
    std(0x15120f, 0.5),
    at.length,
  );
  const m = new THREE.Matrix4();
  const y = (x: number) => 2.78 - 0.13 * (1 - (x / 2.4) ** 2);
  at.forEach(([x, z], i) => {
    lamps.setMatrixAt(i, m.makeTranslation(x, y(x), z));
    caps.setMatrixAt(i, m.makeTranslation(x, y(x), z));
  });
  scene.add(lamps, caps);
  const wire = new THREE.LineBasicMaterial({ color: 0x0c0c0e });
  for (const z of [-1.9, -3.3, -6.6, -8.4, -9.9]) {
    const line = Array.from({ length: 25 }, (_, i) => {
      const x = -SHOP.half + (i / 24) * SHOP.half * 2;
      return new THREE.Vector3(x, 3.0 - 0.13 * (1 - (x / 2.4) ** 2) + 0.0 * x, z);
    });
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), wire));
  }
}

/** A T-shirt laid flat on its hanger: front and back sheets, with folds. */
function shirt() {
  const s = new THREE.Shape();
  s.moveTo(-0.235, -0.34);
  s.lineTo(-0.225, 0.13);
  s.lineTo(-0.36, 0.02);
  s.lineTo(-0.445, 0.13);
  s.lineTo(-0.27, 0.31);
  s.quadraticCurveTo(-0.17, 0.355, -0.095, 0.365);
  s.quadraticCurveTo(0, 0.275, 0.095, 0.365);
  s.quadraticCurveTo(0.17, 0.355, 0.27, 0.31);
  s.lineTo(0.445, 0.13);
  s.lineTo(0.36, 0.02);
  s.lineTo(0.225, 0.13);
  s.lineTo(0.235, -0.34);
  s.quadraticCurveTo(0, -0.36, -0.235, -0.34);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.014,
    bevelSegments: 3,
    curveSegments: 14,
  });
  return g;
}

export function buildMerch(
  scene: THREE.Scene,
  o: {
    signs: THREE.Texture;
    /** The shop's own drawn covers, for its shirts, mugs and badges; and the real ones, for the posters. */
    covers: THREE.Texture;
    posters: THREE.Texture;
    lite: boolean;
  },
) {
  const wallX = SHOP.half;
  const z0 = -8.05; // the middle of the merch
  const j = new Joiner();
  const wood = std(0x6b4228, 0.55);
  const black = std(0x15161a, 0.4, { metalness: 0.5 });
  const pale = std(0xe7dfd0, 0.8);
  const strip = glow(0xfff0d8, 2.6);
  // The board behind it all.
  j.box(std(0x7c2f2a, 0.9), 0.03, 2.62, 3.7, wallX - 0.02, 1.42, z0);
  const wall = new THREE.Group();
  wall.position.set(wallX - 0.05, 0, z0);
  wall.rotation.y = -Math.PI / 2; // from here on: x runs along the wall (right is away from the street), z comes out of it
  scene.add(wall);
  const cloth = (c: number) => std(c, 0.95);
  const art = std(0xffffff, 0.7, { map: o.covers });
  const real = std(0xffffff, 0.55, { map: o.posters });

  // Shirts on a rail.
  const g = shirt();
  const shirts: [number, number][] = [
    [0x17181c, 0],
    [0xf0ebdf, 11],
    [0x223a63, 2],
    [0xd99a2b, 40],
    [0x7d1f28, 54],
  ];
  const bar = add(
    wall,
    new THREE.CylinderGeometry(0.012, 0.012, 3.35, 12).rotateZ(Math.PI / 2),
    black,
    0,
    2.33,
    0.13,
  );
  bar.castShadow = true;
  shirts.forEach(([c, art0], i) => {
    const x = (i - 2) * 0.655;
    const out = i % 2 ? 0.055 : 0; // every other one hangs a little nearer, so the sleeves clear
    add(wall, g, cloth(c), x, 1.86, 0.1 + out);
    const chest = print(new THREE.PlaneGeometry(0.235, 0.3), art0, [0.0, 0.1, 1, 1]);
    add(wall, chest, art, x, 1.86, 0.1465 + out, false);
    const hook = add(
      wall,
      new THREE.TorusGeometry(0.03, 0.004, 8, 20, Math.PI * 1.4),
      black,
      x,
      2.305,
      0.13,
    );
    hook.rotation.z = -0.4;
    add(wall, new THREE.CylinderGeometry(0.004, 0.004, 0.07, 6), black, x, 2.25, 0.13);
  });
  // Posters above, in thin frames.
  [0, 6, 53, 9, 4].forEach((c, i) => {
    const x = (i - 2) * 0.655;
    add(wall, new THREE.BoxGeometry(0.43, 0.6, 0.02), black, x, 2.72 + 0.02, 0.012);
    add(wall, print(new THREE.PlaneGeometry(0.4, 0.57), c), real, x, 2.74, 0.024, false);
  });

  // Two shelves: mugs, then the plush toys.
  for (const [y, d] of [
    [1.2, 0.26],
    [0.72, 0.4],
  ]) {
    add(wall, new THREE.BoxGeometry(3.5, 0.025, d), wood, 0, y - 0.0125, d / 2);
    add(wall, new THREE.BoxGeometry(3.46, 0.01, 0.012), strip, 0, y - 0.032, d - 0.02, false);
  }
  const cup = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.036, 0],
      [0.041, 0.005],
      [0.042, 0.095],
      [0.039, 0.096],
      [0.038, 0.01],
      [0, 0.008],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    40,
  );
  const ear = new THREE.TorusGeometry(0.026, 0.0058, 10, 24, Math.PI).rotateZ(-Math.PI / 2);
  const mugs = [0xf2ede2, 0x1c1d22, 0xc8372d, 0x264b7a, 0xf3c64f, 0x1f3d2b];
  const r = rng(9);
  for (let i = 0; i < 15; i++) {
    const m = new THREE.Group();
    const mat = std(mugs[i % mugs.length], 0.22);
    add(m, cup, mat, 0, 0, 0);
    add(m, ear, mat, 0.041, 0.05, 0);
    const wrap = print(
      new THREE.CylinderGeometry(0.0428, 0.0428, 0.07, 24, 1, true, -0.75, 1.5),
      (i * 7 + 3) % 60,
      [0.05, 0.42, 0.95, 0.95],
    );
    add(m, wrap, art, 0, 0.05, 0, false);
    m.position.set((i - 7) * 0.222, 1.2, 0.13 + (r() - 0.5) * 0.02);
    m.rotation.y = 0.5 * (r() - 0.5);
    m.scale.setScalar(1.25);
    wall.add(m);
  }
  // Badges on a cork board, at the far end; tote bags below the plush.
  const pin = new THREE.SphereGeometry(0.06, 24, 10, 0, Math.PI * 2, 0, 0.72).rotateX(Math.PI / 2);
  for (let i = 0; i < 30; i++) {
    const p = pin.clone();
    const pos = p.getAttribute("position");
    const uv = p.getAttribute("uv");
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, pos.getX(k) / 0.08 + 0.5, pos.getY(k) / 0.08 + 0.5);
    print(p, (i * 11 + 4) % 60, [0.05, 0.4, 0.95, 1]);
    const b = add(
      wall,
      p,
      std(0xffffff, 0.18, { map: o.covers }),
      ((i % 15) - 7) * 0.112,
      1.44 + 0.095 * Math.floor(i / 15) - 0.055,
      -0.03,
    );
    b.scale.setScalar(0.85);
  }
  // The bin of posters, rolled.
  const bin = new THREE.Group();
  add(
    bin,
    new THREE.CylinderGeometry(0.2, 0.17, 0.46, 32, 1, true),
    std(0x2b4a4a, 0.6, { side: THREE.DoubleSide }),
    0,
    0.23,
    0,
  );
  for (let i = 0; i < 13; i++) {
    const a = r() * 6.28;
    const d = 0.13 * Math.sqrt(r());
    const roll = add(
      bin,
      new THREE.CylinderGeometry(0.024, 0.024, 0.72, 16),
      i % 3 ? pale : std(mugs[i % 6], 0.7),
      Math.cos(a) * d,
      0.42 + r() * 0.1,
      Math.sin(a) * d,
    );
    roll.rotation.set((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3);
  }
  bin.position.set(-1.62, 0, 0.72);
  wall.add(bin);
  // Boxed figures, stacked: you do not know which one you get.
  const crate = new THREE.BoxGeometry(0.17, 0.23, 0.13);
  for (let i = 0; i < 15; i++) {
    const row = i < 6 ? 0 : i < 11 ? 1 : 2;
    const first = [0, 6, 11][row];
    const n = 6 - row;
    const f = add(
      wall,
      crate,
      std(mugs[(row + i) % 6], 0.45),
      1.2 + (i - first - (n - 1) / 2) * 0.178,
      0.115 + row * 0.231,
      0.62,
    );
    f.rotation.y = (r() - 0.5) * 0.09;
    const face = add(
      f,
      print(new THREE.PlaneGeometry(0.15, 0.205), (i * 13 + 8) % 60),
      art,
      0,
      0,
      0.0665,
      false,
    );
    face.receiveShadow = true;
  }
  j.build(scene);
  const goods = lettering(o.signs, SIGNS.goods, 0.86, 0xffb03a, 2.0);
  goods.position.set(-1.35, 2.98, 0.32);
  goods.renderOrder = 6;
  goods.position.y = 3.08;
  goods.scale.setScalar(0.7);
  wall.add(goods);
  return { wall };
}

/** Many copies of one small thing, drawn in a single go. */
export function scatter(thing: THREE.Object3D, at: THREE.Matrix4[], to: THREE.Object3D) {
  thing.updateMatrixWorld(true);
  const m = new THREE.Matrix4();
  thing.traverse((o) => {
    const one = o as THREE.Mesh;
    if (!one.isMesh || !one.visible) return;
    const many = new THREE.InstancedMesh(one.geometry, one.material, at.length);
    at.forEach((a, i) => many.setMatrixAt(i, m.multiplyMatrices(a, one.matrixWorld)));
    many.receiveShadow = true;
    to.add(many);
  });
}

/** The claw machine: lit from inside, with a heap of plush toys and a claw that goes back and forth. */
export function buildClaw(scene: THREE.Scene, signs: THREE.Texture) {
  const root = new THREE.Group();
  const W = 1.0;
  const D = 0.92;
  const shell = std(0xf4709b, 0.3);
  const white = std(0xf3eee6, 0.35);
  const dark = std(0x15161a, 0.35, { metalness: 0.6 });
  const strip = glow(0xffe3f0, 2.7);
  add(root, new THREE.BoxGeometry(W, 0.78, D), shell, 0, 0.39, 0);
  add(root, new THREE.BoxGeometry(W + 0.03, 0.05, D + 0.03), white, 0, 0.8, 0);
  add(root, new THREE.BoxGeometry(W, 0.3, D), shell, 0, 2.1, 0);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      add(
        root,
        new THREE.BoxGeometry(0.045, 1.16, 0.045),
        white,
        x * (W / 2 - 0.0225),
        1.38,
        z * (D / 2 - 0.0225),
      );
  add(
    root,
    new THREE.BoxGeometry(W - 0.06, 1.14, 0.02),
    std(0x8fd3ea, 0.6),
    0,
    1.38,
    -D / 2 + 0.02,
  );
  for (const x of [-1, 1])
    add(
      root,
      new THREE.BoxGeometry(0.014, 1.12, 0.014),
      strip,
      x * (W / 2 - 0.052),
      1.38,
      D / 2 - 0.03,
      false,
    );
  add(root, new THREE.BoxGeometry(W - 0.12, 0.014, 0.03), strip, 0, 1.94, D / 2 - 0.06, false);
  const pane = std(0xdff2f8, 0.05, { transparent: true, opacity: 0.1, depthWrite: false });
  const front = add(
    root,
    new THREE.PlaneGeometry(W - 0.09, 1.12),
    pane,
    0,
    1.38,
    D / 2 - 0.01,
    false,
  );
  front.renderOrder = 8;
  for (const s of [-1, 1]) {
    const side = add(
      root,
      new THREE.PlaneGeometry(D - 0.09, 1.12).rotateY((s * Math.PI) / 2),
      pane,
      s * (W / 2 - 0.01),
      1.38,
      0,
      false,
    );
    side.renderOrder = 8;
  }
  // The desk with its stick and button, and the hatch the prize falls into.
  const desk = add(root, new THREE.BoxGeometry(W - 0.1, 0.05, 0.24), white, 0, 0.83, D / 2 + 0.08);
  desk.rotation.x = 0.16;
  add(root, new THREE.CylinderGeometry(0.008, 0.008, 0.09, 10), dark, -0.2, 0.89, D / 2 + 0.09);
  add(root, new THREE.SphereGeometry(0.024, 20, 14), std(0xd7342c, 0.2), -0.2, 0.945, D / 2 + 0.09);
  add(
    root,
    new THREE.CylinderGeometry(0.035, 0.038, 0.026, 24),
    glow(0xffd23e, 1.3),
    0.08,
    0.872,
    D / 2 + 0.09,
  );
  add(root, new THREE.BoxGeometry(0.34, 0.3, 0.02), dark, 0.24, 0.32, D / 2 + 0.002);
  add(root, new THREE.BoxGeometry(0.38, 0.34, 0.012), white, 0.24, 0.32, D / 2);
  const word = lettering(signs, SIGNS.plush, 0.86, 0xffffff, 1.7);
  word.position.set(0, 2.1, D / 2 + 0.006);
  word.renderOrder = 6;
  root.add(word);
  // The claw.
  const claw = new THREE.Group();
  add(claw, new THREE.CylinderGeometry(0.004, 0.004, 0.36, 6), dark, 0, 0.23, 0);
  add(claw, new THREE.CylinderGeometry(0.045, 0.055, 0.07, 24), dark, 0, 0.03, 0);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    const a = add(
      arm,
      new THREE.CapsuleGeometry(0.007, 0.09, 4, 8),
      std(0xc9ced4, 0.25, { metalness: 0.9 }),
      0.062,
      -0.04,
      0,
    );
    a.rotation.z = 0.55;
    const b = add(
      arm,
      new THREE.CapsuleGeometry(0.006, 0.06, 4, 8),
      a.material as THREE.Material,
      0.066,
      -0.115,
      0,
    );
    b.rotation.z = -0.6;
    arm.rotation.y = (i / 3) * Math.PI * 2;
    claw.add(arm);
  }
  root.add(claw);
  const rail = add(root, new THREE.BoxGeometry(W - 0.08, 0.02, 0.03), dark, 0, 1.92, 0);
  root.position.set(-2.4, 0, -9.72);
  root.rotation.y = 0.3;
  scene.add(root);
  const light = new THREE.PointLight(0xffd8ea, 2.4, 2.4, 1.6);
  light.position.set(0, 1.8, 0.1);
  root.add(light);
  return {
    root,
    /** Put toys on the heap. */
    fill(kinds: THREE.Object3D[]) {
      const r = rng(5);
      const at = kinds.map((): THREE.Matrix4[] => []);
      const e = new THREE.Euler();
      for (let i = 0; i < 22 && kinds.length; i++) {
        const layer = i < 12 ? 0 : i < 19 ? 1 : 2;
        const pos = new THREE.Vector3(
          (r() - 0.5) * (0.74 - layer * 0.16),
          0.84 + layer * 0.125,
          (r() - 0.5) * (0.62 - layer * 0.16),
        );
        e.set((r() - 0.5) * 1.5, r() * 6.28, (r() - 0.5) * 1.5);
        at[i % kinds.length].push(
          new THREE.Matrix4().compose(
            pos,
            new THREE.Quaternion().setFromEuler(e),
            new THREE.Vector3(0.2, 0.2, 0.2),
          ),
        );
      }
      kinds.forEach((k, i) => scatter(k, at[i], root));
    },
    update(t: number) {
      const x = 0.27 * Math.sin(t * 0.42);
      claw.position.set(
        x,
        1.55 - 0.1 * Math.max(0, Math.sin(t * 0.42 * 2 + 1)),
        0.12 * Math.sin(t * 0.31),
      );
      rail.position.z = claw.position.z;
    },
  };
}
