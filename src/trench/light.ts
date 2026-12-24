/**
 * Daylight over the trench, and what is left of it on the way down (V98). The open Pacific is far clearer and
 * bluer than a reef: red is gone within metres, green by a hundred, and the last blue at about a thousand.
 */
import * as THREE from "three";
import { airUniforms } from "./surface";
import { sunHeightAt } from "./layout";
import { sea } from "./sea";

const mix = THREE.MathUtils.lerp;
const ss = THREE.MathUtils.smoothstep;
/** Where the sun stands along the horizon: ahead and to the left. */
const SUN_AT = new THREE.Vector2(-0.62, -0.78).normalize();

export function buildLight(scene: THREE.Scene, lite: boolean) {
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445544, 1);
  scene.add(sun, sun.target, hemi);
  const A = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const noon = A(1, 0.96, 0.88);
  const low = A(1, 0.66, 0.38);
  const zenith = [A(0.045, 0.17, 0.5), A(0.09, 0.15, 0.34)];
  const horizon = [A(0.42, 0.62, 0.84), A(0.9, 0.52, 0.3)];
  const water = [A(0.014, 0.2, 0.52), A(0.01, 0.12, 0.33)];
  const glow = [A(0.26, 0.6, 0.78), A(0.2, 0.36, 0.5)];
  const dirAir = new THREE.Vector3();
  return {
    sun,
    hemi,
    exposure: 1,
    beams: 1,
    /** `y`: height of the lens (negative under water). */
    update(g: number, y: number) {
      const el = sunHeightAt(g);
      const h = THREE.MathUtils.degToRad(el);
      const dusk = 1 - ss(el, 4, 34);
      dirAir.set(SUN_AT.x * Math.cos(h), Math.sin(h), SUN_AT.y * Math.cos(h));
      airUniforms.uSunDir.value.copy(dirAir);
      const s = sea.uSunIn.value;
      s.set(dirAir.x / 1.333, 0, dirAir.z / 1.333);
      s.y = Math.sqrt(Math.max(0, 1 - s.x * s.x - s.z * s.z));
      sun.color.copy(noon).lerp(low, dusk);
      sun.intensity = mix(3.6, 1.7, dusk);
      airUniforms.uSunCol.value.copy(sun.color);
      airUniforms.uDisc.value.set(0.99985, 60);
      airUniforms.uStars.value = 0;
      airUniforms.uCloud.value = 1;
      airUniforms.uZenith.value.copy(zenith[0]).lerp(zenith[1], dusk);
      airUniforms.uHorizon.value.copy(horizon[0]).lerp(horizon[1], dusk);
      sea.uAir.value.copy(airUniforms.uHorizon.value);
      sea.uWater.value.copy(water[0]).lerp(water[1], dusk);
      sea.uGlow.value.copy(glow[0]).lerp(glow[1], dusk);
      hemi.color.setRGB(0.55, 0.8, 1).multiplyScalar(mix(1.5, 0.9, dusk));
      hemi.groundColor.setRGB(0.18, 0.36, 0.55).multiplyScalar(0.5);
      sea.uNet.value = 1;
      const deep = Math.max(0, -y);
      this.beams = ss(deep, 0.4, 2) * (1 - ss(deep, 22, 70));
      // The eye opens as the light goes; in the lamp's light it settles again.
      this.exposure = mix(1.05, 2.5, ss(deep, 8, 60)) * mix(1, 0.62, ss(deep, 66, 104));
      const gone = deep > 130;
      sun.visible = !gone;
      sun.castShadow = !gone;
    },
  };
}
