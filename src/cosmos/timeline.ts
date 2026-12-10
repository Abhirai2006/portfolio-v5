/**
 * The side notes of the Big Bang (V35): a time and one plain line per stage, only well-established
 * science. Each note shows between `from` and `to` (the journey j: 0..1 is the Big Bang in bang.ts,
 * 1..2 the flight into our galaxy in galaxy.ts, matched to what is drawn at that moment). Every number here is the sourced figure named beside it; the page
 * writes no number of its own (tests/cosmos.test.ts).
 */
export type CosmicNote = { from: number; to: number; when: string; line: string };

export const COSMIC_NOTES: CosmicNote[] = [
  {
    // Age of the universe: 13.8 billion years (ESA Planck 2018 results; NASA).
    from: 0.05,
    to: 0.15,
    when: "13.8 billion years ago",
    line: "Everything begins at once: all of space, hotter than anything since.",
  },
  {
    // Before recombination the universe was an opaque plasma (NASA / ESA, cosmic microwave background).
    from: 0.15,
    to: 0.24,
    when: "The first 380,000 years",
    line: "Space stretches and cools. It is a glowing fog: light can't travel far before it hits something.",
  },
  {
    // Recombination at about 380,000 years, near 3,000 K; its light is the cosmic microwave background
    // (NASA WMAP; ESA Planck). bang.ts reaches a 3,000 K colour at c ≈ 0.25.
    from: 0.25,
    to: 0.4,
    when: "380,000 years",
    line: "Cool enough for atoms to form. Light travels freely: the oldest light we can still see today.",
  },
  {
    // The cosmic dark ages: after recombination, before the first stars (NASA).
    from: 0.42,
    to: 0.5,
    when: "The dark ages",
    line: "No stars yet. Only cooling gas, slowly drawn together by gravity.",
  },
  {
    // First stars: about 100–200 million years after the Big Bang (NASA, Webb science goals).
    from: 0.5,
    to: 0.64,
    when: "100–200 million years",
    line: "The first stars ignite, in the densest places first.",
  },
  {
    // Large-scale structure: galaxies and clusters form along filaments of the cosmic web (NASA / ESA).
    from: 0.66,
    to: 0.86,
    when: "Billions of years",
    line: "Gravity gathers gas and galaxies into a vast cosmic web. Each bright knot is a cluster of galaxies.",
  },
  {
    // The Milky Way is one galaxy within this web; the next part flies into it (V31).
    from: 0.88,
    to: 1.06,
    when: "Today",
    line: "One of these galaxies is ours.",
  },
  {
    // About 100 billion stars, about 100,000 light-years across (NASA Imagine the Universe,
    // "The Milky Way Galaxy").
    from: 1.14,
    to: 1.4,
    when: "Our galaxy",
    line: "The Milky Way: a spiral of about 100 billion stars, some 100,000 light-years across.",
  },
  {
    // The Sun is about 26,000 light-years from the galactic centre (NASA Imagine the Universe).
    from: 1.42,
    to: 1.72,
    when: "Home",
    line: "The Sun lies about 26,000 light-years from its centre, about halfway out.",
  },
  {
    // Seen from inside the disc, the galaxy is the band of the Milky Way across the night sky (NASA).
    from: 1.76,
    to: 2.01,
    when: "Inside it",
    line: "From inside, our galaxy is the band of light across the night sky.",
  },
];
