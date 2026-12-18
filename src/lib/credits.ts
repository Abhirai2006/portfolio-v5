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
      },
      {
        what: "Heliconia",
        by: "Meownster",
        url: sk("heliconia-rostrata-bb7240aecc774cd388304b59dcdc7cdb"),
        licence: "CC BY 4.0",
      },
      {
        what: "Earth mound",
        by: "Chaitanya Krishnan",
        url: sk("termite-mound-1479964b7e2a4190b107a0d2e0bc2cf8"),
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
        what: "Mango tree",
        by: "stealth86",
        url: sk("mango-tree-4b186052228d43d8b3fbb63213677de8"),
        licence: "CC BY 4.0",
      },
      {
        what: "Old tree",
        by: "gelmi.com.br",
        url: sk("old-tree-5793911821d04f73926ac4ab1d46727a"),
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
        what: "Vines",
        by: "iGauravRajput",
        url: sk("vine-branch-plants-3d-model-free-80957507d8274fa7a826a0aad0355590"),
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
        what: "Pit viper and tree frog scans",
        by: "ffish.asia / floraZia.com",
        url: sk("cc0-japanese-pit-viper-5ba0e26d08aa4228bcfee60d0c63cf6a"),
        licence: "CC0",
      },
      {
        what: "Plants, bark, forest floor and sky",
        by: "Poly Haven",
        url: "https://polyhaven.com/",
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
  "The dunes, the desert sky, the Milky Way, the water and the shape of the sandstone arch",
  "The glasswing butterflies, the fig's hollow, the fireflies and the forest stream",
  "The frogs' calls, the hummingbird's wings, the singing dune's hum and the other sound effects",
];

export const LICENCE_URL: Record<Credit["licence"], string> = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
};
