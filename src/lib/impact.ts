/**
 * Impact frames (V67), as in anime: at a big moment the picture snaps for a split second to inverted
 * ink, then to stark black and white with speed lines bursting from the point of impact, then back.
 *
 * The page's main content (the WebGL scene with it) takes a CSS filter for each frame, and a layer above
 * it draws the speed lines. About a fifth of a second; each moment fires once as the visitor scrolls forwards
 * through it, never repeating quickly (no strobing). Off for visitors who ask for reduced motion.
 */

let busy = false;

/** x, y: where the impact is, as fractions of the viewport (0..1). */
export function impactFrame(at: { x: number; y: number } = { x: 0.5, y: 0.5 }) {
  if (typeof window === "undefined" || busy) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  busy = true;
  const el = document.createElement("div");
  el.className = "impact";
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--ix", `${(at.x * 100).toFixed(1)}%`);
  el.style.setProperty("--iy", `${(at.y * 100).toFixed(1)}%`);
  el.innerHTML = '<i class="impact-lines"></i>';
  document.body.appendChild(el);
  const scene = (document.querySelector("main") ?? document.body) as HTMLElement;
  const frame = (f: string) => {
    el.dataset.f = f;
    scene.dataset.impact = f;
  };
  // Frame 1: inverted ink. Frame 2: stark black and white with lines. Then gone.
  frame("1");
  setTimeout(() => frame("2"), 70);
  setTimeout(() => frame("3"), 150);
  setTimeout(() => {
    el.remove();
    delete scene.dataset.impact;
    // Re-armed after a pause, so two moments can never strobe.
    setTimeout(() => (busy = false), 900);
  }, 230);
}

/**
 * Watches one moment on a progress scale: fires the first time the progress passes `at` going forwards,
 * and re-arms only after the visitor has gone back well before it.
 */
export function crossing(at: number, fire: () => void, rearm = 0.25) {
  let last = -Infinity;
  let armed = true;
  return (p: number) => {
    if (armed && last < at && p >= at && p - last < 0.5) {
      armed = false;
      fire();
    }
    if (!armed && p < at - rearm) armed = true;
    last = p;
  };
}
