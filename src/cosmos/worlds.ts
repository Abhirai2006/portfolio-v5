/**
 * The four worlds on the Earth chooser (V33, V47): each sits on its real place on the globe.
 * Coordinates are degrees (north and east positive) and are never written on the page.
 * All four are built: the Amazon, the Sahara (V60), the Mariana Trench (V98) and Everest (V85). A world with no
 * `href` would show "Coming soon" and not dive (V47).
 */
export type World = {
  id: "amazon" | "sahara" | "mariana" | "everest";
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
/** The third world: one dive into the Mariana Trench (V98). */
export const MARIANA_HREF = "/mariana";
/** The fourth world: a journey through the Everest region (V85). */
export const EVEREST_HREF = "/everest";

export const WORLDS: World[] = [
  // The heart of the Amazon basin, west of Manaus, Brazil.
  { id: "amazon", name: "Amazon rainforest", lat: -3.4, lon: -62.2, href: AMAZON_HREF },
  // The central Sahara, between the Hoggar and Tibesti mountains.
  { id: "sahara", name: "Sahara", lat: 23.4, lon: 13, href: SAHARA_HREF },
  // The Challenger Deep, at the southern end of the Mariana Trench, in the western Pacific.
  { id: "mariana", name: "Mariana Trench", lat: 11.37, lon: 142.6, href: MARIANA_HREF },
  // The summit of Mount Everest, on the Nepal–China border.
  { id: "everest", name: "Mount Everest", lat: 27.988, lon: 86.925, href: EVEREST_HREF },
];
