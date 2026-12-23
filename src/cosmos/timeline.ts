/**
 * The side notes of the Big Bang (V35): a time and one plain line per stage, only well-established
 * science. Each note shows between `from` and `to` (the journey j: 0..1 is the Big Bang in bang.ts,
 * 1..2 the flight into our galaxy in galaxy.ts, 2..3 the Sun to Earth in solar.ts, matched to what is drawn at that moment). Every number here is the sourced figure named beside it; the page
 * writes no number of its own (tests/cosmos.test.ts).
 */
/** Scroll length of the Big Bang, in viewport heights. */
export const BANG_VH = 7;
/** Scroll length of the flight into our galaxy (V43). */
export const GALAXY_VH = 4;
/** Scroll length of the Sun, the planets and the move out to Earth (V32). */
export const SOLAR_VH = 5;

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
    from: 1.74,
    to: 1.97,
    when: "Inside it",
    line: "From inside, our galaxy is the band of light across the night sky.",
  },
  {
    // The Sun is about 4.6 billion years old (NASA, "Sun: Facts").
    from: 2.06,
    to: 2.34,
    when: "Our star",
    line: "The Sun: one star among those billions, about 4.6 billion years old.",
  },
  {
    // Eight planets (NASA). solar.ts draws their orbits at true distances and the planets larger
    // than life while far away (V44); the note says so.
    from: 2.42,
    to: 2.55,
    when: "The planets",
    line: "Eight planets circle it. The distances are true; the planets are drawn larger so you can see them.",
  },
  {
    // The Kuiper Belt: icy bodies beyond Neptune, Pluto among them, and a source of comets (NASA,
    // "Kuiper Belt: Facts"). V92.
    from: 2.56,
    to: 2.69,
    when: "Beyond Neptune",
    line: "A wide ring of icy worlds. Pluto is one of them, and many comets come from here.",
  },
  {
    // The asteroid belt lies between Mars and Jupiter; it is rock left over from the time the planets
    // formed (NASA, "Asteroids: Facts"). belts.ts draws its stones larger and closer than they are. V92.
    from: 2.705,
    to: 2.835,
    when: "The asteroid belt",
    line: "Between Mars and Jupiter: rock left over from making the planets. The real stones are much farther apart.",
  },
  {
    // Earth is the third planet, about 150 million km from the Sun (NASA: 1 AU ≈ 150 million km).
    from: 2.85,
    to: 2.975,
    when: "Earth",
    line: "The third planet, about 150 million km from the Sun, with the Moon beside it.",
  },
];
