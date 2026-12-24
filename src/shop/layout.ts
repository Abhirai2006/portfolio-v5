/**
 * The figure shop (V95): where everything stands. Metres; the shop front is the plane z = 0 and the street
 * is on the positive side. Left and right are as seen from the street.
 */
/** 0 street · 1 left window · 2 right window · 3 inside · 4 the big one · 5, 6 shelves · 7 the boxes · 8 merch · 9 manga */
export const STOPS = 10;
export const TOTAL = STOPS - 1;
const VH_PER_STOP = 115;
export const sectionVh = () => TOTAL * VH_PER_STOP + 100;

export const SHOP = {
  half: 3.12, // half the width inside
  back: -10.6,
  ceiling: 3.3,
  door: 0.74, // half the doorway
  window: { from: 0.82, to: 3.08, sill: 0.56, top: 2.3, deep: 1.0 },
} as const;
/** The shelves along the left wall: heights, and the middle of each stop. */
export const SHELF = {
  y: [0.7, 1.16, 1.62],
  front: -2.6,
  deep: 0.46,
  from: -1.6,
  to: -7.9,
  bays: [-3.1, -6.4],
};
/** The round stand in the middle of the room. */
export const STAND = { x: 0.78, z: -4.6, r: 0.8, h: 0.36 };

export type Item = {
  /** File in public/3d/shop. */
  file: string;
  /** Whose it is (src/data/anime.ts). */
  anime: string;
  /** What it is, in words. */
  name: string;
  stop: 1 | 2 | 4 | 5 | 6;
  /** Along the window or shelf from its middle (to the right as you look), metres. */
  x: number;
  /** Windows: height of its plinth, and how far back it stands. Shelves: which one (0 is the lowest). */
  up: number;
  back?: number;
  /** Height it is shown at, metres. */
  tall: number;
  /** Turn, radians. */
  turn?: number;
  /** Lay it over: radians about x, then z. */
  tip?: [number, number];
  /** Parts of the file to leave out. */
  drop?: string;
  /** No stand (it has its own). */
  bare?: boolean;
  /** Plays its own movement. */
  moves?: boolean;
  /** Its own colour, when the file has none. */
  paint?: number;
  /** Its colours were saved as they look, not as light: put them right. */
  deep?: boolean;
  /** Light it gives off from its own picture, 0..1 (for dark or unlit ones). */
  lift?: number;
};
