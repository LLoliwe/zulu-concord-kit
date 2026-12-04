/**
 * Hlanga logic: the drill game, pure.
 * Nouns come ONLY from the cited examples in core/ (via classes).
 * No grammar is duplicated here.
 */
import { classes, meta, labelFor, classify } from "../../core/index.ts";

export type Round = {
  noun: string;
  gloss: string;
  class: string;
  prefix: string;
  expected: string;
  source: string;
  sourceUrl: string;
};

export type AnswerCheck = {
  right: boolean;
  /** Internal status, as in core. */
  status: "match" | "mismatch";
  /** User-facing result label (grammar-guardrails "Result names"). */
  label: string;
  /** The rule source behind the label, or "no rule covers this". */
  labelSource: string;
  expected: string;
  rule: string;
  source: string;
  sourceUrl: string;
};

function srcUrl(source: string): string {
  const m = source.match(/https?:\/\/\S+/);
  return m ? m[0] : "";
}

/** Every cited example becomes a possible round. */
export function allRounds(): Round[] {
  return classes.map((c) => {
    const source = c.source;
    return {
      noun: c.example.noun,
      gloss: c.example.gloss,
      class: c.class,
      prefix: c.prefix_full,
      expected: c.subj1,
      source,
      sourceUrl: srcUrl(source),
    };
  });
}

/** nextRound(rand): pick one example noun (rand in [0,1)). */
export function nextRound(rand: number, exclude): Round {
  const rounds = allRounds();
  let pick = rounds[Math.floor(rand * rounds.length)];
  if (exclude && rounds.length > 1) {
    while (pick.noun === exclude) {
      pick = rounds[Math.floor(Math.random() * rounds.length)];
    }
  }
  return pick;
}

/** checkAnswer: compare the typed concord with the draft rule's form. */
export function checkAnswer(round: Round, answer): AnswerCheck {
  const given = answer.trim().toLowerCase();
  const right = given !== "" && given === round.expected;
  const status: "match" | "mismatch" = right ? "match" : "mismatch";
  const sourced = typeof round.source === "string" && round.source.trim() !== "";
  return {
    right,
    status,
    label: labelFor(status),
    labelSource: sourced ? round.source : "no rule covers this",
    expected: round.expected,
    rule: `class ${round.class} (${round.prefix}), noun "${round.noun}" (${round.gloss}) takes subject concord ${round.expected}. Draft rule.`,
    source: round.source,
    sourceUrl: round.sourceUrl,
  };
}

export function ruleSetStatus(): string {
  return meta.status;
}

/**
 * mulberry32: small deterministic 32-bit PRNG, returns floats in [0,1).
 * Seeded round selection uses this, never Math.random.
 */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * seededRounds(seed, count): the same ordered list of distinct rounds
 * for the same seed (Fisher-Yates over allRounds, driven by mulberry32).
 */
export function seededRounds(seed: number, count: number): Round[] {
  const rounds = allRounds().slice();
  const rand = mulberry32(seed);
  for (let i = rounds.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = rounds[i];
    rounds[i] = rounds[j];
    rounds[j] = tmp;
  }
  return rounds.slice(0, Math.max(0, Math.min(count, rounds.length)));
}

/**
 * parseChallengeHash(hash): "#c=<positive integer>" -> the seed number.
 * Anything else (garbage, negatives, decimals, other keys) -> null, and
 * the app falls back to a fresh random seed.
 */
export function parseChallengeHash(hash: string): number | null {
  const m = /^#c=(\d+)$/.exec(hash);
  if (!m) return null;
  const n = Number(m[1]);
  // positive integer, within a sane 32-bit range
  if (!Number.isSafeInteger(n) || n <= 0 || n > 2147483646) return null;
  return n;
}


/**
 * seededChips(round, seed, roundNo): the four concord choices for one round,
 * fixed by the challenge seed and the round number. Same seed, same chips,
 * same order, so a shared challenge link is the same challenge.
 */
export function seededChips(round: Round, seed: number, roundNo: number): { form: string; cls: string }[] {
  const rand = mulberry32(((seed >>> 0) ^ Math.imul(roundNo + 1, 0x9e3779b1)) >>> 0);
  const sameStart = new Set(classify(round.noun));
  // a distractor from any class the noun's first letters could also mean would be a second right answer
  const altForms = new Set(classes.filter((c) => sameStart.has(c.class)).map((c) => c.subj1));
  const pool = classes.filter((c) => c.class !== round.class && !sameStart.has(c.class) && !altForms.has(c.subj1)).map((c) => ({ form: c.subj1, cls: c.class }));
  const seen = new Set([round.expected]);
  const picks: { form: string; cls: string }[] = [];
  while (picks.length < 3 && pool.length) {
    const i = Math.floor(rand() * pool.length);
    const cand = pool.splice(i, 1)[0];
    if (seen.has(cand.form)) continue;
    seen.add(cand.form);
    picks.push(cand);
  }
  const all = [{ form: round.expected, cls: round.class }, ...picks];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}


/**
 * drillTypes(rounds, types): a "build" card is only kept when the pinned
 * subject concord (round.expected) has at least two letters. Otherwise the
 * card becomes a "pick" card. round.expected is never changed here, so every
 * card's valid answer is the one in rules/concords.json.
 */
export function drillTypes(rounds: Round[], types: string[]): string[] {
  return types.map((t, i) => {
    if (t === "build" && rounds[i].expected.length < 2) return "pick";
    return t;
  });
}


/** uiNorm(file): flat key to text map from a draft UI file. Reads only .text. app.name falls back to the product name. */
export function uiNorm(d: any): Record<string, string> {
  const o: Record<string, string> = {};
  const k = (d && d.keys) || {};
  for (const key in k) {
    o[key] = typeof k[key] === "string" ? k[key] : (k[key] && k[key].text) || "";
  }
  if (!o["app.name"]) o["app.name"] = "Hlanga";
  return o;
}
