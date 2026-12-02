/**
 * An emerald tree boa (Corallus caninus), built in code: no free model exists (DECISIONS V19).
 * About 1.7 m long and 4 cm thick, coiled over a branch in the species' resting pose: saddle loops
 * hanging either side of the branch, the head resting on top of the coils in the middle.
 * Emerald green with white dorsal bars, a yellow belly that grips the branch, glossy keeled-free
 * scales (a scale relief normal map). It breathes, a slow peristaltic ripple moves along it, and its
 * forked tongue flicks to smell the air. Used by descent.ts (chapter 02).
 */
import * as THREE from "three";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Colour + scale relief, one tile = 10 cm of body, full circumference (v: 0 back → 0.5 belly → 1 back). */
function skinTextures() {
  const W = 512;
  const H = 512;
  const col = document.createElement("canvas");
  col.width = W;
  col.height = H;
  const g = col.getContext("2d")!;
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const belly = 1 - Math.min(1, Math.abs(v - 0.5) / 0.17); // 1 at the belly
    const side = Math.min(v, 1 - v) * 2; // 0 at the back, 1 at the belly
    // Bright emerald on the back, a little lighter on the flanks, a pale yellow belly.
    const r = Math.round(14 + 30 * side + 160 * Math.max(0, belly));
    const gg = Math.round(132 + 40 * side + 66 * Math.max(0, belly));
    const b = Math.round(46 + 8 * side - 20 * Math.max(0, belly));
    g.fillStyle = `rgb(${r},${gg},${b})`;
    g.fillRect(0, y, W, 1);
  }
  // White dorsal pattern: a thin broken stripe along the spine and a bar across it once per tile.
  g.fillStyle = "rgba(245,250,240,0.95)";
  const bar = (x0: number, w: number) => {
    for (const [v0, dir] of [
      [0, 1],
      [1, -1],
    ] as const) {
      g.beginPath();
      g.moveTo(x0 - w / 2, v0 * H);
      g.lineTo(x0 + w / 2, v0 * H);
      g.lineTo(x0 + w * 0.15, (v0 + dir * 0.2) * H);
      g.lineTo(x0 - w * 0.15, (v0 + dir * 0.2) * H);
      g.closePath();
      g.fill();
    }
  };
  // Bars are irregular in life: one large and one small per 10 cm, offset from each other.
  bar(W * 0.3, W * 0.09);
  bar(W * 0.78, W * 0.05);
  g.fillRect(0, 0, W * 0.35, H * 0.012);
  g.fillRect(W * 0.65, H * 0.988, W * 0.35, H * 0.012);

  // Scales: rows of rounded diamonds, ~3.5 mm each; dark seams in colour, domes in the height map.
  const hgt = document.createElement("canvas");
  hgt.width = W;
  hgt.height = H;
  const hg = hgt.getContext("2d")!;
  hg.fillStyle = "#000";
  hg.fillRect(0, 0, W, H);
  const cols = 28;
  const rows = 40;
  const sw = W / cols;
  const sh = H / rows;
  for (let j = 0; j <= rows; j++)
    for (let i = -1; i <= cols; i++) {
      const cx = (i + (j % 2) * 0.5) * sw;
      const cy = j * sh;
      const grd = hg.createRadialGradient(cx, cy, 0, cx, cy, sw * 0.62);
      grd.addColorStop(0, "#fff");
      grd.addColorStop(0.7, "#aaa");
      grd.addColorStop(1, "#000");
      hg.fillStyle = grd;
      hg.beginPath();
      hg.ellipse(cx, cy, sw * 0.62, sh * 0.62, 0, 0, Math.PI * 2);
      hg.fill();
      g.strokeStyle = "rgba(0,40,10,0.18)";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(cx, cy, sw * 0.55, sh * 0.55, 0, 0, Math.PI * 2);
      g.stroke();
    }
  // Height → normal map (Sobel).
  const hd = hg.getImageData(0, 0, W, H).data;
  const nrm = document.createElement("canvas");
  nrm.width = W;
  nrm.height = H;
  const nctx = nrm.getContext("2d")!;
  const out = nctx.createImageData(W, H);
  const at = (x: number, y: number) => hd[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = at(x + 1, y) - at(x - 1, y);
      const dy = at(x, y + 1) - at(x, y - 1);
      const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
      const k = (y * W + x) * 4;
      out.data[k] = (n.x * 0.5 + 0.5) * 255;
      out.data[k + 1] = (n.y * 0.5 + 0.5) * 255;
      out.data[k + 2] = (n.z * 0.5 + 0.5) * 255;
      out.data[k + 3] = 255;
    }
  nctx.putImageData(out, 0, 0);
  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(nrm);
  for (const t of [map, normalMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  return { map, normalMap };
}

/**
 * The body's centre line in the branch's frame (branch axis = +X through the origin, radius rb):
 * tail along the branch, saddle coils, then the neck back to the middle with the head on top.
 */
function bodyPath(rb: number, rbody: number) {
  const pts: THREE.Vector3[] = [];
  const loops = 4;
  const pitch = rbody * 2.05; // coils lie against each other
  const a = rb + rbody; // a coil just touches the branch
  const sag = 0.07; // each coil hangs a little below the branch
  const x0 = -((loops - 1) / 2) * pitch;
  // Tail: lies along the top of the branch, then drops into the first coil.
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(x0 - 0.32 + i * 0.035, a * 0.96, -0.004 * i));
  // Each coil is a little different, as in life: its own sag, tilt and looseness.
  const jitter = [0.0, 0.6, -0.4, 0.9, -0.7, 0.3];
  for (let k = 0; k < loops; k++) {
    const j = jitter[k % jitter.length];
    const sagK = sag * (1 + 0.45 * j);
    const tilt = 0.22 * jitter[(k + 2) % jitter.length];
    const aK = a * (1 + 0.06 * Math.abs(j));
    for (let i = 0; i < 24; i++) {
      const th = (i / 24) * Math.PI * 2;
      const x = x0 + k * pitch + (i / 24) * pitch + Math.sin(th) * tilt * 0.05;
      const y = aK * Math.cos(th) - (sagK * (1 - Math.cos(th))) / 2;
      const z = (aK + 0.012) * Math.sin(th) + Math.max(0, -Math.cos(th)) * tilt * 0.04;
      pts.push(new THREE.Vector3(x, y, z));
    }
  }
  // Neck: from the last coil's top back over the coils to the middle, the head resting on top.
  const xe = x0 + loops * pitch;
  const top = a + rbody * 1.7;
  pts.push(new THREE.Vector3(xe + 0.02, a + 0.01, 0.02));
  pts.push(new THREE.Vector3(xe - 0.03, top, 0.05));
  pts.push(new THREE.Vector3(pitch * 0.6, top + 0.004, 0.06));
  pts.push(new THREE.Vector3(0.0, top + 0.006, 0.08));
  pts.push(new THREE.Vector3(-0.04, top + 0.006, 0.12)); // the head points out over the front of the coils
  return new THREE.CatmullRomCurve3(pts, false, "centripetal");
}

export function buildBoa(rb = 0.06) {
  const rbody = 0.021;
  const curve = bodyPath(rb, rbody);
  const L = curve.getLength();
  const segs = 520;
  const radial = 18;
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const uu: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const P = new THREE.Vector3();
  const out = new THREE.Vector3();
  const radiusAt = (u: number) => {
    const tail = smooth(0, 0.18, u);
    const neck = 1 - 0.38 * smooth(0.86, 0.93, u);
    // The head: wider at the jaws, tapering to the snout.
    const head = u > 0.94 ? 1 + 0.45 * Math.sin(((u - 0.94) / 0.06) * Math.PI * 0.75) - 0.75 * smooth(0.985, 1, u) : 1;
    return rbody * (0.12 + 0.88 * tail) * neck * head;
  };
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    // "Up" is away from the branch, so the back faces out and the belly grips the branch. The frame is
    // carried along the body (parallel transport) and only gently steered towards "up", so it never flips.
    out.set(0, P.y, P.z);
    if (out.lengthSq() < 1e-6) out.set(0, 1, 0);
    out.normalize();
    if (u > 0.93) out.lerp(new THREE.Vector3(0, 1, 0), smooth(0.93, 0.97, u)).normalize();
    out.addScaledVector(T, -T.dot(out));
    if (i === 0) N.copy(out).normalize();
    else {
      N.addScaledVector(T, -T.dot(N)).normalize();
      if (out.lengthSq() > 1e-4) N.lerp(out.normalize(), 0.12).addScaledVector(T, -T.dot(N)).normalize();
    }
    B.crossVectors(T, N).normalize();
    const r = radiusAt(u);
    for (let j = 0; j <= radial; j++) {
      const v = j / radial;
      const a = v * Math.PI * 2;
      // Slightly flattened: a resting boa's body is wider than it is tall.
      const cx = Math.cos(a) * r * 0.9;
      const cy = Math.sin(a) * r * 1.08;
      pos.push(P.x + N.x * cx + B.x * cy, P.y + N.y * cx + B.y * cy, P.z + N.z * cx + B.z * cy);
      const nx = N.x * Math.cos(a) + B.x * Math.sin(a);
      const ny = N.y * Math.cos(a) + B.y * Math.sin(a);
      const nz = N.z * Math.cos(a) + B.z * Math.sin(a);
      nor.push(nx, ny, nz);
      uvs.push((u * L) / 0.1, v);
      uu.push(u);
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("aU", new THREE.Float32BufferAttribute(uu, 1));
  geo.setIndex(idx);
  geo.computeTangents?.();

  const { map, normalMap } = skinTextures();
  const uTime = { value: 0 };
  const mat = new THREE.MeshPhysicalMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    // Satin, not mirror: under the canopy a boa's scales reflect little of the bright sky.
    roughness: 0.55,
    clearcoat: 0.15,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.45,
    sheen: 0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aU; uniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
{
  // Breathing (a slow swell of the mid-body, ~15 breaths a minute at rest) and a faint peristaltic ripple.
  float breathe = sin(uTime * 1.6) * 0.012 * smoothstep(0.2, 0.5, aU) * (1.0 - smoothstep(0.7, 0.88, aU));
  float ripple = sin(aU * 90.0 - uTime * 1.3) * 0.004 * (1.0 - smoothstep(0.85, 0.95, aU));
  transformed += objectNormal * (breathe + ripple) * 0.021 / 0.021 * 0.021;
}`,
      );
  };
  const body = new THREE.Mesh(geo, mat);

  // Eyes and the forked tongue, placed from the head's end of the curve.
  const group = new THREE.Group();
  group.add(body);
  const headP = curve.getPointAt(0.965);
  const headT = curve.getTangentAt(0.965);
  const side = new THREE.Vector3().crossVectors(headT, new THREE.Vector3(0, 1, 0)).normalize();
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1406, roughness: 0.05, clearcoat: 1, metalness: 0 });
  for (const s of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 16, 12), eyeMat);
    eye.position.copy(headP).addScaledVector(side, s * rbody * 1.05).add(new THREE.Vector3(0, rbody * 0.45, 0));
    group.add(eye);
  }
  const snout = curve.getPointAt(1);
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0x2a0a10, roughness: 0.4 });
  const tongue = new THREE.Group();
  for (const s of [1, -1]) {
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0009, 0.032, 6), tongueMat);
    prong.rotation.z = Math.PI / 2;
    prong.position.set(0.016, 0, 0);
    const fork = new THREE.Group();
    fork.add(prong);
    fork.rotation.y = s * 0.18;
    tongue.add(fork);
  }
  tongue.position.copy(snout);
  tongue.lookAt(snout.clone().add(headT));
  tongue.rotateY(-Math.PI / 2);
  group.add(tongue);

  function update(time: number) {
    uTime.value = time;
    // A flick every few seconds: out fast, a quick flutter, back in.
    const cycle = time % 3.4;
    const out = cycle < 0.5 ? Math.sin((cycle / 0.5) * Math.PI) : 0;
    tongue.scale.set(Math.max(0.001, out), 1, 1);
    tongue.rotation.z = out > 0 ? Math.sin(time * 60) * 0.25 : 0;
  }
  return { group, update, length: L };
}

/** A living branch for the boa to rest on: a gently curving, tapering limb with real bark. */
export function buildBranch(tex: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }, length = 3.2) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-length * 0.55, -0.12, 0),
    new THREE.Vector3(-length * 0.2, 0.02, 0.02),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(length * 0.25, -0.03, -0.03),
    new THREE.Vector3(length * 0.45, -0.1, 0.02),
  ]);
  const geo = new THREE.TubeGeometry(curve, 80, 1, 16, false);
  // Taper from the trunk end (thick) to the tip.
  const p = geo.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / 17);
    const u = seg / 80;
    curve.getPointAt(u, c);
    const r = THREE.MathUtils.lerp(0.11, 0.035, u);
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r);
  }
  geo.computeVertexNormals();
  for (const t of [tex.map, tex.normalMap, tex.roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 1);
  }
  const mat = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: tex.normalMap, roughnessMap: tex.roughnessMap, color: 0x9a8f7c });
  return { mesh: new THREE.Mesh(geo, mat), curve };
}
