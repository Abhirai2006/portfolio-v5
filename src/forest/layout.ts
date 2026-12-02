/**
 * Scroll layout of the forest, shared by the page (no three.js here) and the stage.
 * Global progress g: 0..1 is the opening, then +1 per chapter.
 */
export const CHAPTERS = 5;
export const TOTAL = 1 + CHAPTERS;
/** Scroll distance of the opening and of each chapter, in viewport heights. */
export const OPENING_VH = 4.6;
export const CHAPTER_VH = 2.4;
/** Height of the whole forest section (the sticky view adds one screen). */
export const sectionVh = () => 100 + (OPENING_VH + CHAPTERS * CHAPTER_VH) * 100;

/** Scroll offset (px) inside the section → global progress g. */
export function progressAt(y: number, vh: number) {
  const open = OPENING_VH * vh;
  if (y <= open) return Math.max(0, y / open);
  return Math.min(TOTAL, 1 + (y - open) / (CHAPTER_VH * vh));
}
