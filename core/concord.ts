/**
 * core/concord.ts: pure, dependency-free isiZulu concord logic.
 * All data comes from core/generated/tables.ts (rules/concords.json).
 * Rules are DRAFT and unverified by a speaker. Nothing here claims
 * linguistic correctness; v0 is prefix-only, no tone, no coalescence.
 */
import { classes, personConcords, meta } from "./generated/tables.ts";

export type ClassId = string;
export type ConcordId = ClassId | "1sg" | "2sg" | "1pl" | "2pl";
export type CheckStatus = "match" | "mismatch" | "unsure";

/**
 * User-facing result labels (owner rule, 2 Dec 2026, .kiro/steering/
 * grammar-guardrails.md "Result names"). The internal statuses stay as
 * they are; only what the UI and the eval reasons print goes through
 * here. An unknown status can never claim a match or a conflict, so it
 * falls back to "outside coverage".
 */
const RESULT_LABELS: Record<string, string> = {
  match: "matches this rule",
  mismatch: "conflicts with this rule",
  unsure: "outside coverage",
};

/** Pure: internal status -> the one agreed user-facing label. */
export function labelFor(status: string): string {
  return RESULT_LABELS[status] ?? RESULT_LABELS.unsure;
}

/** Split "umu-/um-" into ["umu", "um"]; strips the trailing hyphen. */
function prefixVariants(prefixFull: string): string[] {
  return prefixFull
    .split("/")
    .map((p) => p.replace(/-$/, ""))
    .filter((p) => p.length > 0);
}

/** prefix -> candidate class ids, longest prefixes first. */
const prefixIndex: { prefix: string; classes: ClassId[] }[] = (() => {
  const map = new Map<string, ClassId[]>();
  for (const c of classes) {
    for (const p of prefixVariants(c.prefix_full)) {
      const list = map.get(p) ?? [];
      if (!list.includes(c.class)) list.push(c.class);
      map.set(p, list);
    }
  }
  return [...map.entries()]
    .map(([prefix, cls]) => ({ prefix, classes: cls }))
    .sort((a, b) => b.prefix.length - a.prefix.length);
})();

/**
 * classify(noun): candidate noun classes by prefix only (v0).
 * Ambiguous prefixes return every candidate class, e.g.
 * um- -> ["1","3"], u- -> ["1a","11"]. Empty array means unknown.
 */
export function classify(noun: string): ClassId[] {
  const n = noun.trim().toLowerCase();
  for (const entry of prefixIndex) {
    if (n.startsWith(entry.prefix)) return [...entry.classes];
  }
  return [];
}

function findClass(id: ClassId) {
  return classes.find((c) => c.class === id);
}

function findPerson(id: string) {
  return personConcords.find((p) => p.person === id);
}

/** Primary positive-indicative subject concord for a class or person. */
export function subjectConcord(id: ConcordId): string | undefined {
  return findClass(id)?.subj1 ?? findPerson(id)?.subj1;
}

/** Object concord for a class or person. */
export function objectConcord(id: ConcordId): string | undefined {
  return findClass(id)?.obj ?? findPerson(id)?.obj;
}

/** Source citation for a class or person rule, for honest feedback. */
export function ruleSource(id: ConcordId): string | undefined {
  return findClass(id)?.source ?? findPerson(id)?.source;
}

export type AgreementResult = {
  /** "match" (against DRAFT rules, so still "check this"), "mismatch", or "unsure". */
  status: "match" | "mismatch" | "unsure";
  noun: string;
  verb: string;
  /** Subject concord found at the start of the verb, if any. */
  concord: string | null;
  /** Candidate classes for the noun (prefix-only, possibly ambiguous). */
  candidates: ClassId[];
  /** Expected primary subject concords for the candidates, with the rule source. */
  expected: { class: ClassId; subjectConcord: string; source: string }[];
  /** Plain-language reason for the status. */
  reason: string;
  /** Mirrors the DRAFT status of the rule set. Never claim correctness. */
  ruleStatus: string;
};

/** All known subject concord forms (classes + persons), longest first. */
const allSubjectConcords: string[] = (() => {
  const forms = new Set<string>();
  for (const c of classes) forms.add(c.subj1);
  for (const p of personConcords) forms.add(p.subj1);
  return [...forms].sort((a, b) => b.length - a.length);
})();

function personSubjectConcords(): Set<string> {
  return new Set(personConcords.map((p) => p.subj1));
}

/**
 * checkAgreement(noun, verb): v0 check of a noun against a positive
 * indicative verb. Reads the primary subject concord at the start of the
 * verb and compares it with the candidates for the noun.
 * Never claims the noun is wrong when unsure; says so instead.
 */
export function checkAgreement(noun: string, verb: string): AgreementResult {
  const v = verb.trim().toLowerCase();
  const candidates = classify(noun);
  const expected = candidates.map((cls) => ({
    class: cls,
    subjectConcord: subjectConcord(cls) ?? "",
    source: ruleSource(cls) ?? "",
  }));

  const base = {
    noun,
    verb,
    candidates,
    expected,
    ruleStatus: meta.status,
  };

  // No recognisable subject concord: cannot judge.
  const concord = allSubjectConcords.find((c) => v.startsWith(c)) ?? null;
  if (concord === null) {
    return {
      ...base,
      concord: null,
      status: "unsure",
      reason:
        "outside coverage — no known primary subject concord at the start of the verb; v0 cannot check this verb. No rule covers this.",
    };
  }

  // Unclassifiable noun: explicitly unsure, never an error claim.
  if (candidates.length === 0) {
    return {
      ...base,
      concord,
      status: "unsure",
      reason: `outside coverage — cannot classify the noun "${noun}" by prefix; unsure, not an error. No rule covers this.`,
    };
  }

  const matching = candidates.filter((cls) => subjectConcord(cls) === concord);

  if (matching.length === candidates.length) {
    return {
      ...base,
      concord,
      status: "match",
      reason: `matches this rule — subject concord "${concord}" matches all candidate classes (${candidates.join(", ")}). Draft rules, not a replacement for a teacher: check this.`,
    };
  }

  if (matching.length > 0) {
    return {
      ...base,
      concord,
      status: "unsure",
      reason: `outside coverage — subject concord "${concord}" matches only some candidate classes (${matching.join(", ")}); the prefix is ambiguous, so v0 is unsure. No rule covers this.`,
    };
  }

  if (personSubjectConcords().has(concord)) {
    return {
      ...base,
      concord,
      status: "unsure",
      reason: `outside coverage — subject concord "${concord}" is a personal one; the noun may not be the subject of this verb. No rule covers this.`,
    };
  }

  return {
    ...base,
    concord,
    status: "mismatch",
    reason: `conflicts with this rule — subject concord "${concord}" matches none of the candidate classes (${candidates.join(", ")}); expected ${expected
      .map((e) => `"${e.subjectConcord}" (${e.class})`)
      .join(" or ")}. Per draft rules, source: ${expected[0]?.source ?? "no source"}.`,
  };
}
