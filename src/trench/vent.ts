/**
 * 08: Sequoia (V98). A real chimney, more than thirty metres tall, in the Hafa Adai vent field of the
 * Northern Mariana Islands, 3,292 m down. The model is the one the crew of E/V Nautilus built from their
 * robot's pictures in 2025 (EVNautilus, CC BY). Water hotter than 300 °C leaves it black with minerals. The
 * machine at work is a model of MBARI's Doc Ricketts (CC BY): rated for 4,000 m, with an arm that samples.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { rng, smooth } from "@/forest/physics";
import { fbm, noise } from "@/lib/noise";
import { parts } from "@/lib/parts";
import { eachMat, hold, V } from "./animals";
import { stand } from "./dive";
import { buildFloor, type Skin } from "./floor";
import { sea, SEA_GLSL, seaUniforms } from "./sea";

export function buildVent(
  scene: THREE.Scene,
  f: { vent: GLTF; rov: GLTF; shrimp: GLTF },
  skin: Skin,
  lite: boolean,
) {
  const place = stand(8);
  scene.add(place);
  const y0 = -5.2;
  const cx = 3.7;
  const cz = -13.5;
  const land = (x: number, z: number) =>
    y0 +
    (fbm(x * 0.16 + 7, z * 0.16, 4) - 0.45) * 4.2 +
    // Pillows of lava, buried to their shoulders.
    1.1 * Math.pow(Math.abs(fbm(x * 0.5 + 2, z * 0.5 + 9, 3) - 0.45) * 2.2, 0.8) +
    (noise(x * 3, z * 3) - 0.5) * 0.12 +
    2.2 * Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / 26));
  const edge = (x: number) =>
    1.5 + 1.2 * Math.sin(x * 0.25 + 0.5) + 3 * (fbm(x * 0.2 + 5, 1, 3) - 0.45);
  // (Mud has smoothed the ledge towards its edge.)
  const at = (x: number, z: number) => {
    const k = smooth((z - edge(x) + 4.5) / 3.5);
    return (
      land(x, z) * (1 - k) +
      k *
        (y0 -
          0.2 +
          (fbm(x * 0.14 + 7, z * 0.14, 2) - 0.45) * 1.6 +
          (fbm(x * 0.9, z * 0.9, 3) - 0.45) * 0.18)
    );
  };
  buildFloor(place, skin, {
    R: 46,
    focus: [0.4, -8],
    fine: 0.05,
    lite,
    height: at,
    edge,
    seed: 2,
    scale: 2.2,
    rock: (x, z) => 0.35 + 0.8 * fbm(x * 0.4 + 2, z * 0.4, 3),
    mud: new THREE.Color(0.17, 0.125, 0.085),
    stone: new THREE.Color(0.06, 0.056, 0.055),
  });
  // The chimney, at its true size.
  const vent = hold(f.vent.scene, 31, 2.5, true);
  eachMat(vent, (mat) => {
    mat.roughness = 0.95;
    mat.metalness = 0;
    mat.normalMap = null;
    const before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      before.call(mat, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <color_fragment>",
        // The pictures were taken through blue water: the rock's own rust, ochre and white mineral come back.
        "#include <color_fragment>\n{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.25, 0.5, 0.25)); vec3 k = vec3(c.r * 2.3 + 0.10 * l, c.g * 0.98, c.b * 0.62); k = mix(vec3(dot(k, vec3(0.33))), k, 0.8); vec3 rust = mix(vec3(0.42, 0.25, 0.13), vec3(0.92, 0.84, 0.66), smoothstep(0.1, 0.5, l)); diffuseColor.rgb = mix(k, rust * (0.2 + 1.9 * l), 0.72); }",
      );
    };
    mat.customProgramCacheKey = () => "sequoia";
  });
  vent.position.set(cx, at(cx, cz) - 1.6, cz);
  place.add(vent);
  vent.updateMatrixWorld(true);
  place.updateMatrixWorld(true);

  // Where the hot water comes out: the tip, and three mouths on its shoulders, found on the model itself.
  const ray = new THREE.Raycaster();
  const mouths: { p: THREE.Vector3; k: number }[] = [];
  const box = new THREE.Box3().setFromObject(vent, true);
  const inv = place.matrixWorld.clone().invert();
  const mid = place.localToWorld(V(cx, 0, cz));
  for (const [h, a, k] of [
    [0.21, -0.35, 0.55],
    [0.31, 0.15, 0.8],
    [0.46, -0.5, 0.6],
    [0.62, 0.9, 0.7],
  ]) {
    const y = box.min.y + (box.max.y - box.min.y) * h;
    const d = V(Math.sin(a), 0, Math.cos(a)).applyQuaternion(place.quaternion);
    ray.set(mid.clone().setY(y).addScaledVector(d, 14), d.clone().negate());
    const hit = ray.intersectObject(vent, true)[0];
    if (hit) mouths.push({ p: hit.point.clone().addScaledVector(d, -0.05).applyMatrix4(inv), k });
  }
  const peak = V(0, 0, 0);
  {
    let best = -1e9;
    const v = V(0, 0, 0);
    vent.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry.getAttribute("position");
      for (let i = 0; i < g.count; i += 3) {
        v.fromBufferAttribute(g as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld);
        if (v.y > best) {
          best = v.y;
          peak.copy(v);
        }
      }
    });
    peak.applyMatrix4(inv);
  }
  mouths.push({ p: peak, k: 1.1 });

  // The black smoke: soft rolling puffs, dark in themselves, seen by the machine's lamps from in front.
  const per = lite ? 34 : 64;
  const n = per * mouths.length;
  const r = rng(3292);
  const born = new Float32Array(n * 4);
  const own = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const m = mouths[Math.floor(i / per)];
    born.set([m.p.x, m.p.y, m.p.z, m.k], i * 4);
    own.set([(i % per) / per + r() * 0.01, r(), r()], i * 3);
  }
  const puff = new THREE.InstancedBufferGeometry();
  puff.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  puff.setIndex([0, 1, 2, 0, 2, 3]);
  puff.setAttribute("aBorn", new THREE.InstancedBufferAttribute(born, 4));
  puff.setAttribute("aOwn", new THREE.InstancedBufferAttribute(own, 3));
  puff.instanceCount = n;
  const uLight = { value: V(0, 0, 0) };
  const uOn = { value: 0 };
  const smoke = new THREE.Mesh(
    puff,
    new THREE.ShaderMaterial({
      uniforms: { ...seaUniforms(), uLight, uOn },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 aBorn; attribute vec3 aOwn; uniform float uSeaTime; varying vec2 vQ; varying float vLife; varying vec3 vW; varying vec2 vR;
        void main(){ float life = fract(aOwn.x + uSeaTime * 0.055); vLife = life; vQ = position.xy; vR = aOwn.yz; float k = aBorn.w;
          // Fast and thin at the mouth, then slower and wider as it draws the cold water in.
          float up = 8.5 * k * pow(life, 0.72); float size = (0.16 + 2.1 * pow(life, 0.85)) * k; float a = aOwn.y * 6.283 + life * 5.0;
          vec3 c = aBorn.xyz + vec3(0.6 * life * life * 2.2 + 0.32 * size * sin(a), up, 0.3 * size * cos(a * 1.3));
          float turn = aOwn.z * 6.283 + life * 2.4 * (aOwn.y - 0.5); vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy * size;
          vec4 v = modelViewMatrix * vec4(c, 1.0); v.xy += q; vW = (modelMatrix * vec4(c, 1.0)).xyz + (inverse(viewMatrix) * vec4(q, 0.0, 0.0)).xyz; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vQ; varying float vLife; varying vec3 vW; varying vec2 vR; uniform vec3 uLight; uniform float uOn; ${SEA_GLSL}
        float sH(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float sN(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(sH(i), sH(i + vec2(1, 0)), f.x), mix(sH(i + vec2(0, 1)), sH(i + vec2(1, 1)), f.x), f.y); }
        float cloud(vec2 q){ vec2 p = q * 1.7 + vR * 40.0; return sN(p) * 0.5 + sN(p * 2.1 + 3.0) * 0.28 + sN(p * 4.3 + 9.0) * 0.15 + sN(p * 8.9) * 0.07; }
        void main(){ float d = length(vQ); if (d > 1.0) discard; float c = cloud(vQ); float body = smoothstep(1.0, 0.25, d + (0.5 - c) * 1.25);
          float a = body * smoothstep(0.0, 0.05, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife)) * 0.72 * uOn; if (a < 0.004) discard;
          // Lit from the lamp's side: the swelling of each puff catches it.
          vec2 e = vec2(0.09, 0.0); vec2 g = vec2(cloud(vQ + e) - c, cloud(vQ + e.yx) - c) / 0.09; vec3 n = normalize(vec3(-g * 0.9 + vQ * 0.9, 0.8));
          vec3 l = uLight - vW; float far = length(l); vec3 lv = normalize((viewMatrix * vec4(l, 0.0)).xyz); float lit = max(0.0, 0.25 + 0.75 * dot(n, lv)) / (1.0 + far * far * 0.028);
          vec3 col = vec3(0.20, 0.185, 0.17) * lit * 2.4; gl_FragColor = vec4(throughSea(col, cameraPosition, vW), a); }`,
    }),
  );
  smoke.frustumCulled = false;
  smoke.renderOrder = 7;
  place.add(smoke);

  // Vent shrimp, crowding where the water is warm: white specks on the rock, all shifting a little.
  const crowd = lite ? 180 : 480;
  const sg = parts(f.shrimp)[0].geo;
  sg.computeBoundingBox();
  const sb = sg.boundingBox!;
  const sc = sb.getCenter(V(0, 0, 0));
  const long = 0.11 / (sb.max.y - sb.min.y);
  sg.translate(-sc.x, -sc.y, -sc.z).scale(long, long, long);
  const shrimps = new THREE.InstancedMesh(
    sg,
    new THREE.MeshStandardMaterial({ color: 0xb9ab9c, roughness: 0.55 }),
    crowd,
  );
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = V(0, 0, 0);
    let k = 0;
    for (let i = 0; i < crowd * 5 && k < crowd; i++) {
      const hot = mouths[Math.floor(r() * (mouths.length - 1))];
      const h = hot ? hot.p.y + (r() + r() - 1.15) * 4.5 : -3 + r() * 6;
      const a = -0.9 + r() * 2.2;
      const d = V(Math.sin(a), 0, Math.cos(a)).applyQuaternion(place.quaternion);
      const from = place.localToWorld(V(cx, h, cz)).addScaledVector(d, 14);
      ray.set(from, d.clone().negate());
      const hit = ray.intersectObject(vent, true)[0];
      if (!hit || !hit.face) continue;
      if (noise(hit.point.y * 1.6 + 5, a * 4) < 0.42) continue;
      up.copy(hit.face.normal)
        .transformDirection(hit.object.matrixWorld)
        .applyQuaternion(place.quaternion.clone().invert());
      q.setFromUnitVectors(V(0, 0, 1), up).multiply(
        new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), r() * 6.283),
      );
      const s = 0.7 + r() * 0.8;
      shrimps.setMatrixAt(
        k++,
        m.compose(hit.point.clone().applyMatrix4(inv).addScaledVector(up, 0.02), q, V(s, s, s)),
      );
    }
    shrimps.count = k;
  }
  shrimps.frustumCulled = false;
  place.add(shrimps);

  // The robot: hanging in front of the chimney, its lamps on it, one arm out.
  const rov = new THREE.Group();
  const body = hold(f.rov.scene, 3.4);
  eachMat(body, (mat, o) => {
    if (/arm/.test(o.name) || /arm/.test(mat.name)) mat.color.setRGB(0.5, 0.52, 0.55);
    mat.roughness = Math.max(0.45, mat.roughness ?? 0.6);
    o.castShadow = false;
  });
  rov.add(body);
  const arm = f.rov.scene.getObjectByName("robotic_arm");
  const props = ["prop", "prop_2", "prop_3", "prop_4", "prop_5", "prop_6", "prop_7"]
    .map((n) => f.rov.scene.getObjectByName(n))
    .filter((o): o is THREE.Object3D => !!o);
  place.add(rov);
  const lamps = [-1, 1].map((s) => {
    const l = new THREE.SpotLight(0xfff4e6, 0, 40, 0.85, 1, 1.05);
    l.position.set(0.62 * s, 0.75, 1.45);
    l.target.position.set(1.6 * s, 1.2 + 1.8 * (s > 0 ? 1 : 0), 7);
    rov.add(l, l.target);
    return l;
  });
  // The bright faces of its lamps, and the beams they draw in the drifting dust.
  const face = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.4, 6) });
  const beams = new THREE.ShaderMaterial({
    uniforms: { uOn, uClock: sea.uSeaTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader:
      "varying float vL; varying vec3 vN, vV; void main(){ vL = uv.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }",
    fragmentShader:
      "varying float vL; varying vec3 vN, vV; uniform float uOn; void main(){ float e = pow(abs(dot(normalize(vN), vV)), 1.6); gl_FragColor = vec4(vec3(0.32, 0.5, 0.62) * e * pow(vL, 2.6) * 0.16 * uOn, 1.0); }",
  });
  lamps.forEach((l, i) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14).scale(1, 1, 0.4), face);
    d.position.copy(l.position);
    rov.add(d);
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 2.5, 6.4, 40, 1, true).translate(0, -3.2, 0),
      beams,
    );
    cone.position.copy(l.position);
    cone.quaternion.setFromUnitVectors(
      V(0, -1, 0),
      l.target.position.clone().sub(l.position).normalize(),
    );
    cone.renderOrder = 6;
    rov.add(cone);
    void i;
  });
  // Its own yellow, by a small light behind; and the tether that goes up to the ship, three kilometres above.
  const rear = new THREE.PointLight(0x9fc4ff, 0, 7, 1.5);
  rear.position.set(-1.9, 1.7, -2.6);
  rov.add(rear);
  const line = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        V(0, 0.9, -0.7),
        V(0.1, 2.4, -1.1),
        V(-0.7, 6, -2.2),
        V(-1.2, 13, -2.5),
        V(-1.0, 26, -2.4),
      ]),
      60,
      0.014,
      8,
    ),
    new THREE.MeshStandardMaterial({ color: 0xd8a32a, roughness: 0.7 }),
  );
  line.frustumCulled = false;
  rov.add(line);
  const w = V(0, 0, 0);
  return {
    update(p: number, dt: number, t: number) {
      const on = smooth((p - 8.1) / 0.22) * (1 - smooth((p - 9.08) / 0.1));
      place.visible = p > 7.9 && p < 9.3;
      uOn.value = on;
      lamps.forEach((l) => (l.intensity = place.visible ? 62 * on : 0));
      rear.intensity = place.visible ? 7 * on : 0;
      if (!place.visible) return;
      const work = smooth((p - 8.35) / 0.4);
      rov.position.set(
        -0.95 + 0.75 * work + 0.05 * Math.sin(t * 0.31),
        0.55 + 0.45 * (1 - work) + 0.05 * Math.sin(t * 0.43),
        -6.6 - 1.1 * work + 0.05 * Math.sin(t * 0.27),
      );
      // Facing the rock, a little turned to us.
      rov.rotation.set(
        0.02 * Math.sin(t * 0.5),
        Math.PI - 0.62 + 0.03 * Math.sin(t * 0.23),
        0.02 * Math.sin(t * 0.37),
      );
      if (arm) {
        arm.rotation.x = -0.35 * work + 0.05 * Math.sin(t * 0.7) * work;
        arm.rotation.y = 0.16 * Math.sin(t * 0.33) * work;
      }
      for (const o of props) o.rotation.z += dt * 9;
      rov.updateMatrixWorld(true);
      uLight.value.copy(rov.getWorldPosition(w)).add(V(0, 0.8, 0));
    },
  };
}
