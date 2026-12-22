/**
 * Scroll layout of the climb, shared by the page (no three.js here) and the stage (V85).
 * Global progress g: 0..1 is the opening, then +1 per chapter, then the finale (sunrise on the summit).
 * Between two places the climb goes through cloud: there the hour and the height change unseen.
 */
export const CHAPTERS = 9;
export const FINALE_AT = 1 + CHAPTERS;
export const TOTAL = FINALE_AT + 1;
export const OPENING_VH = 3.4;
export const CHAPTER_VH = 2.4;
export const sectionVh = () => 100 + (OPENING_VH + (TOTAL - 1) * CHAPTER_VH) * 100;

export function progressAt(y: number, vh: number) {
  const open = OPENING_VH * vh;
  if (y <= open) return Math.max(0, y / open);
  return Math.min(TOTAL, 1 + (y - open) / (CHAPTER_VH * vh));
}

/** Everest's summit: 27.9881° N. The sun is placed for mid-May, when most climbs reach the top. */
const LAT = (27.9881 * Math.PI) / 180;
const DECL = (18.8 * Math.PI) / 180;
/** Unit vector to the sun at a local solar hour: x east, y up, z south. */
export function sunAt(hour: number): [number, number, number] {
  const h = ((hour - 12) * 15 * Math.PI) / 180;
  const up = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(h);
  const east = -Math.cos(DECL) * Math.sin(h);
  const south = Math.sin(LAT) * Math.cos(DECL) * Math.cos(h) - Math.cos(LAT) * Math.sin(DECL);
  return [east, up, south];
}

/** Where in a chapter (0..1) the climb is deepest in cloud, and the place changes. */
export const SWITCH = 0.2;
/** Which place is shown at progress g: 0 (opening) .. 10 (summit). */
export const placeAt = (g: number) => {
  const c = Math.min(TOTAL - 1e-6, Math.max(0, g));
  if (c < 1 + SWITCH) return 0;
  return Math.min(10, Math.floor(c - SWITCH));
};
/** How thick the cloud round the lens is, 0..1. */
export function cloudAt(g: number) {
  if (g < 1 || g >= TOTAL) return 0;
  const u = g - Math.floor(g);
  const s = (a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (u - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return s(0.05, SWITCH - 0.02) * (1 - s(SWITCH + 0.02, 0.38));
}
