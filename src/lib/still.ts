/**
 * The light version (V102): the same walk through each world as photographs, for devices that can't run the
 * 3D or that ask for less motion. Every picture is a frame of the world itself (public/media/still, one set
 * for wide screens and one for tall ones). Titles and captions are the 3D version's own, word for word
 * (tests/still.test.ts checks that).
 */
export type StillWorld = "amazon" | "sahara" | "mariana" | "everest";
export type StillChapter = {
  where: string;
  title: string;
  tag: string;
  /** The project told here; the first two chapters are about him. */
  slug?: string;
};

const CHURN = "customer-churn-intelligence-system";
const MUSE = "muse-students-voice";

export const STILL: Record<
  StillWorld,
  { name: string; intro: string; chapters: StillChapter[]; end: string }
> = {
  amazon: {
    name: "The Amazon",
    intro: "A walk down through the rainforest",
    chapters: [
      {
        where: "The canopy",
        title: "Where it starts",
        tag: "Blue morpho butterflies, 40 m up in the kapok's crown",
      },
      {
        where: "The understory",
        title: "The night shift",
        tag: "A big snake wound round a dead limb, 9 m up",
      },
      {
        where: "The forest floor",
        title: "Who leaves the trail",
        tag: "Leaf-cutter ants carrying leaves home",
        slug: CHURN,
      },
      {
        where: "The chorus",
        title: "One voice, then many",
        tag: "Tree frogs calling, one after another",
        slug: MUSE,
      },
      {
        where: "The flower",
        title: "Sense, decide, act",
        tag: "A hummingbird feeding at a heliconia",
        slug: "ro-bio",
      },
      {
        where: "The hollow",
        title: "A house you walk into",
        tag: "Bats roosting in a strangler fig's hollow",
        slug: "earth-and-ethos",
      },
      {
        where: "The sunbeam",
        title: "Nothing hidden",
        tag: "Clearwing butterflies gathering in a shaft of sun",
        slug: "arthra",
      },
      {
        where: "The nest",
        title: "Built from what's around",
        tag: "A termite nest on the trunk of a giant kapok",
        slug: "ittige",
      },
      {
        where: "Dusk",
        title: "The first lights",
        tag: "Fireflies lighting up at dusk by a forest waterfall",
        slug: "wonderland",
      },
    ],
    end: "Fireflies over a forest stream at night",
  },
  sahara: {
    name: "The Sahara",
    intro: "One day's walk across the Sahara, from dawn to the stars",
    chapters: [
      { where: "Dawn", title: "Where it starts", tag: "A fennec fox at first light" },
      {
        where: "Early morning",
        title: "The night shift",
        tag: "A jerboa hopping home to its burrow",
      },
      {
        where: "Morning",
        title: "Who leaves the trail",
        tag: "Dromedaries walking a corridor between dunes",
        slug: CHURN,
      },
      {
        where: "Late morning",
        title: "One voice, then many",
        tag: "Sand slipping down a dune's steep face",
        slug: MUSE,
      },
      {
        where: "Noon",
        title: "Sense, decide, act",
        tag: "A dung beetle rolling its ball in a straight line",
        slug: "ro-bio",
      },
      {
        where: "Afternoon",
        title: "A house you walk into",
        tag: "A sandstone arch where the plateau meets the dunes",
        slug: "earth-and-ethos",
      },
      {
        where: "Late afternoon",
        title: "Nothing hidden",
        tag: "A spring pool among date palms",
        slug: "arthra",
      },
      {
        where: "Sunset",
        title: "Built from what's around",
        tag: "The ruined ksar of Kenadsa, Algeria, at sunset",
        slug: "ittige",
      },
      {
        where: "Dusk",
        title: "The first lights",
        tag: "The first stars over the dunes",
        slug: "wonderland",
      },
    ],
    end: "The Milky Way over the Sahara",
  },
  mariana: {
    name: "The Mariana Trench",
    intro: "One dive into the Mariana Trench, from the surface to the deepest place in the sea",
    chapters: [
      {
        where: "Twelve metres",
        title: "Where it starts",
        tag: "A humpback and her calf. They come to the Marianas in winter",
      },
      {
        where: "Two hundred metres",
        title: "The night shift",
        tag: "Jellyfish. At nightfall small animals rise from the deep to feed: the largest migration on Earth",
      },
      {
        where: "Five hundred metres",
        title: "Who leaves the shoal",
        tag: "Lanternfish, each with its own rows of lights",
        slug: CHURN,
      },
      {
        where: "Seven hundred metres",
        title: "One voice, then many",
        tag: "A siphonophore: many small animals living as one",
        slug: MUSE,
      },
      {
        where: "Nine hundred metres",
        title: "Nothing hidden",
        tag: "Cystisoma, an amphipod as clear as glass",
        slug: "arthra",
      },
      {
        where: "A thousand metres",
        title: "A house you walk into",
        tag: "A glass sponge. The pair of shrimp inside moved in small, and never leave",
        slug: "earth-and-ethos",
      },
      {
        where: "Two thousand metres",
        title: "The first lights",
        tag: "An anglerfish and its light",
        slug: "wonderland",
      },
      {
        where: "Three thousand metres",
        title: "Sense, decide, act",
        tag: "Sequoia, a chimney over 30 m tall in the Northern Marianas, modelled by the team that explored it",
        slug: "ro-bio",
      },
      {
        where: "Ten thousand metres",
        title: "Built from what's around",
        tag: "Xenophyophores: single cells that build their houses out of mud",
        slug: "ittige",
      },
    ],
    end: "The Challenger Deep. Even here, people have found a plastic bag",
  },
  everest: {
    name: "Mount Everest",
    intro: "A journey through the Everest region, from the forests below to sunrise on the summit",
    chapters: [
      {
        where: "The edge of the forest",
        title: "Where it starts",
        tag: "Himalayan tahr, with Kangtega and Thamserku behind",
      },
      {
        where: "After dark",
        title: "The night shift",
        tag: "A snow leopard keeping its distance, under Ama Dablam",
      },
      {
        where: "Over the lakes",
        title: "Who leaves the trail",
        tag: "Flying with bar-headed geese above the Gokyo lakes",
        slug: CHURN,
      },
      {
        where: "On the trail",
        title: "One voice, then many",
        tag: "A yak caravan below the great wall of Lhotse",
        slug: MUSE,
      },
      {
        where: "Warm rock",
        title: "Sense, decide, act",
        tag: "A jumping spider on a sunlit stone, Everest behind",
        slug: "ro-bio",
      },
      {
        where: "Base camp",
        title: "A house you walk into",
        tag: "A lit tent below the Khumbu Icefall",
        slug: "earth-and-ethos",
      },
      {
        where: "Inside the ice",
        title: "Nothing hidden",
        tag: "Glacier ice in the Khumbu Icefall",
        slug: "arthra",
      },
      {
        where: "On the ridge",
        title: "Built from what's around",
        tag: "A cornice, built by the wind out of snow",
        slug: "ittige",
      },
      {
        where: "Before dawn",
        title: "The first lights",
        tag: "Climbers' headlamps on the way to the summit",
        slug: "wonderland",
      },
    ],
    end: "Sunrise from the top of the world",
  },
};

/** His first portfolio, still online. */
export const EARLIER_SITE = "https://portfolio.abhirai2006.workers.dev/";

/** Picture `n` of a world: 0 the opening, 1 to 9 the chapters, 10 the end. */
export const stillSrc = (w: StillWorld, n: number, shape: "wide" | "tall") =>
  `/media/still/${w}-${String(n).padStart(2, "0")}-${shape}.webp`;
