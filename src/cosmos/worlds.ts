/**
 * The four worlds on the Earth chooser (V33, V47): each sits on its real place on the globe.
 * Coordinates are degrees (north and east positive) and are never written on the page.
 * The Amazon and the Sahara are built (V60); the others show "Coming soon" and do not dive (V47).
 */
export type World = {
  id: "amazon" | "sahara" | "reef" | "everest";
  name: string;
  lat: number;
  lon: number;
  /** Where the dive lands, or null while the world is still being built. */
  href: string | null;
};

/** The forest stays at "/" until the cosmos takes over the home page; then it moves to /amazon (V34). */
export const AMAZON_HREF = "/amazon";
/** The second world: one day across the dunes (V60). */
export const SAHARA_HREF = "/sahara";

export const WORLDS: World[] = [
  // The heart of the Amazon basin, west of Manaus, Brazil.
  { id: "amazon", name: "Amazon rainforest", lat: -3.4, lon: -62.2, href: AMAZON_HREF },
  // The central Sahara, between the Hoggar and Tibesti mountains.
  { id: "sahara", name: "Sahara", lat: 23.4, lon: 13, href: SAHARA_HREF },
  // The middle of the Great Barrier Reef, off Queensland, Australia.
  { id: "reef", name: "Great Barrier Reef", lat: -18.3, lon: 147.7, href: null },
  // The summit of Mount Everest, on the Nepal–China border.
  { id: "everest", name: "Mount Everest", lat: 27.988, lon: 86.925, href: null },
];
