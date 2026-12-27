/**
 * The field journal (V108): a book of the four worlds and the projects told in them. Every word comes from
 * what the site already says (still.ts, projects.ts, facts.ts); this file only puts it on pages.
 */
import { MAIN_ARCS } from "./projects";
import { STILL, type StillWorld } from "./still";

export type JournalPage =
  | { kind: "cover" | "owner" | "contents" | "more" | "contact" | "blank" | "back" }
  | { kind: "picture" | "words"; world: StillWorld }
  | { kind: "sights"; world: StillWorld; chapters: [number, number] }
  | { kind: "project"; slug: string };

export const WORLD_ORDER: StillWorld[] = ["amazon", "sahara", "mariana", "everest"];
/** The chapters pasted in from each walk (1 to 9). */
const SIGHTS: Record<StillWorld, [number, number, number, number]> = {
  amazon: [2, 5, 7, 9],
  sahara: [1, 3, 6, 8],
  mariana: [1, 2, 6, 7],
  everest: [3, 4, 6, 9],
};

export const JOURNAL: JournalPage[] = [
  { kind: "cover" },
  { kind: "owner" },
  { kind: "contents" },
  ...WORLD_ORDER.flatMap((world): JournalPage[] => {
    const [a, b, c, d] = SIGHTS[world];
    return [
      { kind: "picture", world },
      { kind: "words", world },
      { kind: "sights", world, chapters: [a, b] },
      { kind: "sights", world, chapters: [c, d] },
    ];
  }),
  ...MAIN_ARCS.map((p): JournalPage => ({ kind: "project", slug: p.slug })),
  { kind: "more" },
  { kind: "contact" },
  { kind: "blank" },
  { kind: "back" },
];

export const CONTENTS = [
  ...WORLD_ORDER.map((w) => ({
    name: STILL[w].name,
    page: JOURNAL.findIndex((p) => p.kind === "picture" && p.world === w),
  })),
  { name: "Projects", page: JOURNAL.findIndex((p) => p.kind === "project") },
  { name: "Also made", page: JOURNAL.findIndex((p) => p.kind === "more") },
  { name: "Write to me", page: JOURNAL.findIndex((p) => p.kind === "contact") },
];
