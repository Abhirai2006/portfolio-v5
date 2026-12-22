/**
 * A climbing aroid (V74): heart-shaped, glossy leaves on long stalks along a thin stem, as the
 * philodendrons that climb and hang from trees all over the Amazon. Drawn in code; it replaces a model
 * of English ivy, a plant of Europe and western Asia.
 *
 * One strand hangs from y = 1 down to y = 0, a metre long, its leaves 9 to 15 cm.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "./physics";

let leafMap: THREE.Texture | null = null;
/** The upper side of one leaf: midrib, curved side veins, a paler margin. */
function heartTexture() {
  if (leafMap) return leafMap;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const base = g.createLinearGradient(0, 0, S, 0);
  base.addColorStop(0, "#2f5a24");
  base.addColorStop(0.5, "#3d7030");
  base.addColorStop(1, "#2b5421");
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  const rand = rng(5);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${rand() < 0.5 ? "20,44,14" : "96,138,62"},0.07)`;
    g.beginPath();
    g.arc(rand() * S, rand() * S, 2 + rand() * 9, 0, 7);
    g.fill();
  }
  g.strokeStyle = "rgba(168,196,120,0.75)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(S / 2, S);
  g.lineTo(S / 2, 0);
  g.stroke();
  g.lineWidth = 1.3;
  g.strokeStyle = "rgba(150,182,106,0.5)";
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1]) {
      const y = S * (0.86 - i * 0.1);
      g.beginPath();
      g.moveTo(S / 2, y);
      g.quadraticCurveTo(S / 2 + s * S * 0.26, y - S * 0.02, S / 2 + s * S * 0.48, y - S * 0.2);
      g.stroke();
    }
  leafMap = new THREE.CanvasTexture(c);
  leafMap.colorSpace = THREE.SRGBColorSpace;
  return leafMap;
}

/** A heart-shaped blade: stalk at the origin, tip towards -y, folded a little along the midrib. */
function heartLeaf(size: number, droop: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.1, 0.22, 0.44, 0.26, 0.5, -0.06);
  shape.bezierCurveTo(0.54, -0.42, 0.2, -0.76, 0, -1.02);
  shape.bezierCurveTo(-0.2, -0.76, -0.54, -0.42, -0.5, -0.06);
  shape.bezierCurveTo(-0.44, 0.26, -0.1, 0.22, 0, 0);
  const g = new THREE.ShapeGeometry(shape, 9);
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    uv[i * 2] = x + 0.5;
    uv[i * 2 + 1] = 1 - (0.25 - y) / 1.27 > 1 ? 1 : (y + 1.02) / 1.27;
    p.setZ(i, Math.abs(x) * 0.28 - (y - 0.2) * (y - 0.2) * droop);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.scale(size, size, size);
  g.computeVertexNormals();
  return g;
}

export function buildVine(seed: number): THREE.Group {
  const rand = rng(seed);
  const pts: THREE.Vector3[] = [];
  const ph = rand() * 6;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(
      new THREE.Vector3(
        Math.sin(t * 5 + ph) * 0.035 * (0.3 + t),
        1 - t,
        Math.cos(t * 4.2 + ph) * 0.03 * (0.3 + t),
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const stems: THREE.BufferGeometry[] = [new THREE.TubeGeometry(curve, 40, 0.0042, 6)];
  const leaves: THREE.BufferGeometry[] = [];
  const n = 13;
  for (let i = 0; i < n; i++) {
    const t = 0.03 + (i / (n - 1)) * 0.95;
    const at = curve.getPoint(t);
    const a = i * 2.4 + rand() * 0.8;
    const dir = new THREE.Vector3(Math.cos(a), 0.18 + rand() * 0.25, Math.sin(a)).normalize();
    const reach = 0.05 + rand() * 0.05;
    const end = at.clone().addScaledVector(dir, reach);
    stems.push(
      new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(
          at,
          at
            .clone()
            .addScaledVector(dir, reach * 0.6)
            .add(new THREE.Vector3(0, 0.012, 0)),
          end,
        ),
        6,
        0.0022,
        5,
      ),
    );
    // Younger leaves, towards the growing tip, are smaller.
    const size = (0.15 - 0.075 * t) * (0.85 + rand() * 0.3);
    const g = heartLeaf(size, 0.16 + rand() * 0.14);
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(dir.x, dir.z));
    // The blade faces out and up, its tip hanging down.
    m.multiply(new THREE.Matrix4().makeRotationX(-0.5 - rand() * 0.45));
    g.applyMatrix4(m);
    g.translate(end.x, end.y, end.z);
    leaves.push(g);
  }
  const strip = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  const stem = new THREE.Mesh(
    mergeGeometries(stems.map(strip))!,
    new THREE.MeshStandardMaterial({ color: 0x5d6b35, roughness: 0.7, envMapIntensity: 0.8 }),
  );
  const leaf = new THREE.Mesh(
    mergeGeometries(leaves.map(strip))!,
    new THREE.MeshStandardMaterial({
      map: heartTexture(),
      roughness: 0.38,
      side: THREE.DoubleSide,
      envMapIntensity: 0.8,
    }),
  );
  const g = new THREE.Group();
  g.add(stem, leaf);
  return g;
}
