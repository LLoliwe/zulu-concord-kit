/**
 * uMlungisi logic: pure view model for the writing checker.
 * Imports grammar data ONLY from core/. No grammar is duplicated here.
 */
import {
  checkAgreement,
  classify,
  subjectConcord,
  ruleSource,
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
  candidates: ConcCandidate[];
  status: string;
  reason: string;
  ruleStatus: string;
  gaps: string;
};

/** Pull the first URL out of a source citation string. */
export function sourceUrl(source: string): string {
  const m = source.match(/https?:\/\/\S+/);
  return m ? m[0] : "";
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
  return {
    noun: result.noun,
    verb: result.verb,
    candidates,
    status: result.status,
    reason: result.reason,
    ruleStatus: meta.status,
    gaps: knownGaps.join(" "),
  };
}
