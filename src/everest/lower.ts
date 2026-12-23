/** The lower places of the climb (V85): the forest's edge, the stupa at night, the geese, the pass. */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { parts } from "@/reef/garden";
import { air } from "./thinair";
import { buildPlot, fbm, noise, ss, type Plot, type Shape } from "./plot";
import { flames, growGrass, hangFlags, strewStones } from "./props";
import { plantFirs } from "./trees";
import { growCoat } from "./fur";
import { buildYaks } from "./yaks";
import { buildLeopard } from "./cat";
import { thinned } from "@/forest/economy";

const STRAW = [0x8a7440, 0x9a8450, 0x75683a, 0x6b6a35, 0x5d6632];
import { buildGeese } from "./geese";

export type Kit = {
  land: (x: number, z: number) => number;
  lite: boolean;
  models: Record<
    "tahr" | "stupa" | "stones" | "boulder" | "rocks" | "goose" | "yak" | "leopard",
    GLTF
  >;
  fir: THREE.Texture;
};
export type Scene = {
  group: THREE.Group;
  update?: (p: number, dt: number, t: number) => void;
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The level direction of a compass bearing, and the one to its right. */
export const compass = (deg: number) => {
  const b = (deg * Math.PI) / 180;
  return { ahead: V(Math.sin(b), 0, -Math.cos(b)), right: V(Math.cos(b), 0, Math.sin(b)) };
};
/** Smooth ground that rolls a little, for places people have trodden. */
const meadow =
  (o: { tall: number; plants: number; tone: number; snow?: number; land: Kit["land"] }): Shape =>
  (x, z) => ({
    y:
      o.land(x, z) * 0.55 +
      (fbm(x * 0.16 + 3, z * 0.16, 3) - 0.45) * o.tall +
      (fbm(x * 1.3, z * 1.3, 3) - 0.45) * 0.09 +
      (noise(x * 7, z * 7) - 0.5) * 0.012,
    snow: (o.snow ?? 0) * ss(0.52, 0.7, fbm(x * 0.3 + 9, z * 0.3, 3)),
    plants: o.plants * (0.65 + 0.7 * fbm(x * 0.22, z * 0.22 + 7, 3)),
    tone: o.tone,
  });
/** Move every height so that the place itself is at 0. */
const level = (s: Shape): Shape => {
  const y0 = s(0, 0, 0).y;
  return (x, z, r) => {
    const q = s(x, z, r);
    return { ...q, y: q.y - y0 * ss(1, 0, r / 40) };
  };
};

function firsAlong(
  plot: Plot,
  bearing: number,
  o: {
    n: number;
    near: number;
    far: number;
    gap: number;
    wide: number;
    tall: [number, number];
    seed: number;
  },
) {
  const { ahead, right } = compass(bearing);
  const r = rng(o.seed);
  const spots: { x: number; z: number; tall: number }[] = [];
  for (let i = 0, t = 0; i < o.n && t < o.n * 20; t++) {
    const d = o.near + (o.far - o.near) * Math.sqrt(r());
    const s = (r() * 2 - 1) * o.wide * (0.35 + d / o.far);
    // An open lane down the middle, for the mountain.
    if (Math.abs(s) < o.gap * (0.5 + d / o.far)) continue;
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    if (Math.hypot(x, z) > plot.R * 0.97) continue;
    if (spots.some((q) => Math.hypot(q.x - x, q.z - z) < 1.6)) continue;
    spots.push({ x, z, tall: o.tall[0] + (o.tall[1] - o.tall[0]) * r() });
    i++;
  }
  return spots;
}

/** 0 and 1: the edge of the forest above Khumjung; a Himalayan tahr on a rise, Ama Dablam behind it. */
export function forestEdge(k: Kit, look: { bearing: number; animal: boolean }): Scene {
  const plot = buildPlot({
    land: k.land,
    R: 90,
    fine: 0.03,
    lite: k.lite,
    shape: level((x, z, r) => {
      const s = meadow({ tall: 2.2, plants: 0.78, tone: 0.32, land: k.land })(x, z, r);
      if (look.animal) s.y += 0.5 * Math.exp(-(r * r) / 5);
      return s;
    }),
    tint: new THREE.Color(0.2, 0.165, 0.125),
  });
  strewStones(plot, k.models.boulder, {
    n: look.animal ? 9 : 20,
    r: [2.6, 26],
    size: [0.4, 1.9],
    seed: 3,
  });
  strewStones(plot, k.models.stones, {
    n: k.lite ? 50 : 110,
    r: [0.7, 16],
    size: [0.14, 0.7],
    seed: 8,
  });
  const { ahead, right } = compass(look.bearing);
  growGrass(plot, {
    n: k.lite ? 3600 : 9000,
    r: [0.3, 26],
    tall: [0.1, 0.4],
    seed: 17,
    dye: STRAW,
  });
  plantFirs(
    plot,
    k.fir,
    look.animal
      ? firsAlong(plot, look.bearing, {
          n: 90,
          near: 14,
          far: 80,
          gap: 7,
          wide: 46,
          tall: [7, 13],
          seed: 12,
        })
      : firsAlong(plot, look.bearing, {
          n: 150,
          near: 16,
          far: 86,
          gap: 9,
          wide: 64,
          tall: [7, 14],
          seed: 21,
        }),
    5,
    k.lite,
  );
  if (!look.animal) return { group: plot.group };

  // The tahr: 1.05 m at the shoulder, standing side-on, its mane stirred by the wind.
  const beast = new THREE.Group();
  const u = { uClock: air.uClock, uTurn: { value: 0 } };
  for (const p of parts(k.models.tahr)) {
    p.geo.computeBoundingBox();
    const b = p.geo.boundingBox!;
    p.geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    const s = 1.42 / (b.max.y - b.min.y);
    p.geo.scale(s, s, s);
    const mat = p.mat.clone();
    mat.metalness = 0;
    mat.roughness = 0.9;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uClock, uTurn; varying vec3 vCoat;",
        )
        .replace(
          "#include <begin_vertex>",
          `vec3 transformed = position; vCoat = position; { float head = smoothstep(0.30, 0.56, position.z) * smoothstep(0.62, 0.95, position.y); float c = cos(uTurn * head), s = sin(uTurn * head); vec2 q = transformed.xz - vec2(0.0, 0.34); transformed.xz = vec2(c * q.x + s * q.y, -s * q.x + c * q.y) + vec2(0.0, 0.34);
  float mane = smoothstep(0.30, 0.5, position.y) * (1.0 - smoothstep(0.75, 1.0, position.y)) * smoothstep(-0.2, 0.25, position.z) * (1.0 - head); transformed.x += mane * 0.012 * sin(uClock * 3.1 + position.y * 9.0 + position.z * 5.0); transformed.z -= mane * 0.014 * (0.5 + 0.5 * sin(uClock * 2.3 + position.y * 12.0));
  float chest = smoothstep(0.45, 0.6, position.y) * (1.0 - smoothstep(0.95, 1.1, position.y)) * (1.0 - head); transformed.x *= 1.0 + 0.012 * chest * sin(uClock * 1.7); }`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCoat;")
        // Long hair catches the light at its edge, and is never a smooth surface.
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n{ vec3 q = vCoat * vec3(260.0, 24.0, 260.0); float h = fract(sin(dot(floor(q), vec3(12.9, 78.2, 37.7))) * 43758.5); diffuseColor.rgb *= 0.84 + 0.3 * h; }",
        )
        .replace(
          "#include <lights_fragment_end>",
          "#include <lights_fragment_end>\n{ float e = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0); reflectedLight.indirectDiffuse *= 1.0 + 1.6 * e; reflectedLight.directDiffuse *= 1.0 + 1.2 * e; }",
        );
    };
    mat.customProgramCacheKey = () => "tahr";
    const m = new THREE.Mesh(p.geo, mat);
    m.castShadow = m.receiveShadow = true;
    beast.add(m);
  }
  beast.position.set(0, plot.at(0, 0) - 0.015, 0);
  // Side-on, facing left across the frame and a little towards us, so the mane is seen.
  const face = right.clone().multiplyScalar(-0.95).addScaledVector(ahead, -0.3);
  beast.rotation.y = Math.atan2(face.x, face.z);
  plot.group.add(beast);
  const pelt = beast.children[0] as THREE.Mesh;
  growCoat(pelt, {
    length: 0.13,
    layers: k.lite ? 7 : 14,
    // The mane: long on the neck, chest and shoulders, short on the back, none on the face and legs.
    where:
      "(0.16 + 0.95 * smoothstep(-0.12, 0.24, p.z) * smoothstep(0.42, 0.6, p.y)) * smoothstep(0.5, 0.66, p.y) * (1.0 - smoothstep(0.98, 1.08, p.y) * smoothstep(0.3, 0.42, p.z)) * (1.0 - smoothstep(0.44, 0.54, p.z)) * (1.0 - smoothstep(1.03, 1.09, p.y))",
    comb: "vec2((p.z + p.x * 0.9) * 210.0, p.y * 12.0)",
    hang: 0.85,
    key: "tahr",
  });
  // Others of the herd, higher up: younger, so smaller.
  for (const [d, s, size, turn] of [
    [6.4, 3.3, 0.8, 0.5],
    [9.6, 1.0, 0.72, 2.6],
    [12.5, 5.6, 0.84, -0.6],
  ]) {
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    const young = new THREE.Mesh(thinned(pelt.geometry, 0.3, 0.02), pelt.material);
    young.position.set(x, plot.at(x, z) - 0.02, z);
    young.scale.setScalar(size);
    young.rotation.y = beast.rotation.y + turn;
    young.castShadow = young.receiveShadow = true;
    plot.group.add(young);
  }
  return {
    group: plot.group,
    update(p, _dt, t) {
      // It looks out over the valley, then turns to the lens as the words come.
      u.uTurn.value =
        0.5 * smooth((p - 1.5) / 0.14) * (1 - 0.6 * smooth((p - 1.84) / 0.12)) +
        0.05 * Math.sin(t * 0.5);
    },
  };
}

/** 2: a stupa at Tengboche after dark, butter lamps burning on its steps, the moon on Ama Dablam. */
export function stupaNight(k: Kit, bearing: number): Scene {
  const { ahead, right } = compass(bearing);
  const plot = buildPlot({
    land: k.land,
    R: 70,
    fine: 0.03,
    lite: k.lite,
    shape: level(meadow({ tall: 0.9, plants: 0.5, tone: 0.34, snow: 0.7, land: k.land })),
  });
  const turn = Math.atan2(-ahead.x, -ahead.z) + 0.38;
  const S = 1.4;
  const tower = new THREE.Group();
  const top: number[] = [];
  for (const p of parts(k.models.stupa)) {
    p.geo.computeBoundingBox();
    const b = p.geo.boundingBox!;
    p.geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    const mat = p.mat.clone();
    mat.roughness = 0.92;
    mat.metalness = 0;
    const m = new THREE.Mesh(p.geo, mat);
    m.castShadow = m.receiveShadow = true;
    tower.add(m);
    top.push(b.max.y - b.min.y);
  }
  tower.scale.setScalar(S);
  tower.rotation.y = turn;
  tower.position.y = plot.at(0, 0) - 0.12;
  plot.group.add(tower);
  tower.updateMatrixWorld(true);

  // Lamps stand where the steps really are: found by dropping lines onto the model.
  const ray = new THREE.Raycaster();
  const lamps: THREE.Vector3[] = [];
  const r = rng(9);
  const drop = (x: number, z: number) => {
    ray.set(V(x, 12, z), V(0, -1, 0));
    return ray.intersectObject(tower, true)[0]?.point.y;
  };
  const cx = Math.cos(turn);
  const sx = Math.sin(turn);
  for (const [d, n] of [
    [1.72, 17],
    [1.42, 13],
    [1.14, 11],
  ] as const)
    for (const side of [0, 1])
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 2 - 1;
        const a = side ? d : u * d;
        const b = side ? u * d : d;
        const x = (a * cx + b * sx) * S;
        const z = (-a * sx + b * cx) * S;
        const y = drop(x, z);
        if (y !== undefined && y > 0.05)
          lamps.push(V(x + (r() - 0.5) * 0.03, y, z + (r() - 0.5) * 0.03));
      }
  // Small brass cups.
  const cup = new THREE.LatheGeometry(
    [
      [0, 0],
      [0.026, 0],
      [0.022, 0.006],
      [0.009, 0.014],
      [0.009, 0.03],
      [0.028, 0.048],
      [0.034, 0.066],
      [0.031, 0.066],
      [0.026, 0.054],
      [0, 0.05],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    14,
  );
  const cups = new THREE.InstancedMesh(
    cup,
    new THREE.MeshStandardMaterial({ color: 0xb98a3e, metalness: 0.85, roughness: 0.38 }),
    lamps.length,
  );
  lamps.forEach((l, i) => cups.setMatrixAt(i, new THREE.Matrix4().makeTranslation(l.x, l.y, l.z)));
  cups.castShadow = true;
  plot.group.add(cups);
  flames(
    plot.group,
    lamps.map((l) => l.clone().add(V(0, 0.056, 0))),
    0.075,
  );
  // Their light, gathered into three lamps that flicker a little out of step.
  const glow = [-0.75, 0, 0.75].map((s) => {
    const l = new THREE.PointLight(0xff9a45, 1, 14, 2);
    const f = V(sx, 0, cx)
      .multiplyScalar(1.95 * S)
      .add(V(cx, 0, -sx).multiplyScalar(s * 1.7 * S));
    l.position.set(f.x + 0.4 * f.x * 0.2, tower.position.y + 0.75, f.z);
    plot.group.add(l);
    return l;
  });
  const side = new THREE.PointLight(0xff9a45, 1, 12, 2);
  const f = V(cx, 0, -sx).multiplyScalar(2.1 * S);
  side.position.set(f.x, tower.position.y + 0.75, f.z);
  plot.group.add(side);
  strewStones(plot, k.models.stones, {
    n: k.lite ? 40 : 90,
    r: [3.4, 20],
    size: [0.12, 0.6],
    seed: 4,
  });
  strewStones(plot, k.models.boulder, { n: 8, r: [6, 24], size: [0.5, 1.6], seed: 14, snow: 0.7 });
  // Lines of flags from the spire to the ground.
  growGrass(plot, {
    n: k.lite ? 700 : 1800,
    r: [3.2, 20],
    tall: [0.07, 0.28],
    seed: 18,
    dye: STRAW,
  });
  const spire = V(0, tower.position.y + top[0] * S * 0.93, 0);
  const foot = (b: number, d: number) => {
    const c = compass(bearing + b).ahead;
    return V(c.x * d, plot.at(c.x * d, c.z * d) + 0.4, c.z * d);
  };
  const flags = hangFlags(
    plot.group,
    [
      { from: spire, to: foot(62, 9), sag: 0.7, n: 26, size: 0.28 },
      { from: spire, to: foot(-34, 14), sag: 0.9, n: 30, size: 0.28 },
      { from: spire, to: foot(128, 10), sag: 0.7, n: 28, size: 0.28 },
    ],
    { seed: 6, wind: 0.34 },
  );
  flags.wind.copy(right).multiplyScalar(0.34).setY(0.03);
  // On the open ground in front, at the edge of the lamplight: a snow leopard passing by.
  const cat = buildLeopard(k.models.leopard, k.lite);
  const cp = V(0, 0, 0).addScaledVector(ahead, -2.5).addScaledVector(right, -3.45);
  cat.root.position.set(cp.x, plot.at(cp.x, cp.z) - 0.01, cp.z);
  const to = right.clone().multiplyScalar(-0.93).addScaledVector(ahead, -0.36);
  cat.root.rotation.y = Math.atan2(to.x, to.z);
  plot.group.add(cat.root);
  return {
    group: plot.group,
    update(p, dt, t) {
      // It has stopped to look; as the words come it turns its head to us.
      cat.update(dt, smooth((p - 2.5) / 0.2));
      [...glow, side].forEach((l, i) => {
        l.intensity =
          4.5 * (0.86 + 0.09 * Math.sin(t * 7.3 + i * 2) + 0.06 * Math.sin(t * 17.1 + i * 5));
      });
    },
  };
}

/** 3: bar-headed geese going north over the Gokyo lakes, Cholatse and Taboche behind them. */
export function geesePass(k: Kit, bearing: number): Scene {
  const plot = buildPlot({
    land: k.land,
    R: 110,
    fine: 0.05,
    lite: k.lite,
    // (The slope is left as it is: it falls away to the lake.)
    shape: (x, z, r) => ({
      ...meadow({ tall: 1, plants: 0.5, tone: 0.42, snow: 0.25, land: k.land })(x, z, r),
      y:
        k.land(x, z) +
        (fbm(x * 0.2 + 3, z * 0.2, 3) - 0.45) * 0.9 * ss(1, 6, r) +
        (fbm(x * 1.3, z * 1.3, 3) - 0.45) * 0.1,
    }),
  });
  strewStones(plot, k.models.boulder, { n: 26, r: [6, 60], size: [0.5, 2.6], seed: 31 });
  strewStones(plot, k.models.stones, {
    n: k.lite ? 60 : 140,
    r: [2, 30],
    size: [0.15, 0.9],
    seed: 33,
  });
  const { ahead, right } = compass(bearing);
  growGrass(plot, { n: k.lite ? 900 : 2400, r: [1, 26], tall: [0.07, 0.3], seed: 19, dye: STRAW });
  const geese = buildGeese(plot.group, k.models.goose, {
    centre: ahead
      .clone()
      .multiplyScalar(10.5)
      .add(V(0, 1.6, 0)),
    heading: right.clone().multiplyScalar(-1).addScaledVector(ahead, 0.3).setY(0.05).normalize(),
    n: 19,
  });
  return { group: plot.group, update: (p, dt, t) => geese.update(p, dt, t) };
}

/** 4: a yak caravan and prayer flags: one stirs, then the gust reaches all of them. */
export function flagPass(k: Kit, bearing: number): Scene {
  const { ahead, right } = compass(bearing);
  const plot = buildPlot({
    land: k.land,
    R: 80,
    fine: 0.03,
    lite: k.lite,
    shape: level(meadow({ tall: 1.3, plants: 0.52, tone: 0.45, snow: 0.3, land: k.land })),
  });
  strewStones(plot, k.models.boulder, { n: 22, r: [5, 50], size: [0.5, 2.4], seed: 51 });
  strewStones(plot, k.models.stones, {
    n: k.lite ? 70 : 160,
    r: [1.5, 26],
    size: [0.14, 0.8],
    seed: 52,
  });
  growGrass(plot, {
    n: k.lite ? 1800 : 4500,
    r: [0.5, 24],
    tall: [0.06, 0.26],
    seed: 20,
    dye: STRAW,
  });
  const post = (d: number, s: number, tall: number) => {
    const x = ahead.x * d + right.x * s;
    const z = ahead.z * d + right.z * s;
    const y = plot.at(x, z);
    // A cairn holds each pole.
    const r = rng(Math.round(d * 10 + s * 100) + 7);
    const stones: THREE.Matrix4[] = [];
    for (let i = 0; i < 46; i++) {
      const h = Math.pow(r(), 1.3) * tall * 0.42;
      const a = r() * 6.283;
      const w = (0.62 * (1 - h / (tall * 0.47)) + 0.08) * Math.sqrt(0.35 + 0.65 * r());
      const q = 0.16 + 0.2 * r();
      stones.push(
        new THREE.Matrix4().compose(
          V(x + Math.cos(a) * w, y + h, z + Math.sin(a) * w),
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5),
          ),
          V(q * 1.5, q * 0.62, q * 1.1),
        ),
      );
    }
    const wood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.038, tall, 9),
      new THREE.MeshStandardMaterial({ color: 0x5d4c3c, roughness: 0.9 }),
    );
    wood.position.set(x, y + tall / 2, z);
    wood.castShadow = true;
    plot.group.add(wood);
    return { top: V(x, y + tall, z), stones };
  };
  const a = post(0.9, 2.35, 2.6);
  const b = post(9.5, -4.6, 3.0);
  const c = post(7.5, 6.2, 3.1);
  const d = post(-3.2, -3.4, 2.7);
  const src = parts(k.models.rocks)[0];
  src.geo.computeBoundingBox();
  const bb = src.geo.boundingBox!;
  const w = bb.max.x - bb.min.x;
  src.geo
    .translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2)
    .scale(1 / w, 1 / w, 1 / w);
  const stoneMat = src.mat.clone() as THREE.MeshStandardMaterial;
  stoneMat.color.setRGB(0.72, 0.76, 0.84);
  const full = src.geo.index!.count / 3;
  for (const [of, left] of [
    [[...a.stones, ...d.stones], 1800],
    [[...b.stones, ...c.stones], 420],
  ] as const) {
    const cairn = new THREE.InstancedMesh(thinned(src.geo, left / full, 0.06), stoneMat, of.length);
    of.forEach((m, i) => cairn.setMatrixAt(i, m));
    cairn.castShadow = cairn.receiveShadow = true;
    plot.group.add(cairn);
  }
  const flags = hangFlags(
    plot.group,
    [
      { from: a.top, to: b.top, sag: 0.75, n: 34, size: 0.3 },
      { from: a.top.clone().add(V(0, -0.25, 0)), to: c.top, sag: 0.6, n: 26, size: 0.3 },
      { from: d.top, to: a.top.clone().add(V(0, -0.1, 0)), sag: 0.35, n: 15, size: 0.3 },
      { from: b.top, to: c.top.clone().add(V(0, -0.2, 0)), sag: 0.9, n: 36, size: 0.3 },
    ],
    { seed: 15, wind: 1, from: a.top },
  );
  flags.wind.copy(right).multiplyScalar(0.95).addScaledVector(ahead, 0.35).setY(0.08);
  // The caravan comes over the pass from the right and goes by under the flags.
  const way = right.clone().multiplyScalar(-1).addScaledVector(ahead, -0.12).normalize();
  const herd = buildYaks(plot, k.models.yak, {
    way,
    from: ahead.clone().multiplyScalar(5.4).addScaledVector(right, 4.6),
    n: k.lite ? 4 : 6,
    gap: 3.5,
    lite: k.lite,
  });
  return {
    group: plot.group,
    update(p, dt) {
      // One voice, then many.
      flags.gust(0.035 + 0.965 * smooth((p - 4.42) / 0.34));
      herd.update(p, dt);
    },
  };
}
