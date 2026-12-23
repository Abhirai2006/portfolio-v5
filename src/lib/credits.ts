/**
 * Everything on this site made by someone else, in one place (V64). The /credits page renders it and
 * every footer links to it; CC BY works are credited there with their author, a link to the source and
 * the licence. The tests read this file to check that every shipped model, song and recording is here.
 */

export type Credit = {
  what: string;
  by: string;
  url: string;
  licence: "CC BY 4.0" | "CC0" | "Copernicus Sentinel" | "Copernicus DEM";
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
  {
    title: "The Great Barrier Reef",
    intro:
      "3D models cut from their stands, resized and recompressed for the web. The museum corals are bare skeletons; their living colours were added here.",
    items: [
      {
        what: "Flatback sea turtle",
        by: "DigitalLife3D",
        url: sk("model-53a-flatback-sea-turtle-442372b7f02b4730882d41d959726156"),
        licence: "CC BY 4.0",
        note: "Its swimming was added here.",
      },
      {
        what: "Longlegged spiny lobster, Panulirus longipes (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("panulirus-longipes-d7cc2b585ad943ef81274e014e6f745b"),
        licence: "CC0",
      },
      {
        what: "Bigeye trevally (scan)",
        by: "ffish.asia / floraZia.com",
        url: sk("cc0-bigeye-trevally-c-sexfasciatus-cad0abfc668e4e3486e930491ac0d840"),
        licence: "CC0",
        note: "Rebuilt as a light model, swimming.",
      },
      {
        what: "Marr's fusilier (scan)",
        by: "ffish.asia / floraZia.com",
        url: sk("cc0-marrs-fusilier-pterocaesio-marri-92f1087e0876429ab90283351ffe7c7b"),
        licence: "CC0",
        note: "Rebuilt as a light model, swimming.",
      },
      {
        what: "Goniastrea favulus, the coral up close (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("goniastrea-favulus-526ede8a83f943ee868d6991a6d5a533"),
        licence: "CC0",
      },
      {
        what: "Seriatopora hystrix (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("seriatopora-hystrix-b6be88ce19e14e5bb038918d111430d5"),
        licence: "CC0",
      },
      {
        what: "Pocillopora damicornis (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("pocillopora-damicornis-925b1db06f1d407f8bbca23d91031049"),
        licence: "CC0",
      },
      {
        what: "Acropora valenciennesi (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("acropora-valenciennesi-ad2212f48b0047809101354d096a8302"),
        licence: "CC0",
      },
      {
        what: "Madrepora formosa (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("madrepora-formosa-a45268ba13fd4397b40a1c36f1554c7c"),
        licence: "CC0",
      },
      {
        what: "Porites lobata (museum scan)",
        by: "The Smithsonian Institution",
        url: sk("porites-lobata-4937f33d2ee04d8a97f6fa081bc02ccb"),
        licence: "CC0",
      },
      {
        what: "Table coral, Acropora no. 8 (scan)",
        by: "renataferrari",
        url: sk("tabulate-acropora-spp-8-2014-1364b7bac06544f6972d7b81b5b87542"),
        licence: "CC BY 4.0",
      },
      {
        what: "Table coral, Acropora no. 12 (scan)",
        by: "renataferrari",
        url: sk("tabulate-acropora-spp-12-2015-9e54ccc0d5ff48e0aa7849fc44d02e11"),
        licence: "CC BY 4.0",
      },
      {
        what: "Purple finger coral, “Coral A2-7” (scan)",
        by: "johnturnbull",
        url: sk("coral-a2-7-5cae09cc135d4e7dade519c4f9e6c2b9"),
        licence: "CC BY 4.0",
      },
      {
        what: "Boulder corals, “Coral 15-9” (scan)",
        by: "johnturnbull",
        url: sk("coral-15-9-7492db951f764a05bc8c4a9821eed568"),
        licence: "CC BY 4.0",
      },
      {
        what: "Gardineroseris planulata, a living colony (scan)",
        by: "TheRLab",
        url: sk("gardineroseris-planulata-underwater-colony-2fa2dcffadf94afd8b7e6f141ddecda0"),
        licence: "CC BY 4.0",
      },
      {
        what: "Porites lobata, a living colony (scan)",
        by: "TheRLab",
        url: sk("porites-lobata-underwater-colony-408891242fd647309393f80949210278"),
        licence: "CC BY 4.0",
      },
      {
        what: "Mantis shrimp",
        by: "all of life",
        url: sk("mantis-shrimp-2188d3e3dc3e446590d17eb7bbe67391"),
        licence: "CC BY 4.0",
        note: "Its movements were added here.",
      },
      {
        what: "Clownfish",
        by: "zixisun02",
        url: sk("clownfish-47ba2679d91a4f14b3fc0bf8e3805af5"),
        licence: "CC BY 4.0",
        note: "Its swimming was added here.",
      },
      {
        what: "Moon jellyfish (animated)",
        by: "n-",
        url: sk("simple-moon-jellyfish-baked-animation-3d911c511f2744ec9bfb99d46d2d6e14"),
        licence: "CC BY 4.0",
        note: "New clear materials.",
      },
      {
        what: "Decorator crab (scan)",
        by: "MontereyBayAquariumEducation",
        url: sk("decorator-crab-1fbc15a27b1f4f17880a0286dbd76493"),
        licence: "CC BY 4.0",
        note: "Extra seaweed and sponge added here.",
      },
      {
        what: "Fishing boat",
        by: "Dominik Biały",
        url: sk("fishing-ship-game-ready-asset-f791868a8b5f4996a49a3c8cd99336f6"),
        licence: "CC BY 4.0",
        note: "Its number was painted out; the flag was drawn here.",
      },
      {
        what: "The old wreck: the Robert Gaskin, a barque (scanned under water)",
        by: "Christian Rémillard",
        url: sk("robert-gaskin-wreck-1916420a764c4e73b754755d7f2780ce"),
        licence: "CC BY 4.0",
        note: "She lies in the St Lawrence River in Canada, not here.",
      },
      {
        what: "Manta ray",
        by: "Robert_the_whale",
        url: sk("manta-ray-494e827d52dc486db358cae3523b3a2a"),
        licence: "CC BY 4.0",
        note: "Its swimming was added here.",
      },
      {
        what: "Blacktip reef shark",
        by: "Lais.Marques",
        url: sk("blacktip-reef-shark-a52bb96c5a0c4157b49982471f8902b0"),
        licence: "CC BY 4.0",
      },
      {
        what: "Humpback whale",
        by: "Connlan_Immure",
        url: sk("humpback-whale-idle-bd64878acb0844b2be796ee91855c69e"),
        licence: "CC BY 4.0",
      },
      {
        what: "Anglerfish",
        by: "Abby_Holzworth1",
        url: sk("anglerfish-5e2f4b2d2e1a4613a008b6caaf40d50c"),
        licence: "CC BY 4.0",
        note: "Its lamp was lit here.",
      },
      {
        what: "Dumbo octopus",
        by: "APO",
        url: sk("opisthoteuthidae-dumbo-octopus-b798bba56507441fb9abf959128f5f26"),
        licence: "CC BY 4.0",
        note: "Its swimming was added here.",
      },
      {
        what: "Nautilus",
        by: "Chenchanchong",
        url: sk("nautilus-e5b5085369674ed28354d2a08f027d91"),
        licence: "CC BY 4.0",
      },
      {
        what: "Giant isopod (scan)",
        by: "ffish.asia / floraZia.com",
        url: sk("cc0-giant-isopod-b-doederleinii-3979c291d1f9454c90851efe291eab60"),
        licence: "CC0",
      },
      {
        what: "Crushed plastic bottles",
        by: "viraj chavan",
        url: sk("crushed-plastic-bottle-0262aab0829a47d48cae63c21dd6f9bc"),
        licence: "CC BY 4.0",
      },
      {
        what: "Lost fishing net",
        by: "cozee4sure",
        url: sk("fishing-net-cbb4bfc4e5654500a70dfe72ffc0ce0a"),
        licence: "CC BY 4.0",
      },
      {
        what: "“Coral Mud 01” ground scan, on the reef's rock",
        by: "Rob Tuytel (Poly Haven)",
        url: "https://polyhaven.com/a/coral_mud_01",
        licence: "CC0",
      },
      {
        what: "“Shell Floor 01” ground scan, on the sand",
        by: "Rob Tuytel (Poly Haven)",
        url: "https://polyhaven.com/a/shell_floor_01",
        licence: "CC0",
      },
      {
        what: "“Reverie” (music)",
        by: "Scott Buckley",
        url: "https://www.scottbuckley.com.au/library/reverie/",
        licence: "CC BY 4.0",
      },
      {
        what: "The crackle of a sea floor (hydrophone recording, off Hvar, Croatia)",
        by: "KaleidacousticsAudio",
        url: "https://freesound.org/people/KaleidacousticsAudio/sounds/630436/",
        licence: "CC0",
      },
      {
        what: "Sea waves heard from under water (recording)",
        by: "felix.blume",
        url: "https://freesound.org/people/felix.blume/sounds/705058/",
        licence: "CC0",
      },
      {
        what: "Small waves on a calm shore (recording)",
        by: "richwise",
        url: "https://freesound.org/people/richwise/sounds/482291/",
        licence: "CC0",
      },
      {
        what: "A dive into water (recording), going under",
        by: "bruno.auzet",
        url: "https://freesound.org/people/bruno.auzet/sounds/529794/",
        licence: "CC0",
      },
      {
        what: "A walnut cracking (recording), the mantis shrimp's blow",
        by: "SpinOpel",
        url: "https://freesound.org/people/SpinOpel/sounds/884068/",
        licence: "CC0",
      },
    ],
  },
  {
    title: "Mount Everest",
    intro:
      "The mountains are the real ones. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Contains modified Copernicus Sentinel data 2020. 3D models resized and recompressed for the web.",
    items: [
      {
        what: "The shape of the mountains (Copernicus DEM GLO-30)",
        by: "DLR and Airbus Defence and Space",
        url: "https://copernicus-dem-30m.s3.amazonaws.com/readme.html",
        licence: "Copernicus DEM",
        note: "Peaks the survey smoothed off were raised to their true heights.",
      },
      {
        what: "Where snow, rock and plants lie (Sentinel-2 image, 29 October 2020)",
        by: "European Union, Copernicus / ESA",
        url: "https://registry.opendata.aws/sentinel-2-l2a-cogs/",
        licence: "Copernicus Sentinel",
        note: "Shadows removed, and turned into a map of the ground.",
      },
      {
        what: "Himalayan tahr",
        by: "all of life",
        url: sk("himalayan-mountain-goat-a99b96b33ce144ce83d5bafbbe6f1819"),
        licence: "CC BY 4.0",
      },
      {
        what: "Himalayan stupa",
        by: "niraju",
        url: sk("himalayan-stupa-558fac1fa00c43a49f131327ea7f0245"),
        licence: "CC BY 4.0",
      },
      {
        what: "Yak",
        by: "toro ardido modelos 3d",
        url: sk("yak-f04e827e94d048d2a72116faf0f67988"),
        licence: "CC BY 4.0",
        note: "Its long coat, walk and load were added here.",
      },
      {
        what: "Goose with spread wings (as bar-headed geese)",
        by: "DPMA",
        url: sk("canada-goose-f229b7a1e58544158488a00c1bbca8fc"),
        licence: "CC BY 4.0",
        note: "A Canada goose, repainted and posed as a bar-headed goose; its flight was added here.",
      },
      {
        what: "Big cat, idling (as the snow leopard)",
        by: "MotionStreamStudios",
        url: sk("white-tiger-rigged-animated-9dd099d283e54f99b7cbd40b531b1a29"),
        licence: "CC BY 4.0",
        note: "A white tiger, given a snow leopard's coat, tail and head here.",
      },
      {
        what: "Jumping spider",
        by: "Spider",
        url: sk("salticidae-jumping-spiders-9d4bb174b87c4abe8fd2c1f3a54ab8cf"),
        licence: "CC BY 4.0",
        note: "Its movements were added here.",
      },
      {
        what: "Raven (museum scan)",
        by: "Virtual Museums of Małopolska",
        url: sk("common-raven-ec9c0ac738fd4495af334ea2092e8d89"),
        licence: "CC0",
      },
      {
        what: "Ice formations (scan), in the icefall",
        by: "Katie Alois",
        url: sk("ice-castles-ny-ice-formations-293eff95dafc409f8d203374e0ff45be"),
        licence: "CC BY 4.0",
        note: "Cut into pieces and given a new material.",
      },
      {
        what: "“Rock Face 03” scan, on the mountains",
        by: "Dario Barresi, Rico Cilliers (Poly Haven)",
        url: "https://polyhaven.com/a/rock_face_03",
        licence: "CC0",
      },
      {
        what: "“Gray Rocks” scan, on the moraine",
        by: "Dimitrios Savva (Poly Haven)",
        url: "https://polyhaven.com/a/gray_rocks",
        licence: "CC0",
      },
      {
        what: "“Snow 02” scan",
        by: "Rob Tuytel (Poly Haven)",
        url: "https://polyhaven.com/a/snow_02",
        licence: "CC0",
      },
      {
        what: "“Fir Sapling Medium”, the firs",
        by: "Rob Tuytel, Rico Cilliers (Poly Haven)",
        url: "https://polyhaven.com/a/fir_sapling_medium",
        licence: "CC0",
      },
      {
        what: "Boulders and stones, from the Namaqualand set",
        by: "Poly Haven",
        url: "https://polyhaven.com/a/namaqualand_boulder_05",
        licence: "CC0",
      },
      {
        what: "“Hymn to the Dawn” (music)",
        by: "Scott Buckley",
        url: "https://www.scottbuckley.com.au/library/hymn-to-the-dawn/",
        licence: "CC BY 4.0",
      },
      {
        what: "Strong gusts on a mountain in the Swiss Alps (recording)",
        by: "kyles",
        url: "https://freesound.org/people/kyles/sounds/454092/",
        licence: "CC0",
      },
      {
        what: "Cattle bells in Switzerland (recording), for the yaks",
        by: "Astounded",
        url: "https://freesound.org/people/Astounded/sounds/517468/",
        licence: "CC0",
      },
      {
        what: "A flag beating in the wind (recording)",
        by: "felix.blume",
        url: "https://freesound.org/people/felix.blume/sounds/187364/",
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
  "The sea, its light and its surface, the reef's ground, the anemone, the coral's polyps, the sand cay, the glowing plankton, the comb jellies and the siphonophore of the deep, the boat's flag, and the corals' spawn",
  "The Himalayan sky, the sea of cloud, the snow, the cornice and the towers of ice, the grass, the tents, the prayer flags, the butter lamps and the climbers' lamps",
  "The frogs' calls, the hummingbird's wings, the singing dune's hum and the other sound effects",
];

export const LICENCE_URL: Record<Credit["licence"], string> = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  "Copernicus Sentinel":
    "https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice",
  "Copernicus DEM": "https://copernicus-dem-30m.s3.amazonaws.com/readme.html",
};
