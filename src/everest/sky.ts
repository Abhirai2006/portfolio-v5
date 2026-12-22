/**
 * The sky over the high Himalaya (V85): the same sky machine as the Sahara's, with the colours of thin,
 * clean air (nearly violet overhead, pale only at the very edge) and the Milky Way where it stands from
 * 28° N before dawn in the middle of May.
 */
import * as THREE from "three";
import { buildSky as build, type SkyKey } from "@/sahara/sky";

const K = (
  el: number,
  zenith: string,
  horizon: string,
  glow: string,
  bright: number,
  sun: string,
  sunI: number,
  exposure: number,
  night: number,
): SkyKey => ({ el, zenith, horizon, glow, bright, sun, sunI, exposure, night });

const KEYS: SkyKey[] = [
  K(-22, "#040a1c", "#0f1c3a", "#060b18", 0.62, "#000000", 0, 2.6, 1),
  K(-13, "#040b20", "#101d40", "#1b1c40", 0.55, "#000000", 0, 2.9, 0.9),
  K(-8, "#121f42", "#31406f", "#7a4a5c", 0.7, "#000000", 0, 2.5, 0.45),
  K(-3, "#22396e", "#8d7f9c", "#e07a50", 0.95, "#ff5a34", 1.1, 1.9, 0.05),
  K(0.4, "#2c4a88", "#c99c92", "#ff8a44", 0.95, "#ff8848", 2.0, 0.92, 0),
  K(4, "#305797", "#d8b5a6", "#ff9f58", 0.95, "#ffae72", 3.3, 0.95, 0),
  K(12, "#305f9f", "#c2cfde", "#ffd8a4", 1.2, "#ffdcb4", 4.2, 1.3, 0),
  K(35, "#29528f", "#a9c4e2", "#fff0d8", 1.15, "#fff3e2", 4.8, 1.2, 0),
  K(90, "#22447f", "#a2bfe0", "#fff6e8", 1.1, "#fff8ee", 5.0, 1.12, 0),
];

export const buildSky = (scene: THREE.Scene, o: { lite: boolean; pixelRatio: number }) =>
  build(scene, {
    ...o,
    keys: KEYS,
    galaxy: { pole: [-0.887, 0.285, -0.364], core: [-0.117, 0.545, 0.83] },
    desert: false,
    glare: 0.3,
  });
