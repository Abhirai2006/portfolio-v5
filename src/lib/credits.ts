/**
 * Everything on this site made by someone else, in one place (V64). The /credits page renders it and
 * every footer links to it; CC BY works are credited there with their author, a link to the source and
 * the licence. The tests read this file to check that every shipped model, song and recording is here.
 */

export type Credit = {
  what: string;
  by: string;
  url: string;
  licence: "CC BY 4.0" | "CC0";
  /** Anything we changed or should say. */
  note?: string;
};
export type CreditGroup = { title: string; intro?: string; items: Credit[] };

const sk = (path: string) => `https://sketchfab.com/3d-models/${path}`;

export const CREDIT_GROUPS: CreditGroup[] = [
  {
    title: "The cosmos (home)",
    items: [
      {
        what: "Distant boom (recording), at the Big Bang",
        by: "Qvantor",
        url: "https://freesound.org/people/Qvantor/sounds/879260/",
        licence: "CC0",
      },
      {
        what: "Movie swell (recording), at the Big Bang",
        by: "jordivburgel",
        url: "https://freesound.org/people/jordivburgel/sounds/218524/",
        licence: "CC0",
      },
      {
        what: "Light whoosh (recording), diving into a world",
        by: "xkeril",
        url: "https://freesound.org/people/xkeril/sounds/701104/",
        licence: "CC0",
      },
      {
        what: "“Penumbra” (music)",
        by: "Scott Buckley",
        url: "https://www.scottbuckley.com.au/library/penumbra/",
        licence: "CC BY 4.0",
      },
      {
        what: "Planet, Moon and Earth maps (from NASA data)",
        by: "Solar System Scope",
        url: "https://www.solarsystemscope.com/textures/",
        licence: "CC BY 4.0",
      },
    ],
  },
  {
    title: "The Amazon",
    intro: "3D models resized and recompressed for the web.",
    items: [
      {
        what: "A water drop (recording), the frog landing",
        by: "mattfinarelli",
        url: "https://freesound.org/people/mattfinarelli/sounds/533146/",
        licence: "CC0",
      },
      {
        what: "Distant thunder (recording), at dusk",
        by: "Fission9",
        url: "https://freesound.org/people/Fission9/sounds/581125/",
        licence: "CC0",
      },
      {
        what: "Blue poison-dart frog",
        by: "Thomas Flynn",
        url: sk("dendrobates-azureus-smoothie-3d-upload-aca98957a62c404aa8a82bd6ec53805c"),
        licence: "CC BY 4.0",
      },
      {
        what: "Kapok tree",
        by: "Valery.Li",
        url: sk("ceiba-pentandra-tree-9142b8f06e384f1c9554c9b10da79d2a"),
        licence: "CC BY 4.0",
      },
      {
        what: "Blue morpho butterfly",
        by: "Qween",
        url: sk("morpho-0f2f9980584749fda6875b8ef8617b98"),
        licence: "CC BY 4.0",
      },
      {
        what: "Leaf-cutter ants",
        by: "pablocam360",
        url: sk("ant-3d2c3ebb27f34bad80c2727421abf962"),
        licence: "CC BY 4.0",
      },
      {
        what: "Hummingbird",
        by: "Animal Animator",
        url: sk("hummingbird-rigged-6-animations-open-bill-d9b448ac1025485e843d54bebf35390a"),
        licence: "CC BY 4.0",
        note: "Throat recoloured green, like the Amazon's emerald hummingbirds.",
      },
      {
        what: "Heliconia",
        by: "Meownster",
        url: sk("heliconia-rostrata-bb7240aecc774cd388304b59dcdc7cdb"),
        licence: "CC BY 4.0",
      },
      {
        what: "Bat",
        by: "ice9",
        url: sk("bat-8719886cf8f645ca9d53d766976baf9c"),
        licence: "CC BY 4.0",
      },
      {
        what: "Fig tree",
        by: "Valery.Li",
        url: sk("chinese-banyan-ficus-microcarpa-2a0dbcdf8f5d48f5ad79987c7a8170ce"),
        licence: "CC BY 4.0",
      },
      {
        what: "Mahogany tree",
        by: "Maskable",
        url: sk("mahogany-tree-model-49c224f1a46f46b48462b5c0c13022df"),
        licence: "CC BY 4.0",
      },
      {
        what: "Jungle tree",
        by: "gelmi.com.br",
        url: sk("jungle-tree-b760147faadf41eabb2bb6cb85274d8a"),
        licence: "CC BY 4.0",
      },
      {
        what: "Palm tree",
        by: "Next Spring",
        url: sk("realistic-palm-tree-4-free-917c18d6b2d04d33950dea6e20bc074f"),
        licence: "CC BY 4.0",
      },
      {
        what: "Mossy branch scan",
        by: "ScanForgeFAB",
        url: sk(
          "tree-broken-mossy-branch-pbr-photogrammetry-free-d49fb529bcef4e2fbc03c4f5dd96b08f",
        ),
        licence: "CC BY 4.0",
      },
      {
        what: "Tiger striped leaf frog scan",
        by: "Peter Linejung",
        url: sk("tiger-striped-leaf-frog-6b65920cb9244bca9dedd625820e249b"),
        licence: "CC BY 4.0",
        note: "Taken off its branch and set on stems drawn in code.",
      },
      {
        what: "“ANACONDA”, the snake in the understory",
        by: "Cenker Turhan",
        url: sk("anaconda-9c0539290c554dc4b7a03885c0ef4815"),
        licence: "CC BY 4.0",
        note: "Its pose frozen, its tree left out, textures made smaller.",
      },
      {
        what: "Plants, bark, rock, mud, forest floor and the forest's light",
        by: "Poly Haven",
        url: "https://polyhaven.com/",
        licence: "CC0",
      },
      {
        what: "“Rock Face 01”, “Rock Face 02” and “Rock Face” scans, the waterfall's cliff",
        by: "Dario Barresi, Rico Cilliers and Greg Zaal (Poly Haven)",
        url: "https://polyhaven.com/a/rock_face_01",
        licence: "CC0",
        note: "Simplified; greyed, wetted and mossed in code.",
      },
      {
        what: "Mossy stones and ferns at the waterfall",
        by: "Kless Gyzen, Rob Tuytel and Rico Cilliers (Poly Haven)",
        url: "https://polyhaven.com/a/rock_moss_set_02",
        licence: "CC0",
      },
      {
        what: "“Memories of Stone” (music)",
        by: "Scott Buckley",
        url: "https://www.scottbuckley.com.au/library/memories-of-stone/",
        licence: "CC BY 4.0",
      },
      {
        what: "Rainforest morning (recording)",
        by: "Felix Blume",
        url: "https://freesound.org/people/felix.blume/sounds/676675/",
        licence: "CC0",
      },
      {
        what: "Waterfall on the Rorota trail, French Guiana (recording)",
        by: "Felix Blume",
        url: "https://freesound.org/people/felix.blume/sounds/868968/",
        licence: "CC0",
      },
      {
        what: "Night at the Nouragues station, French Guiana (recording)",
        by: "Clément Baudet",
        url: "https://freesound.org/people/Cl%C3%A9ment_Baudet/sounds/871624/",
        licence: "CC0",
      },
    ],
  },
  {
    title: "The Sahara",
    intro: "3D models resized and recompressed for the web.",
    items: [
      {
        what: "Camel grunt (field recording)",
        by: "craigsmith",
        url: "https://freesound.org/people/craigsmith/sounds/437937/",
        licence: "CC0",
      },
      {
        what: "Shimmer glass (recording), the shooting star",
        by: "Dasgoat",
        url: "https://freesound.org/people/Dasgoat/sounds/361704/",
        licence: "CC0",
      },
      {
        what: "Fennec fox (animated)",
        by: "animalanimator.com",
        url: "https://animalanimator.com/free-3d-animated-fennec-fox/",
        licence: "CC BY 4.0",
      },
      {
        what: "Jerboa",
        by: "yanix",
        url: sk("jerboa-6363f60e2f7c47cd8ac387469d63ca84"),
        licence: "CC BY 4.0",
      },
      {
        what: "Dromedary",
        by: "planeta-elefante",
        url: sk("dromedary-3e1ddd35d0f045ab84177f6f68678ef3"),
        licence: "CC BY 4.0",
      },
      {
        what: "Dung beetle (Scarabaeus sacer)",
        by: "Erina eka syaharani",
        url: sk("dung-beetle-scarabaeus-sacer-946087d0723744958019d559b71fa53c"),
        licence: "CC BY 4.0",
      },
      {
        what: "Ruin of the old Ksar of Kenadsa, Algeria (photogrammetry scan)",
        by: "mtamali",
        url: sk("ruin-of-the-old-ksar-of-kenadsa-cbe2cc8ee80f4afb8bbfecf8c2cc5023"),
        licence: "CC BY 4.0",
        note: "Floating fragments removed, stray sky-coloured texels painted out.",
      },
      {
        what: "“Cliff Side” rock scan, on the sandstone arch",
        by: "James Ray Cock, Dario Barresi and Jenelle van Heerden (Poly Haven)",
        url: "https://polyhaven.com/a/cliff_side",
        licence: "CC0",
      },
      {
        what: "Sandstone outcrop scan, round the arch",
        by: "GoochFauxRock",
        url: sk("sandstone-mesa-megascan-4dd149fe9b094675b5b4036df830665e"),
        licence: "CC BY 4.0",
        note: "Simplified, and set into the sand in several sizes.",
      },
      {
        what: "Boulder and stone scans, from the Namaqualand set",
        by: "Poly Haven",
        url: "https://polyhaven.com/a/namaqualand_boulder_02",
        licence: "CC0",
      },
      {
        what: "Date palm",
        by: "evolveduk",
        url: sk("date-palm-11acf710e6c149daa8d6fb8cdc5d087f"),
        licence: "CC BY 4.0",
      },
      {
        what: "“And Then We Rest” (music)",
        by: "Scott Buckley",
        url: "https://www.scottbuckley.com.au/library/and-then-we-rest/",
        licence: "CC BY 4.0",
      },
      {
        what: "Desert wind, recorded on Fuerteventura",
        by: "Benbojangles",
        url: "https://freesound.org/people/Benbojangles/sounds/457159/",
        licence: "CC0",
      },
      {
        what: "Flowing sand (recording)",
        by: "Vrymaa",
        url: "https://freesound.org/people/Vrymaa/sounds/825860/",
        licence: "CC0",
      },
    ],
  },
];

/** Made here, not credited to anyone else. */
export const MADE_IN_CODE = [
  "The Big Bang, the galaxies and the stars of the cosmos",
  "The dunes, the desert sky, the Milky Way, the water, the reeds and dune grass, and the sandstone arch and its ledges",
  "The clearwing butterflies, the hollow fig, the termites' nest, the canopy, the fireflies, the stream and the water of its fall",
  "The frogs' calls, the hummingbird's wings, the singing dune's hum and the other sound effects",
];

export const LICENCE_URL: Record<Credit["licence"], string> = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
};
