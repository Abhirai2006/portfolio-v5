/**
 * The sky over the high Himalaya (V85): the same sky machine as the Sahara's, with the colours of thin,
 * clean air (nearly violet overhead, pale only at the very edge; after photographs of Himalayan sunsets, V101) and the Milky Way where it stands from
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
  K(-8, "#101f46", "#3a3f78", "#a0466a", 0.75, "#000000", 0, 2.4, 0.4),
  K(-3, "#1d3a74", "#70588f", "#ff6a38", 0.95, "#ff4a22", 1.3, 1.6, 0.04),
  K(0.4, "#1a448c", "#d9805c", "#ff7a2c", 0.92, "#ff7a3c", 3.1, 1.0, 0),
  K(4, "#1f5099", "#e6a273", "#ff9440", 0.9, "#ffa264", 3.9, 0.84, 0),
  K(12, "#2d5b9c", "#cdc3c2", "#ffc680", 1.1, "#ffd0a0", 4.3, 1.15, 0),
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
    cirrus: 1,
  });
