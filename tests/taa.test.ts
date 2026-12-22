import { describe, expect, it } from "bun:test";
import * as THREE from "three";
import { NUDGES, Temporal } from "../src/lib/taa";

/** The upscaler nudges the camera a part of a pixel each frame; it must put it back, and average to nothing. */
describe("temporal anti-aliasing (V78)", () => {
  it("nudges stay inside a pixel and balance out", () => {
    let x = 0;
    let y = 0;
    for (const [a, b] of NUDGES) {
      expect(Math.abs(a)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(b)).toBeLessThanOrEqual(0.5);
      x += a / NUDGES.length;
      y += b / NUDGES.length;
    }
    expect(Math.abs(x)).toBeLessThan(0.05);
    expect(Math.abs(y)).toBeLessThan(0.05);
  });

  it("moves the picture by the nudge, in small pixels, and steadies the camera after", () => {
    const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
    cam.position.set(1, 2, 3);
    cam.lookAt(0, 0, -5);
    cam.updateMatrixWorld();
    const p = new THREE.Vector3(0.4, 0.3, -5);
    const before = p.clone().project(cam);
    const clean = cam.projectionMatrix.clone();
    const taa = new Temporal();
    taa.setSize(960, 540, 1920, 1080);
    taa.nudge(cam);
    const after = p.clone().project(cam);
    expect(((after.x - before.x) / 2) * 960).toBeCloseTo(NUDGES[0][0], 3);
    expect(((after.y - before.y) / 2) * 540).toBeCloseTo(NUDGES[0][1], 3);
    taa.steady(cam);
    expect(cam.projectionMatrix.equals(clean)).toBe(true);
  });

  it("a still camera maps every point back to where it was", () => {
    const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    cam.updateMatrixWorld();
    const taa = new Temporal();
    taa.setSize(100, 100, 100, 100);
    taa.nudge(cam);
    taa.steady(cam);
    taa.nudge(cam);
    const back = taa.mat.uniforms.uBack.value as THREE.Matrix4;
    const t = Math.tan(THREE.MathUtils.degToRad(20));
    const v = new THREE.Vector4(0.5 * t * 7, -0.25 * t * 7, -7, 1).applyMatrix4(back);
    expect(v.x / v.w).toBeCloseTo(0.5, 5);
    expect(v.y / v.w).toBeCloseTo(-0.25, 5);
  });
});
