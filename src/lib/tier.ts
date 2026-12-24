/**
 * How much 3D this device gets (V56), shared by the cosmos (/), the forest (/amazon), the
 * Sahara (/sahara), the Mariana Trench (/mariana) and Everest (/everest).
 *
 *   static  no WebGL 2, reduced motion, or WebGL drawn in software (no real GPU): the still page
 *   lite    phones and small screens, low memory, and integrated or entry-level GPUs
 *           (Intel, AMD's built-in Radeon Graphics, NVIDIA MX, phone GPUs)
 *   high    everything else
 *
 * ?tier=static|lite|high forces one (debug and screenshots). Some browsers (Brave, Safari) hide the
 * GPU's name; then this falls back to screen size and memory, and the stages also lower their
 * resolution on their own when frames come too slowly (see `adaptiveResolution`).
 */
export type Tier = "high" | "lite" | "static";

const SOFTWARE = /swiftshader|llvmpipe|softpipe|microsoft basic render/;
const WEAK_GPU =
  /intel|\bmx ?\d{3}\b|radeon(\(tm\))? graphics|radeon vega|vega \d+ graphics|mali|adreno|powervr/;

export function pickTier(): Tier {
  const q = new URLSearchParams(location.search).get("tier");
  if (q === "static" || q === "lite" || q === "high") return q;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  let gpu = "";
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "static";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    gpu = String(
      gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "",
    ).toLowerCase();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return "static";
  }
  if (SOFTWARE.test(gpu)) return "static";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = matchMedia("(max-width: 820px)").matches || matchMedia("(pointer: coarse)").matches;
  if (small || (nav.deviceMemory ?? 8) <= 4 || WEAK_GPU.test(gpu)) return "lite";
  return "high";
}

/**
 * Watches frame times and lowers the drawing resolution while frames are slow (under ~30 per second),
 * down to `floor` (a device-pixel ratio). It never raises it again, so the picture does not pump.
 * Call `tick(dt)` once a frame with the frame's duration in seconds; it calls `apply(ratio)` on a change.
 */
export function adaptiveResolution(start: number, apply: (ratio: number) => void, floor = 0.6) {
  let ratio = start;
  let sum = 0;
  let n = 0;
  let skip = 30; // the first frames include shader compiles and texture uploads
  return {
    tick(dt: number) {
      if (skip > 0) {
        skip--;
        return;
      }
      if (dt <= 0 || dt > 1) return; // a hidden tab or a pause, not a slow frame
      sum += dt;
      n++;
      if (n < 45) return;
      const avg = sum / n;
      sum = 0;
      n = 0;
      if (avg > 1 / 30 && ratio > floor) {
        ratio = Math.max(floor, ratio * 0.8);
        apply(ratio);
        skip = 20;
      }
    },
  };
}
