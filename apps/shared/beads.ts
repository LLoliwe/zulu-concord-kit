/**
 * Isigqoko strand grammar: every noun class owns one bead strand.
 * Pure, dependency-free, plain erasable TS (the build strips the types).
 *
 * A strand is a repeating row of triangles defined by
 *   orientation  (up / down)
 *   colour pair  (two flat bead colours, always drawn with an ink outline)
 *   rhythm       (how the pair repeats: ab, aab, abb, aabb)
 * 15 canonical classes map deterministically to 15 distinct strands.
 * A concord that agrees repeats the noun's strand exactly; a mismatch
 * breaks the strand with a flipped orientation and a visible gap.
 *
 * Colour names are never given fixed meanings: meanings are regional
 * (see the footer citation in each app).
 */

export type Orientation = "up" | "down";
export type BeadColour =
  | "royal"
  | "signal"
  | "green"
  | "yellow"
  | "ink"
  | "white"
  | "pink"
  | "orange"
  | "teal";
export type Rhythm = "ab" | "aab" | "abb" | "aabb";

export type Strand = {
  classId: string;
  orientation: Orientation;
  a: BeadColour;
  b: BeadColour;
  rhythm: Rhythm;
};

/** The 15 canonical isiZulu noun classes, in grammar order. */
export const CANONICAL_CLASSES: string[] = [
  "1", "1a", "2", "2a", "3", "4", "5", "6",
  "7", "8", "9", "10", "11", "14", "15",
];

/** Flat palette only. No gradients, no glow. */
export const BEAD_HEX: Record<BeadColour, string> = {
  royal: "#1D4E89",
  signal: "#D1232A",
  green: "#00743F",
  yellow: "#F2B705",
  ink: "#000000",
  white: "#FFFFFF",
  pink: "#C2185B",
  orange: "#E8590C",
  teal: "#007C89",
};

const PAIRS: [BeadColour, BeadColour][] = [
  ["royal", "white"],
  ["signal", "ink"],
  ["green", "yellow"],
  ["teal", "yellow"],
  ["orange", "ink"],
  ["green", "orange"],
  ["ink", "white"],
  ["pink", "ink"],
];

const RHYTHMS: Rhythm[] = ["ab", "aab", "abb", "aabb"];

/** All orientation x pair x rhythm combos, in a fixed order. */
const ALL_COMBOS: { orientation: Orientation; pair: [BeadColour, BeadColour]; rhythm: Rhythm }[] = [];
for (let o = 0; o < 2; o++) {
  for (let p = 0; p < PAIRS.length; p++) {
    for (let r = 0; r < RHYTHMS.length; r++) {
      ALL_COMBOS.push({
        orientation: o === 0 ? "up" : "down",
        pair: PAIRS[p],
        rhythm: RHYTHMS[r],
      });
    }
  }
}

function comboIndex(orientation: number, pair: number, rhythm: number): number {
  return (orientation * PAIRS.length + pair) * RHYTHMS.length + rhythm;
}

/** Combos not used by any canonical class (non-canonical ids live here). */
const FREE_COMBOS = (() => {
  const used = new Set<number>();
  for (let i = 0; i < CANONICAL_CLASSES.length; i++) {
    used.add(comboIndex(Math.floor(i / PAIRS.length) % 2, i % PAIRS.length, Math.floor(i / 2) % RHYTHMS.length));
  }
  return ALL_COMBOS.filter((_, idx) => !used.has(idx));
})();

/** Turn any string into a stable non-negative int (FNV-1a). */
function stableHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * strandFor(classId): the deterministic strand for a noun class.
 * Canonical classes 1..15 each get a unique orientation x pair x rhythm;
 * anything else (person concords, unknown ids) is hashed into the free
 * combos, so it can never reuse a canonical strand.
 */
export function strandFor(classId: string): Strand {
  const canonical = CANONICAL_CLASSES.indexOf(classId);
  if (canonical >= 0) {
    const i = canonical;
    const pair = PAIRS[i % PAIRS.length];
    const orientation: Orientation = Math.floor(i / PAIRS.length) % 2 === 0 ? "up" : "down";
    const rhythm = RHYTHMS[Math.floor(i / 2) % RHYTHMS.length];
    return { classId, orientation, a: pair[0], b: pair[1], rhythm };
  }
  const free = FREE_COMBOS[stableHash(classId) % FREE_COMBOS.length];
  return { classId, orientation: free.orientation, a: free.pair[0], b: free.pair[1], rhythm: free.rhythm };
}

const PERIOD: Record<Rhythm, string> = {
  ab: "ab",
  aab: "aab",
  abb: "abb",
  aabb: "aabb",
};

/** Colour of bead index i (0-based) in the strand. */
export function beadAt(strand: Strand, i: number): BeadColour {
  const period = PERIOD[strand.rhythm];
  const c = period[Math.abs(i) % period.length];
  return c === "a" ? strand.a : strand.b;
}

/** Hex fill for a bead colour. */
export function beadHex(c: BeadColour): string {
  return BEAD_HEX[c];
}

/**
 * strandRow(strand, count): an array of {fill, flip} describing the row.
 * `flip` inverts the triangle orientation (used for a broken strand).
 */
export function strandRow(strand: Strand, count: number, flip = false): { fill: string; flip: boolean }[] {
  const row: { fill: string; flip: boolean }[] = [];
  const baseFlip = strand.orientation === "down";
  for (let i = 0; i < count; i++) {
    row.push({
      fill: beadHex(beadAt(strand, i)),
      flip: baseFlip !== flip,
    });
  }
  return row;
}

/** The strand's rhythm rendered as a short pattern word, for alt text. */
export function strandLabel(strand: Strand): string {
  return `class ${strand.classId}: ${strand.orientation} triangles, ${strand.a} and ${strand.b}, rhythm ${strand.rhythm}`;
}
