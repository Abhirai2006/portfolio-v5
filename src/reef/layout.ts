/**
 * Scroll layout of the reef, shared by the page (no three.js here) and the stage (V83).
 * Global progress g: 0..1 is the opening (at the surface), then +1 per chapter, then the finale (night).
 * One dive: down the reef's slope from the sunlit surface, the afternoon running out on the way, and
 * night by the time the corals spawn.
 */
export const CHAPTERS = 9;
export const FINALE_AT = 1 + CHAPTERS;
export const TOTAL = FINALE_AT + 1;
export const OPENING_VH = 3.6;
export const CHAPTER_VH = 2.4;
export const sectionVh = () => 100 + (OPENING_VH + (TOTAL - 1) * CHAPTER_VH) * 100;

export function progressAt(y: number, vh: number) {
  const open = OPENING_VH * vh;
  if (y <= open) return Math.max(0, y / open);
  return Math.min(TOTAL, 1 + (y - open) / (CHAPTER_VH * vh));
}

/** Height of the sun over the horizon (degrees) at each whole g: mid-afternoon to dusk, then night. */
const SUN = [54, 50, 46, 42, 37, 32, 26, 19, 11, 3, -7, -24];

export function sunHeightAt(g: number) {
  const c = Math.min(SUN.length - 1, Math.max(0, g));
  const i = Math.min(SUN.length - 2, Math.floor(c));
  return SUN[i] + (SUN[i + 1] - SUN[i]) * (c - i);
}

/**
 * What the depth gauge reads, metres. It is the lens's own depth as far as the terrace; the deep is drawn
 * nearer than it is (nothing can be seen on the way), and stands for six hundred metres: all the animals there live at that depth.
 */
export function depthAt(g: number, lens: number) {
  const t = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (g - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const down = t(9.08, 9.36) * (1 - t(10.04, 10.34));
  const near = Math.min(45, Math.max(0, lens));
  return near + (600 - near) * down;
}

/** 0 by day, 1 at night: how far starlight has taken over from the sun. */
export function nightAt(g: number) {
  const t = Math.min(1, Math.max(0, (g - 9.15) / 1.05));
  return t * t * (3 - 2 * t);
}
