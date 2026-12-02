/**
 * iQhoshambazo logic: the drill game, pure.
 * Nouns come ONLY from the cited examples in core/ (via classes).
 * No grammar is duplicated here.
 */
import { classes, meta } from "../../core/index.ts";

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
  return {
    right,
    expected: round.expected,
    rule: `class ${round.class} (${round.prefix}), noun "${round.noun}" (${round.gloss}) takes subject concord ${round.expected}. Draft rule.`,
    source: round.source,
    sourceUrl: round.sourceUrl,
  };
}

export function ruleSetStatus(): string {
  return meta.status;
}
