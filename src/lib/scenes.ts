/**
 * Where each project lives in the worlds (V65): the still its case study opens on, and the chapters
 * that tell it. The stills are frames rendered from the worlds themselves (public/media/stills).
 * Projects without a chapter open on a scene from the cosmos or a world's opening.
 */
export type Seen = {
  world: "The Amazon" | "The Sahara";
  href: "/amazon" | "/sahara";
  chapter: string;
};
/** The page takes the colour of its scene's world. */
export type Tone = "amazon" | "sahara" | "cosmos";
export type Scene = { still: string; alt: string; tone: Tone; seen: Seen[] };

const amazon = (chapter: string): Seen => ({ world: "The Amazon", href: "/amazon", chapter });
const sahara = (chapter: string): Seen => ({ world: "The Sahara", href: "/sahara", chapter });

const SCENES: Record<string, Scene> = {
  "customer-churn-intelligence-system": {
    still: "/media/stills/churn.webp",
    alt: "A line of dromedaries crossing the dunes in the morning, one drifting away from the others",
    tone: "sahara",
    seen: [amazon("03 · The forest floor"), sahara("03 · Morning")],
  },
  "muse-students-voice": {
    still: "/media/stills/muse.webp",
    alt: "Leaf frogs calling from mossy stems over a rain pool",
    tone: "amazon",
    seen: [amazon("04 · The chorus"), sahara("04 · Late morning")],
  },
  "ro-bio": {
    still: "/media/stills/ro-bio.webp",
    alt: "A hummingbird hovering at a heliconia flower in the rainforest",
    tone: "amazon",
    seen: [amazon("05 · The flower"), sahara("05 · Noon")],
  },
  "earth-and-ethos": {
    still: "/media/stills/earth-and-ethos.webp",
    alt: "Looking up through the hollow inside a strangler fig, its roots woven like walls",
    tone: "amazon",
    seen: [amazon("06 · The hollow"), sahara("06 · Afternoon")],
  },
  arthra: {
    still: "/media/stills/arthra.webp",
    alt: "A clear spring pool among date palms in the late afternoon sun",
    tone: "sahara",
    seen: [amazon("07 · The sunbeam"), sahara("07 · Late afternoon")],
  },
  ittige: {
    still: "/media/stills/ittige.webp",
    alt: "The ruined ksar of Kenadsa beyond an oasis pool and its palms, against the sunset",
    tone: "sahara",
    seen: [amazon("08 · The nest"), sahara("08 · Sunset")],
  },
  wonderland: {
    still: "/media/stills/wonderland.webp",
    alt: "Fireflies lighting up beside a rainforest waterfall at dusk",
    tone: "amazon",
    seen: [amazon("09 · Dusk"), sahara("09 · Dusk")],
  },
  "o-patience": {
    still: "/media/stills/o-patience.webp",
    alt: "The Sahara's dunes in the pink light before dawn",
    tone: "sahara",
    seen: [],
  },
  "binary-search-visualizer": {
    still: "/media/stills/binary-search.webp",
    alt: "A giant kapok standing over the rainforest canopy in the morning",
    tone: "amazon",
    seen: [],
  },
  "git-github-viva-prep": {
    still: "/media/stills/git-viva.webp",
    alt: "A fennec fox on a dune crest at first light",
    tone: "sahara",
    seen: [],
  },
  "lab-programs": {
    still: "/media/stills/lab-programs.webp",
    alt: "The Milky Way over the Sahara at night",
    tone: "cosmos",
    seen: [],
  },
  "cpp-console-suite": {
    still: "/media/stills/cpp.webp",
    alt: "A jerboa hopping across the morning sand",
    tone: "sahara",
    seen: [],
  },
};

export function sceneFor(slug: string): Scene | undefined {
  return SCENES[slug];
}
