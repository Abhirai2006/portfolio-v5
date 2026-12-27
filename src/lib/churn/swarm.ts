/**
 * The customer swarm (V104): where each test customer's dot stands. Three arrangements of the same dots:
 * everyone in one turning crowd, everyone lined up by risk score, and the leavers lifted above the rest.
 */
export type SwarmRow = { y: 0 | 1; p: number };
export type SwarmView = "all" | "score" | "truth";

/** What the captured, missed and false-alarm groups come to at the model's own line (tests check the data). */
export const SWARM_COUNTS = {
  all: 1409,
  flagged: 487,
  left: 374,
  caught: 269,
  missed: 105,
  falseAlarms: 218,
} as const;

/** Dots per row, and the distance between them: small enough that the tallest pile fits. */
export function grid(width: number) {
  const cols = Math.max(96, Math.min(196, Math.floor(width / 5)));
  return { cols, pitch: width / cols };
}

/** Column and height in the pile. In "truth", leavers (up > 0) stack above the middle line, the rest below. */
export function piles(rows: SwarmRow[], cols: number, view: "score" | "truth") {
  const up = new Array<number>(cols).fill(0);
  const down = new Array<number>(cols).fill(0);
  return rows.map((r) => {
    const col = Math.min(cols - 1, Math.floor(r.p * cols));
    if (view === "truth" && r.y === 0) return { col, row: -++down[col] };
    return { col, row: ++up[col] };
  });
}

/** Height of the drawing for a width: the tallest pile, plus room for the words above and below. */
export function heightFor(rows: SwarmRow[], width: number) {
  const { cols, pitch } = grid(width);
  const t = piles(rows, cols, "truth");
  const top = Math.max(...t.map((d) => d.row));
  const bottom = -Math.min(...t.map((d) => d.row));
  const middle = TOP + top * pitch;
  return { middle, height: Math.ceil(middle + bottom * pitch + BOTTOM) };
}
export const TOP = 64;
export const BOTTOM = 34;
