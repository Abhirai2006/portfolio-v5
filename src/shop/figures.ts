/** The things on show (V95): each set on its stand with its price card; one can be picked up and turned. */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { shelf } from "@/data/anime";
import { SHELF, SHOP, STAND, type Item } from "./layout";

export type Shown = {
  item: Item;
  /** The group standing in its place. */
  root: THREE.Group;
  /** What turns. */
  spin: THREE.Group;
  /** Its middle, in the room. */
  mid: THREE.Vector3;
  size: THREE.Vector3;
  /** The way out from its shelf, towards the visitor. */
  front: THREE.Vector3;
  mixer: THREE.AnimationMixer | null;
};

const dot = (r: number, g: number, b: number, colour = false) => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};
const WHITE = dot(255, 255, 255, true);
const WHOLE = dot(255, 255, 255);
const FLAT = dot(128, 128, 255);

/**
 * Forty models come with forty ways of building a material, and each way is another shader to build while the
 * visitor waits. Here they all become one of two: a coloured surface, or one with its own relief as well.
 */
export function shopMaterial(from: THREE.Material, painted: boolean, lift = 0) {
  const x = from as THREE.MeshPhysicalMaterial;
  const lit = "roughness" in x;
  const full = !!(x.normalMap || x.roughnessMap || x.metalnessMap);
  // (Glass that bends light would make the engine draw the whole street twice: plain clear glass will do.)
  const glass = (x.transmission ?? 0) > 0;
  const m = new THREE.MeshStandardMaterial({
    name: x.name,
    color: x.color,
    map: x.map ?? WHITE,
    // (Kept as it was: some models hide things inside surfaces with only one side.)
    side: x.side,
    flatShading: x.flatShading,
    transparent: x.transparent || glass,
    opacity: glass ? Math.min(x.opacity, 0.4) : x.opacity,
    alphaTest: x.alphaTest,
    depthWrite: glass ? false : x.depthWrite,
    vertexColors: painted,
    // Painted plastic: a soft sheen, never metal unless its own picture says so.
    roughness: lit ? Math.min(0.62, Math.max(0.38, x.roughness)) : 0.5,
    metalness: x.metalnessMap ? x.metalness : 0,
  });
  if (full) {
    m.normalMap = x.normalMap ?? FLAT;
    if (x.normalMap) m.normalScale.copy(x.normalScale);
    m.roughnessMap = x.roughnessMap ?? WHOLE;
    m.metalnessMap = x.metalnessMap ?? WHOLE;
  }
  const glows = x.emissiveMap && x.emissive && x.emissive.getHex() !== 0;
  if (glows || (lift && x.map)) {
    m.emissiveMap = glows ? x.emissiveMap : x.map;
    if (glows) m.emissive.copy(x.emissive);
    else m.emissive.setScalar(lift);
    m.emissiveIntensity = Math.min(x.emissiveIntensity ?? 1, 1);
  } else if (x.emissive) {
    m.emissive.copy(x.emissive);
    m.emissiveIntensity = x.emissiveIntensity;
  }
  return m;
}

/** Where an item stands, and which way it faces. */
function placeOf(it: Item) {
  if (it.stop <= 2) {
    const W = SHOP.window;
    const s = it.stop === 1 ? -1 : 1;
    return {
      at: new THREE.Vector3(
        (s * (W.from + W.to)) / 2 + it.x,
        W.sill + 0.03 + it.up,
        -(it.back ?? 0.5),
      ),
      yaw: 0,
    };
  }
  if (it.stop === 4) return { at: new THREE.Vector3(STAND.x, STAND.h, STAND.z), yaw: 0 };
  const z = SHELF.bays[it.stop - 5];
  // (Looking at the left wall, right is away from the street.)
  return {
    at: new THREE.Vector3(SHELF.front - 0.24, SHELF.y[it.up], z - it.x),
    yaw: Math.PI / 2,
  };
}

export function buildFigures(scene: THREE.Scene, cards: THREE.Texture) {
  cards.colorSpace = THREE.SRGBColorSpace;
  cards.anisotropy = 8;
  const shown: Shown[] = [];
  const disc = new THREE.CylinderGeometry(1, 1.02, 0.014, 56);
  const discMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.34 });
  const block = new THREE.BoxGeometry(1, 1, 1);
  const blockMat = new THREE.MeshStandardMaterial({ color: 0xddd5c6, roughness: 0.75 });
  const cardMat = new THREE.MeshStandardMaterial({
    map: cards,
    color: 0xb4b0a8,
    roughness: 0.95,
    envMapIntensity: 0.4,
    side: THREE.DoubleSide,
  });

  return {
    shown,
    add(it: Item, file: GLTF) {
      const { at, yaw } = placeOf(it);
      const root = new THREE.Group();
      const spin = new THREE.Group();
      const body = file.scene;
      if (it.tip) body.rotation.set(it.tip[0], 0, it.tip[1]);
      let mixer: THREE.AnimationMixer | null = null;
      if (it.moves && file.animations[0]) {
        mixer = new THREE.AnimationMixer(body);
        mixer.clipAction(file.animations[0]).play();
        mixer.update(0.01);
      }
      body.updateMatrixWorld(true);
      const made = new Map<string, THREE.Material>();
      body.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = m.receiveShadow = true;
        if (mixer) m.frustumCulled = false;
        // Drawn outlines belong to a cartoon; these are things on a shelf.
        if (/outline/i.test(m.name + (m.material as THREE.Material).name)) {
          m.visible = false;
          return;
        }
        const paint = it.deep && m.geometry.getAttribute("color");
        if (paint) {
          for (let i = 0; i < paint.count; i++)
            paint.setXYZ(
              i,
              Math.pow(paint.getX(i), 2.2),
              Math.pow(paint.getY(i), 2.2),
              Math.pow(paint.getZ(i), 2.2),
            );
        }
        const old = m.material as THREE.Material;
        // One material shared by several parts stays one.
        const key = old.uuid + !!m.geometry.getAttribute("color");
        if (!made.has(key))
          made.set(key, shopMaterial(old, !!m.geometry.getAttribute("color"), it.lift));
        m.material = made.get(key)!;
      });
      const box = new THREE.Box3().setFromObject(body, true);
      const c = box.getCenter(new THREE.Vector3());
      const d = box.getSize(new THREE.Vector3());
      const k = it.tall / d.y;
      const fit = new THREE.Group();
      body.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
      fit.add(body);
      fit.scale.setScalar(k);
      const lift = it.bare ? 0 : 0.014;
      fit.position.y = lift;
      spin.add(fit);
      if (!it.bare) {
        const r = Math.min(0.17, Math.max(0.07, Math.min(d.x, d.z) * k * 0.62));
        const s = new THREE.Mesh(disc, discMat);
        s.scale.set(r, 1, r);
        s.position.y = 0.007;
        s.receiveShadow = s.castShadow = true;
        spin.add(s);
      }
      spin.rotation.y = it.turn ?? 0;
      root.add(spin);
      root.position.copy(at);
      root.rotation.y = yaw;
      // In the windows the back row stands on blocks.
      if (it.stop <= 2 && it.up > 0.1) {
        const w = Math.min(0.62, Math.max(0.3, d.x * k * 0.9));
        const b = new THREE.Mesh(block, blockMat);
        b.scale.set(w, it.up, 0.3);
        b.position.y = -it.up / 2;
        b.castShadow = b.receiveShadow = true;
        root.add(b);
      }
      // The price card, except that nothing is for sale: it says how many episodes he has seen.
      const i = shelf.findIndex((a) => a.id === it.anime);
      const g = new THREE.PlaneGeometry(0.17, 0.053);
      const uv = g.getAttribute("uv");
      for (let n = 0; n < uv.count; n++)
        uv.setXY(n, ((i % 5) + uv.getX(n)) / 5, 1 - (Math.floor(i / 5) + 1 - uv.getY(n)) / 12);
      const card = new THREE.Mesh(g, cardMat);
      card.position.set(0, 0.03, it.stop <= 2 ? Math.max(0.14, (d.z * k) / 2 + 0.05) : 0.215);
      if (it.stop <= 2 && it.up > 0.1) card.position.set(0, -0.05, 0.155);
      card.rotation.x = -0.35;
      card.castShadow = true;
      if (it.stop === 4) {
        // On the floor of the stand, at its edge, and big enough for it.
        card.scale.setScalar(2.6);
        card.position.set(0, 0.075, STAND.r - 0.12);
      }
      root.add(card);
      scene.add(root);
      root.updateMatrixWorld(true);
      const one: Shown = {
        item: it,
        root,
        spin,
        mid: at.clone().setY(at.y + lift + it.tall / 2),
        size: d.multiplyScalar(k),
        front: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
        mixer,
      };
      shown.push(one);
      return one;
    },
  };
}
