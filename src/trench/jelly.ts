/**
 * 02: jellyfish (model by "n-", CC BY, with its own pulsing motion). See-through animals are nearly
 * all rim: light is caught where the eye looks along the bell, not through it, so each layer here is
 * clear in the middle and bright at the edge.
 */
import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { rng, smooth } from "@/forest/physics";
import { stand } from "./dive";
import { lampLit } from "./animals";
import { SEA_GLSL, seaUniforms } from "./sea";

export function buildJelly(scene: THREE.Scene, file: GLTF, lite: boolean) {
  const src = file.scene;
  src.traverse((o) => {
    // (Loose cubes float about in the file.)
    if (/^Cube/.test(o.name)) o.visible = false;
  });
  const lit = { value: new THREE.Color(1, 1, 1) };
  const glass = (name: string, was: THREE.MeshStandardMaterial) => {
    const thick = /Arm/.test(name)
      ? 0.34
      : /Canal1/.test(name)
        ? 0.3
        : /Cavity/.test(name)
          ? 0.5
          : /Tentacle/.test(name)
            ? 0.3
            : 0.05;
    const warm = /Cavity/.test(name) ? [0.95, 0.72, 0.86] : [0.86, 0.94, 1.0];
    const m = new THREE.ShaderMaterial({
      uniforms: { ...seaUniforms(), uLit: lit, uLamp: lampLit, tMap: { value: was.map ?? null } },
      transparent: true,
      // (The bells mark their place in the depth picture, so the lens can focus on them.)
      depthWrite: /Bell/.test(name),
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN, vW; varying vec2 vUv;
        #include <common>
        #include <skinning_pars_vertex>
        void main(){ vUv = uv;
          #include <skinbase_vertex>
          #include <beginnormal_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 w = modelMatrix * vec4(transformed, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal);
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN, vW; varying vec2 vUv; uniform vec3 uLit, uLamp; uniform sampler2D tMap; ${SEA_GLSL}
        void main(){ vec3 v = normalize(vW - cameraPosition); float c = abs(dot(normalize(vN), v));
          float rim = pow(1.0 - c, 2.2); float a = ${thick.toFixed(2)} + 0.62 * rim;
          ${was.map ? "a *= 0.25 + 0.75 * texture2D(tMap, vUv).a;" : ""}
          float back = pow(max(dot(v, uSunIn), 0.0), 2.0);
          vec3 col = vec3(${warm.join(",")}) * (uLit * sunAtDepth(vW) * (0.3 + 1.3 * back) + uWater * exp(-uKd * max(-vW.y, 0.0)) * 3.4 + uLamp * 0.16) * (0.75 + 0.9 * rim);
          gl_FragColor = vec4(throughSea(col, cameraPosition, vW), clamp(a, 0.0, 0.92)); }`,
    });
    return m;
  };
  const mats = new Map<THREE.Material, THREE.ShaderMaterial>();
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const was = m.material as THREE.MeshStandardMaterial;
    if (!mats.has(was)) mats.set(was, glass(was.name, was));
    m.material = mats.get(was)!;
    m.frustumCulled = false;
    // After the water's surface, which is drawn over whatever is not in the depth picture; bells last.
    m.renderOrder = /Bell/.test(was.name) ? 6 : 5;
  });
  // (The file also carries the jellyfish about and turns it over: only its pulse is wanted here.)
  const clip = file.animations[0].clone();
  clip.tracks = clip.tracks.filter((k) => !/^(Orig|Pos|Center)_/.test(k.name));
  // The bell's width in the file, to set sizes in metres by.
  src.updateMatrixWorld(true);
  const box = new THREE.Box3();
  src.traverse((o) => {
    if (/^Object_1[01]$/.test(o.name)) box.expandByObject(o, true);
  });
  const wide = Math.max(box.max.x - box.min.x, 0.01);
  const mid = box.getCenter(new THREE.Vector3());

  const place = stand(2);
  scene.add(place);
  const r = rng(7);
  const near = [
    { at: [-0.02, 0.04, 0.0], d: 0.3, tilt: [0.28, -0.3], v: 1 },
    { at: [0.62, 0.62, -1.0], d: 0.27, tilt: [-0.2, 0.5], v: 0.9 },
    { at: [-0.85, 0.75, -1.5], d: 0.31, tilt: [0.25, -0.45], v: 1.05 },
    { at: [1.05, -0.2, -1.9], d: 0.25, tilt: [0.5, -0.2], v: 1.1 },
    { at: [0.2, 1.7, -3.2], d: 0.28, tilt: [-0.3, -0.3], v: 0.95 },
    { at: [-2.4, 0.1, -4.2], d: 0.3, tilt: [0.2, 0.4], v: 1 },
    { at: [2.6, 1.6, -4.8], d: 0.26, tilt: [0.4, 0.1], v: 0.92 },
  ].slice(0, lite ? 5 : 7);
  const all = near.map((o, i) => {
    const holder = new THREE.Group();
    const body = i === 0 ? src : clone(src);
    body.position.sub(mid);
    const inner = new THREE.Group();
    inner.add(body);
    inner.scale.setScalar(o.d / wide);
    holder.add(inner);
    place.add(holder);
    const mixer = new THREE.AnimationMixer(body);
    const act = mixer.clipAction(clip);
    act.play();
    mixer.setTime(r() * 16);
    return { ...o, holder, mixer, ph: r() * 6.283 };
  });
  return {
    /** Extra pulse after a touch of attention: none; they go at their own pace. */
    update(p: number, dt: number, t: number, sun: THREE.Color, fresh: boolean) {
      const on = p > 2.02 && p < 3.3;
      for (const j of all) {
        j.holder.visible = on;
        if (!on) continue;
        j.mixer.update(fresh ? 0 : dt * j.v);
        const rise = (smooth((p - 2.2) / 0.8) - 1) * 0.12;
        j.holder.position.set(
          0.2 + j.at[0] + Math.sin(t * 0.11 + j.ph) * 0.12,
          0.26 + j.at[1] + Math.sin(t * 0.19 + j.ph) * 0.09 + rise,
          -1.1 + j.at[2] + Math.cos(t * 0.09 + j.ph) * 0.12,
        );
        j.holder.rotation.set(
          j.tilt[0] + Math.sin(t * 0.21 + j.ph) * 0.08,
          j.ph + t * 0.04,
          j.tilt[1] + Math.cos(t * 0.17 + j.ph) * 0.08,
        );
      }
      lit.value.copy(sun);
    },
  };
}
