/**
 * The light of one afternoon, evening and night, as it reaches the reef (V83). The sun goes down through
 * the dive; under water it always seems high, because the surface bends its light downwards. The last scene
 * has no moon (V91): corals spawn in the dark between sunset and moonrise, some nights after it was full
 * (Lin et al., PNAS 2021). There is starlight, and the diver's own lamp.
 */
import * as THREE from "three";
import { airUniforms } from "./surface";
import { nightAt, sunHeightAt } from "./layout";
import { sea } from "./sea";

const mix = THREE.MathUtils.lerp;
const ss = THREE.MathUtils.smoothstep;
/** Where the sun stands along the horizon: ahead and to the right, so light comes from the side. */
const SUN_AT = new THREE.Vector2(0.84, -0.54).normalize();
const MOON = new THREE.Vector3(-0.1, 0.72, -0.69).normalize();

export function buildLight(scene: THREE.Scene, lite: boolean) {
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x445544, 1);
  scene.add(sun, sun.target, hemi);
  const noon = new THREE.Color(1, 0.96, 0.88);
  const low = new THREE.Color(1, 0.62, 0.32);
  const moon = new THREE.Color(0.55, 0.72, 1);
  const c = new THREE.Color();
  const A = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const zenith = {
    day: A(0.05, 0.19, 0.56),
    dusk: A(0.1, 0.16, 0.36),
    night: A(0.005, 0.01, 0.028),
  };
  const horizon = {
    day: A(0.42, 0.64, 0.86),
    dusk: A(0.95, 0.5, 0.26),
    night: A(0.012, 0.022, 0.05),
  };
  const water = {
    day: A(0.035, 0.36, 0.56),
    dusk: A(0.012, 0.1, 0.21),
    night: A(0.0022, 0.0135, 0.034),
  };
  const glow = { day: A(0.32, 0.72, 0.76), dusk: A(0.2, 0.33, 0.36), night: A(0.022, 0.06, 0.1) };
  const three = (
    out: THREE.Color,
    k: { day: THREE.Color; dusk: THREE.Color; night: THREE.Color },
    dusk: number,
    night: number,
  ) => out.copy(k.day).lerp(k.dusk, dusk).lerp(k.night, night);

  const dirAir = new THREE.Vector3();
  return {
    sun,
    hemi,
    exposure: 1,
    /** 0 by day .. 1 at night, for whatever glows. */
    night: 0,
    beams: 1,
    update(g: number) {
      const h = THREE.MathUtils.degToRad(sunHeightAt(g));
      const night = (this.night = nightAt(g));
      const dusk = ss(-sunHeightAt(g), -38, -4);
      const day = ss(sunHeightAt(g), -4, 34);
      // (Once the sun is under the horizon its last light comes from just over it.)
      const e = Math.max(h, 0.035);
      dirAir.set(SUN_AT.x * Math.cos(e), Math.sin(e), SUN_AT.y * Math.cos(e));
      const useMoon = night > 0.5;
      if (useMoon) dirAir.copy(MOON);
      airUniforms.uSunDir.value.copy(dirAir);
      // Bent at the surface (Snell): the level part shrinks by 1.333.
      const s = sea.uSunIn.value;
      s.set(dirAir.x / 1.333, 0, dirAir.z / 1.333);
      s.y = Math.sqrt(Math.max(0, 1 - s.x * s.x - s.z * s.z));
      c.copy(low).lerp(noon, ss(sunHeightAt(g), 0, 38));
      if (useMoon) c.copy(moon);
      sun.color.copy(c);
      // The sun hands over to the starlight through a moment with neither.
      const handover = Math.abs(night - 0.5) * 2;
      sun.intensity = useMoon ? 0.1 * handover : mix(0.25, 3.5, day) * (night > 0 ? handover : 1);
      airUniforms.uSunCol.value
        .copy(c)
        .multiplyScalar(useMoon ? 0.02 * handover : mix(0.7, 1, day));
      airUniforms.uDisc.value.set(0.99985, useMoon ? 0 : 60);
      airUniforms.uStars.value = night;
      airUniforms.uCloud.value = 1 - 0.7 * night;
      three(airUniforms.uZenith.value, zenith, dusk, night);
      three(airUniforms.uHorizon.value, horizon, dusk, night);
      sea.uAir.value.copy(airUniforms.uHorizon.value);
      three(sea.uWater.value, water, dusk, night);
      three(sea.uGlow.value, glow, dusk, night);
      hemi.color.setRGB(0.62, 0.82, 1).multiplyScalar(mix(mix(1.5, 0.62, dusk), 0.075, night));
      hemi.groundColor
        .setRGB(0.5, 0.6, 0.56)
        .multiplyScalar(mix(mix(0.62, 0.24, dusk), 0.03, night));
      hemi.intensity = 1;
      sea.uNet.value = useMoon ? 0 : mix(0.35, 1, day);
      this.beams = useMoon ? 0 : mix(0.3, 1, day) * (night > 0 ? handover : 1);
      // The eye (and the camera) opens up as the light goes and as the water deepens.
      this.exposure = mix(mix(1.0, 1.55, ss(g, 1.5, 6)), 2.5, dusk) * mix(1, 1.5, night);
    },
  };
}
