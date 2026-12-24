/**
 * Scroll layout of the dive (V98), shared by the page (no three.js here) and the stage.
 * Global progress g: 0..1 is the opening at the surface, then +1 per chapter, then the finale: the bottom
 * of the Challenger Deep, the deepest place there is. One way only: down.
 */
export const CHAPTERS = 9;
export const FINALE_AT = 1 + CHAPTERS;
export const TOTAL = FINALE_AT + 1;
/** How much scroll each step of g takes, in screens. (The last fall, over seven kilometres, takes longer.) */
export const LENGTHS = [4, 2.9, 2.9, 2.9, 2.9, 2.9, 2.9, 3.6, 3.2, 5.6, 4];
export const sectionVh = () => 100 + LENGTHS.reduce((a, b) => a + b, 0) * 100;

export function progressAt(y: number, vh: number) {
  let left = Math.max(0, y) / vh;
  for (let i = 0; i < LENGTHS.length; i++) {
    if (left <= LENGTHS[i]) return i + left / LENGTHS[i];
    left -= LENGTHS[i];
  }
  return TOTAL;
}

/**
 * Three places are ledges on the wall of the trench (V100): 06, 08 and 09. Nothing sinks through the sea
 * floor, so to go on the lens backs off over the ledge's edge first and then goes down along the cliff.
 */
export const LEDGES = [6, 8, 9];
/** How much of a chapter is the way to its place: longer from a ledge, and longest for the last chapter. */
export const fallOf = (k: number) => (k === 9 ? 0.62 : LEDGES.includes(k - 1) ? 0.54 : 0.42);

/**
 * Where the lens stands at the end of each step: metres below the surface in the scene, and in the sea. The
 * scene is far shorter than the sea: in the dark between two places nothing can be seen but falling snow.
 */
export const STOPS: { y: number; depth: number }[] = [
  { y: -1.3, depth: 1 },
  { y: -11, depth: 12 },
  { y: -58, depth: 200 },
  { y: -104, depth: 520 },
  { y: -142, depth: 720 },
  { y: -178, depth: 900 },
  { y: -216, depth: 1000 },
  { y: -256, depth: 2000 },
  { y: -306, depth: 3292 },
  // (Half-way down the last fall, the deepest-living fish.)
  { y: -346, depth: 7966 },
  { y: -392, depth: 10641 },
  { y: -430, depth: 10935 },
];

/** What the gauge reads for a lens `y` metres up or down. */
export function depthAt(y: number) {
  if (y >= STOPS[0].y) return Math.max(0, -y);
  for (let i = 1; i < STOPS.length; i++)
    if (y >= STOPS[i].y) {
      const a = STOPS[i - 1];
      const b = STOPS[i];
      return a.depth + ((a.y - y) / (a.y - b.y)) * (b.depth - a.depth);
    }
  return STOPS[STOPS.length - 1].depth;
}

/**
 * Marks on the way down, each shown while the gauge is near it. Sources: light zones and the average depth
 * (NOAA Ocean Exploration), the hadal zone (Woods Hole), Everest's height (2020 survey, 8,849 m), the plastic
 * bag (Guinness World Records, from JAMSTEC's deep-sea debris records, 10,898 m).
 */
export const MARKS: { from: number; to: number; text: string }[] = [
  { from: 150, to: 330, text: "The last of the daylight" },
  { from: 985, to: 1340, text: "No sunlight reaches below here" },
  { from: 3420, to: 4700, text: "The average depth of the ocean is 3,682 m" },
  { from: 5900, to: 7300, text: "The hadal zone, named after Hades" },
  { from: 7600, to: 8076, text: "The Mariana snailfish. One was caught at 7,966 m" },
  { from: 8500, to: 9700, text: "As deep as Everest is high: 8,849 m" },
  { from: 10880, to: 10936, text: "The deepest place in the sea" },
];

/** Height of the sun over the horizon (degrees) by g: late afternoon, then evening. */
export function sunHeightAt(g: number) {
  const k = [44, 40, 26, 6];
  const c = Math.min(k.length - 1, Math.max(0, g));
  const i = Math.min(k.length - 2, Math.floor(c));
  return k[i] + (k[i + 1] - k[i]) * (c - i);
}
