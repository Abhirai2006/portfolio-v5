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
    title: "The Mariana Trench",
    intro:
      "3D models resized and recompressed for the web. Two of them were scanned alive by MBARI, and the chimney is the Nautilus team's model of a real one, more than three kilometres down.",
    items: [
      {
        what: "Fishing boat",
        by: "Dominik Biały",
        url: sk("fishing-ship-game-ready-asset-f791868a8b5f4996a49a3c8cd99336f6"),
        licence: "CC BY 4.0",
        note: "Its number was painted out; the flag was drawn here.",
      },
      {
        what: "Humpback whale",
        by: "Connlan_Immure",
        url: sk("humpback-whale-idle-bd64878acb0844b2be796ee91855c69e"),
        licence: "CC BY 4.0",
      },
      {
        what: "Manta ray",
        by: "Robert_the_whale",
        url: sk("manta-ray-494e827d52dc486db358cae3523b3a2a"),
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
        what: "Sequoia, a hydrothermal vent in the Northern Marianas",
        by: "EVNautilus",
        url: sk("sequoia-vent-a4d2eac3474e42d095a54478f0f7b038"),
        licence: "CC BY 4.0",
        note: "The blue of the water was taken out of its colours.",
      },
      {
        what: "Doc Ricketts, a deep-sea robot",
        by: "MBARI",
        url: sk("doc-ricketts-rov-def365ad47894a06b5f0fb2876795bf9"),
        licence: "CC BY 4.0",
      },
      {
        what: "Nanomia bijuga, a siphonophore (scanned alive)",
        by: "MBARI",
        url: sk("lab-3dr-common-siphonophore-nanomia-bijuga-bf0b8d2378914a66a2e1f94f63d63543"),
        licence: "CC BY 4.0",
      },
      {
        what: "Cystisoma, a glass-clear amphipod (scanned alive)",
        by: "MBARI",
        url: sk("lab-3dr-hyperiid-amphipod-cystisoma-sp-b893a839c6064e3aa4a7c05b8a4b7c37"),
        licence: "CC BY 4.0",
      },
      {
        what: "Sponges on a rock of the deep sea floor (scan)",
        by: "MBARI",
        url: sk("deep-sea-sponge-4cd0e97040c9404e90d9645fc0f69aab"),
        licence: "CC BY 4.0",
      },
      {
        what: "Sperm whale",
        by: "Anees Animates",
        url: sk("animated-sperm-whale-3076676b30294c119ec2065c3bf3dc47"),
        licence: "CC BY 4.0",
      },
      {
        what: "Goblin shark, gulper eel and viperfish, from a pack of deep-sea fish",
        by: "Mr Abraham",
        url: sk("deep-sea-monsters-pack-4-rigged-animated-fish-a255e831214845e98070d687456eb09b"),
        licence: "CC BY 4.0",
      },
      {
        what: "Amphipod (scan)",
        by: "mverheye",
        url: sk(
          "model2-ste-jou-ant17-stegopanoploea-brevidentata-ff7833a6993945baac30ca456c552b08",
        ),
        licence: "CC BY 4.0",
        note: "Used small, as the shrimp of the vent and the sponge and the amphipods of the trench.",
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
        what: "“Shell Floor 01” ground scan, on the sea floor",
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
        what: "Diving with whales, French Polynesia (recording)",
        by: "KEVOY",
        url: "https://freesound.org/people/KEVOY/sounds/82325/",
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
        what: "Soaring eagle (as a golden eagle)",
        by: "Pigcraft",
        url: sk("bald-eagle-flying-bird-model-30434fd1272f464a8540750a78a5087f"),
        licence: "CC BY 4.0",
        note: "Repainted here.",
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
  {
    title: "The anime shop",
    intro:
      "Fan-made models, shared by the people who built them and made lighter for the web. The characters belong to the authors and studios who created them. The covers on the boxes, posters and books are fetched from Kitsu's catalogue as the page opens; they belong to their publishers and studios. This page is a fan's shelf: nothing on it is for sale.",
    items: [
      {
        what: "Vending machine on the street (3D model)",
        by: "Watanuki_San",
        url: sk("red-japanese-vending-machine-a8a6874f62da478f8572554959d3c62e"),
        licence: "CC BY 4.0",
        note: "the maker's board taken off",
      },
      {
        what: "Air conditioner on the wall (3D model)",
        by: "harpyfox",
        url: sk("air-conditioner-outdoor-unit-e0b0b844619340049d1098411232104a"),
        licence: "CC BY 4.0",
      },
      {
        what: "Lucky cat on the counter (3D model)",
        by: "Rice & Soy Sauce",
        url: sk("lucky-cat-maneki-neko-50b5d360717c442c971b3db0576606c4"),
        licence: "CC BY 4.0",
      },
      {
        what: "Luffy, in the window and life-size (3D model)",
        by: "kishi",
        url: sk("one-piece-monkey-d-luffy-aa99db83177d4606911b788ebcd42c2d"),
        licence: "CC BY 4.0",
        note: "cut down; the colours corrected",
      },
      {
        what: "Chopper (3D model)",
        by: "zixisun02",
        url: sk("tony-tony-chopper-53780b06d7384b1caa74bb577211755b"),
        licence: "CC BY 4.0",
      },
      {
        what: "Zoro (3D model)",
        by: "g0rra",
        url: sk("zoro-vs-kuma-pose-shadeless-b58254e34c3d4dd68effce7b2ce11c1c"),
        licence: "CC BY 4.0",
      },
      {
        what: "Luffy's straw hat (3D model)",
        by: "mzati0",
        url: sk("luffys-straw-hat-bc872d79faa34693adfe6436bb806c39"),
        licence: "CC BY 4.0",
      },
      {
        what: "Naruto and his clones (3D model)",
        by: "taj_tajima",
        url: sk("naruto-fan-art-6436c3e8828c441cbfb8896628d8bdac"),
        licence: "CC BY 4.0",
      },
      {
        what: "Kakashi (3D model)",
        by: "D7Xtreme",
        url: sk("kakashi-hatake-fded43492499433ab39162f9b5f351f8"),
        licence: "CC BY 4.0",
      },
      {
        what: "Minato's kunai (3D model)",
        by: "PhoenixStar14",
        url: sk("minatokunai-ce02df46790a4b3cbf8bd76651d43aaf"),
        licence: "CC BY 4.0",
      },
      {
        what: "Nezuko (3D model)",
        by: "Frankie-2nd_account",
        url: sk("nezuko-kamado-standing-idle-3ae23ef22be841cbad23ec6d1a4c94c9"),
        licence: "CC BY 4.0",
      },
      {
        what: "Zenitsu (3D model)",
        by: "Tomato Owl",
        url: sk("chibi-zenitsu-f0b98f99874f49b0a54f5e9617b4d2db"),
        licence: "CC BY 4.0",
      },
      {
        what: "Rengoku's swords (3D model)",
        by: "AlexandreR",
        url: sk("kyojuro-rengoku-katana-kimetsu-no-yaiba-fanart-1da6537fdabc4be4b5f49b832d41bf59"),
        licence: "CC BY 4.0",
      },
      {
        what: "Makomo's fox mask (3D model)",
        by: "SixStars",
        url: sk("makomos-mask-d10cf9819b4d431cb956f67ce0b25ae0"),
        licence: "CC BY 4.0",
      },
      {
        what: "Demon Slayer group on the shelf (3D model)",
        by: "DeNovo_3D",
        url: sk("demon-slayer-2fb5849b9d0a4ffe80137e7d451c69cf"),
        licence: "CC BY 4.0",
      },
      {
        what: "Sukuna's Malevolent Shrine (3D model)",
        by: "NexusB",
        url: sk("malevolent-shrine-jujutsu-kaisen-efcf94d9cf03434db7b0978144b500b6"),
        licence: "CC BY 4.0",
      },
      {
        what: "Sukuna (3D model)",
        by: "takeover",
        url: sk("ryomen-sukuna-jujutsu-kaisen-takeoverteam-f03fd77ca11c4a0ea252ef9028409d21"),
        licence: "CC BY 4.0",
      },
      {
        what: "Megumi (3D model)",
        by: "Ammad",
        url: sk("megumi-fushiguru-73c13620d3bd47b7aeceabf8be76a786"),
        licence: "CC BY 4.0",
      },
      {
        what: "Frieren (3D model)",
        by: "stylo0",
        url: sk("frieren-b2965683a2564ea1998c32d49e6ef4b0"),
        licence: "CC BY 4.0",
      },
      {
        what: "Frieren plush (3D model)",
        by: "Gintoki1234",
        url: sk("frieren-plushie-209c79c641164b38a81e145b6af3f890"),
        licence: "CC BY 4.0",
      },
      {
        what: "Small Frieren (3D model)",
        by: "CubeModeller",
        url: sk("chibi-friren-3-e2e9c36d41294a31b0238b0d8e17f819"),
        licence: "CC BY 4.0",
      },
      {
        what: "Saitama (3D model)",
        by: "MMKH",
        url: sk("saitama-one-punch-man-revised-5933d345ad9441d499c93eb655a9b214"),
        licence: "CC BY 4.0",
      },
      {
        what: "Saitama, throwing a punch (3D model)",
        by: "Batuhan13",
        url: sk("saitama-one-punch-man-907917930b9d44598073ea17b99144e0"),
        licence: "CC BY 4.0",
      },
      {
        what: "Anya, sitting (3D model)",
        by: "hiko9",
        url: sk("anya-forger-spy-x-family-b2b2abbdb3c340c4ab3cf9ee1ad35f2c"),
        licence: "CC BY 4.0",
      },
      {
        what: "Anya, waving (3D model)",
        by: "{ ililium };",
        url: sk("spy-x-family-anya-forger-73455709d34c4f1583bd3514341edecc"),
        licence: "CC BY 4.0",
      },
      {
        what: "The seven Dragon Balls (3D model)",
        by: "Tiko",
        url: sk("dragon-balls-efdc852cd4cd4e91b7658a201c47752a"),
        licence: "CC BY 4.0",
      },
      {
        what: "Asta's swords (3D model)",
        by: "GremorySaiyan",
        url: sk("black-clover-asta-swords-67255daf660d4c669857986b5db37c30"),
        licence: "CC BY 4.0",
      },
      {
        what: "Kirito's Elucidator (3D model)",
        by: "Insomnia.blend",
        url: sk("elucidator-sword-art-online-9f46980929f446579d705db58c59476a"),
        licence: "CC BY 4.0",
      },
      {
        what: "Denji as Chainsaw Man (3D model)",
        by: "Gothic_404",
        url: sk("chainsaw-man-figure-3d-model-8448726c7b36491eafea8529c7a517a4"),
        licence: "CC BY 4.0",
      },
      {
        what: "Pochita (3D model)",
        by: "JosevanD",
        url: sk("pochita-from-chainsaw-man-40e382985aeb4d05a5881e34247a0c4e"),
        licence: "CC BY 4.0",
      },
      {
        what: "Okarun (3D model)",
        by: "Shah Bakhat026",
        url: sk("chibi-okarun-dandadan-c4fe9b85094e456dbc4a8cccdf60fbfd"),
        licence: "CC BY 4.0",
      },
      {
        what: "Turbo Granny in the lucky cat (3D model)",
        by: "victxr292",
        url: sk("turbo-baba-804e43bdafaa44f986ce8b3a37469768"),
        licence: "CC BY 4.0",
      },
      {
        what: "Kaiju No. 8 (3D model)",
        by: "Tink",
        url: sk("kaiju-no-8-85a839372128425da6b9200c06832723"),
        licence: "CC BY 4.0",
      },
      {
        what: "Kaneki (3D model)",
        by: "NamelessKing",
        url: sk("kaneki-fall-guys-812f6926120c42dbba49c769a02a2be3"),
        licence: "CC BY 4.0",
      },
      {
        what: "Rimuru as a slime (3D model)",
        by: "tommdraws",
        url: sk("rimuru-slime-612ff2c805114744b66d3c29c7942371"),
        licence: "CC BY 4.0",
      },
      {
        what: "Hinata Shoyo (3D model)",
        by: "rakai.sahakarya",
        url: sk("hinata-shoyou-haikyuu-53f376b55b3748868aeebc52b2e801ce"),
        licence: "CC BY 4.0",
      },
      {
        what: "Alphonse Elric (3D model)",
        by: "saiba12",
        url: sk("alphonse-elric-2766648de5e2477599d5235dda42c575"),
        licence: "CC BY 4.0",
      },
      {
        what: "The chair from Suzume (3D model)",
        by: "Deal_Tea",
        url: sk("sato-chair-00393c5304f9491db9917390dbf7f9c2"),
        licence: "CC BY 4.0",
      },
      {
        what: "A kodama (3D model)",
        by: "itsbishoperic",
        url: sk("kodoma-bored-5ccc597ff8ab4aebbb0afd3ce49bea00"),
        licence: "CC BY 4.0",
      },
      {
        what: "Light rain on a street (recording)",
        by: "BonnyOrbit",
        url: "https://freesound.org/people/BonnyOrbit/sounds/380651/",
        licence: "CC0",
      },
      {
        what: "Shop door chime (recording)",
        by: "Qvantor",
        url: "https://freesound.org/people/Qvantor/sounds/879804/",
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
  "The sea, its light and its surface, the falling snow of the deep, the lanternfish, the glass sponges, the comb jellies, the long siphonophore, the black smoke, the Mariana snailfish, the mud houses, the floor of the trench, and the boat's flag",
  "The Himalayan sky, the flights between its places, the sea of cloud, the snow, the cornice and the towers of ice, the grass, the tents, the prayer flags, the butter lamps and the climbers' lamps",
  "The anime shop: its street, room, signs, price cards, shelves, lanterns, claw machine, capsule machines and merch, with the prints on the shirts, mugs and badges",
  "The frogs' calls, the hummingbird's wings, the singing dune's hum and the other sound effects",
];

export const LICENCE_URL: Record<Credit["licence"], string> = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  "Copernicus Sentinel":
    "https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice",
  "Copernicus DEM": "https://copernicus-dem-30m.s3.amazonaws.com/readme.html",
};
