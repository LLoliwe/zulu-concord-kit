/**
 * uMlungisi logic: pure view model for the writing checker.
 * Imports grammar data ONLY from core/. No grammar is duplicated here.
 */
import {
  checkAgreement,
  classify,
  subjectConcord,
  ruleSource,
  labelFor,
  meta,
  knownGaps,
} from "../../core/index.ts";

export type ConcCandidate = {
  class: string;
  subjectConcord: string;
  sourceUrl: string;
  source: string;
};

export type Report = {
  noun: string;
  verb: string;
  /** Subject concord found at the start of the verb (null if none). */
  concord: string | null;
  candidates: ConcCandidate[];
  status: string;
  /** User-facing result label (grammar-guardrails "Result names"). */
  label: string;
  /** The rule source behind the label, or "no rule covers this". */
  labelSource: string;
  reason: string;
  ruleStatus: string;
  gaps: string;
};

/** Pull the first URL out of a source citation string. */
export function sourceUrl(source: string): string {
  const m = source.match(/https?:\/\/\S+/);
  return m ? m[0] : "";
}

/**
 * splitPhrase(input): one input for a whole phrase ("abantu bakhanya").
 * First token is the noun, the rest is the verb (hyphen or space form
 * both accepted). Falls back to analyse()'s existing noun+verb logic:
 * a single token is a noun with no verb, an empty input is empty.
 */
export function splitPhrase(input: string): { noun: string; verb: string } {
  const tokens = input
    .trim()
    .toLowerCase()
    .replace(/\s*-\s*/g, "-")
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return { noun: "", verb: "" };
  if (tokens.length === 1) return { noun: tokens[0], verb: "" };
  return { noun: tokens[0], verb: tokens.slice(1).join(" ") };
}

/** analysePhrase(phrase): the whole-phrase entry point. */
export function analysePhrase(phrase: string): Report {
  const parts = splitPhrase(phrase);
  return analyse(parts.noun, parts.verb);
}

/**
 * nounFromSearch(search): read ?noun=<value> from a location.search
 * string. Returns the URL-decoded noun, or null when there is no noun
 * param (empty search, other params only, empty value).
 */
export function nounFromSearch(search: string): string | null {
  if (typeof search !== "string" || search.charAt(0) !== "?") return null;
  const params = new URLSearchParams(search);
  const noun = params.get("noun");
  if (!noun) return null;
  return noun;
}

/** analyse(noun, verb): everything the page shows for one check. */
export function analyse(noun: string, verb: string): Report {
  const result = checkAgreement(noun, verb);
  const candidates = classify(noun).map((cls) => {
    const source = ruleSource(cls) ?? "no source";
    return {
      class: cls,
      subjectConcord: subjectConcord(cls) ?? "?",
      sourceUrl: sourceUrl(source),
      source,
    };
  });
  // Result names: the label is always one of the three agreed phrases,
  // shown with the deciding rule's source or "no rule covers this".
  const label = labelFor(result.status);
  const labelSource =
    result.status === "unsure" || !candidates[0]?.source || !candidates[0].source.startsWith("http")
      ? "no rule covers this"
      : candidates[0].source;
  return {
    noun: result.noun,
    verb: result.verb,
    concord: result.concord,
    candidates,
    status: result.status,
    label,
    labelSource,
    reason: result.reason,
    ruleStatus: meta.status,
    gaps: knownGaps.join(" "),
  };
}
