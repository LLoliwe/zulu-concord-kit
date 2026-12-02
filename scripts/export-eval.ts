/**
 * export-eval.ts: rules -> eval/concord-cases.jsonl
 * Builds a model-evaluation set ONLY from rules/concords.json through
 * core/index.ts. No new grammar facts: every noun comes from a cited
 * class example or is an explicit stub ("xyz", "e-"), and every expected
 * value is produced by calling checkAgreement. The script fails
 * (non-zero exit) if checkAgreement disagrees with a case's intended
 * label. Output is deterministic: fixed key order, lines sorted by id,
 * no timestamps.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  classify,
  subjectConcord,
  checkAgreement,
  ruleSource,
  type ClassId,
} from "../core/index.ts";
import { classes, personConcords } from "../core/generated/tables.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(repoRoot, "eval");
const outPath = join(outDir, "concord-cases.jsonl");

/** Verb stub attached to a concord, e.g. "u" -> "u-a-". */
const STUB = "a-";
/** Stub verb with no known subject concord at its start. */
const NO_CONCORD_STUB = "e-";
/** Stub noun that no known prefix matches. */
const UNKNOWN_NOUN = "xyz";

export type EvalCase = {
  id: string;
  noun: string;
  verb: string;
  expected: "match" | "mismatch" | "unsure";
  reason: string;
  ruleStatus: string;
  source: string;
};

type Intended = { id: string; noun: string; verb: string; intended: "match" | "mismatch" | "unsure" };

/** Personal subject concords: these yield "unsure", never a clean mismatch. */
const personForms = new Set(personConcords.map((p) => p.subj1));

/**
 * Build every case, verify each against checkAgreement, and return the
 * JSONL lines (sorted, deterministic). Throws if checkAgreement disagrees
 * with the intended label: the set must never contain a guessed expected
 * value, and a disagreement means the generator or the core changed
 * shape in a way this script must not paper over.
 */
export function buildEvalSet(): string[] {
  const pairs: Intended[] = [];

  for (const cls of classes) {
    const noun = cls.example.noun;
    const own = subjectConcord(cls.class);
    if (own === undefined) {
      throw new Error(`class ${cls.class} has no subject concord in the rules`);
    }
    const candidates = classify(noun);

    // Own-concord case. "match" only when every candidate class of the
    // noun shares this subject concord (the u- group 1a/11 does not, so
    // those pairings are honestly "unsure").
    const allCandidatesAgree =
      candidates.length > 0 && candidates.every((c) => subjectConcord(c) === own);
    pairs.push({
      id: `${cls.class}-own`,
      noun,
      verb: own + STUB,
      intended: allCandidatesAgree ? "match" : "unsure",
    });

    // Cross-class mismatch: first other class in rules order whose
    // concord matches none of the noun's candidates and is not personal.
    const candidateForms = new Set(candidates.map((c) => subjectConcord(c)));
    const other = classes.find((d) => {
      const form = subjectConcord(d.class);
      return (
        !candidates.includes(d.class) &&
        form !== undefined &&
        !candidateForms.has(form) &&
        !personForms.has(form)
      );
    });
    if (other === undefined) {
      throw new Error(`no cross-class concord available for class ${cls.class}`);
    }
    pairs.push({
      id: `${cls.class}-mismatch`,
      noun,
      verb: subjectConcord(other.class)! + STUB,
      intended: "mismatch",
    });

    // Unsure: a noun with no known prefix, judged never guessed.
    pairs.push({
      id: `${cls.class}-unsure-unknown-noun`,
      noun: UNKNOWN_NOUN,
      verb: own + STUB,
      intended: "unsure",
    });

    // Unsure: a verb with no known concord.
    pairs.push({
      id: `${cls.class}-unsure-no-concord`,
      noun,
      verb: NO_CONCORD_STUB,
      intended: "unsure",
    });

    // Unsure: an ambiguous-prefix noun, only for classes whose own example
    // noun classifies to more than one candidate (um- for 1/3, u- for
    // 1a/11). The u- prefix (1a/11) splits on concords, so a concord
    // satisfying only part of the candidates is "unsure". "ubaba" is the
    // class 1a example noun from the rules; class 1a's own example IS
    // that noun, so its own case already covers the pairing.
    if (candidates.length > 1) {
      const ambiguousNoun = classes.find((c) => c.class === "1a")?.example.noun;
      // The class whose own example IS the ambiguous noun (1a) already
      // covers this pairing in its own case; every other ambiguous
      // prefix class gets its own line.
      if (ambiguousNoun !== undefined && ambiguousNoun !== noun) {
        pairs.push({
          id: `${cls.class}-unsure-ambiguous`,
          noun: ambiguousNoun,
          verb: own + STUB,
          intended: "unsure",
        });
      }
    }
  }

  const lines = pairs.map((p) => {
    const result = checkAgreement(p.noun, p.verb);
    if (result.status !== p.intended) {
      throw new Error(
        `checkAgreement disagrees with the intended label for ${p.id} ` +
          `(noun "${p.noun}", verb "${p.verb}"): intended ${p.intended}, ` +
          `got ${result.status} (${result.reason})`
      );
    }
    const cls = p.id.split("-")[0];
    const source = ruleSource(cls) ?? "";
    if (source.trim() === "") {
      throw new Error(`no source for class ${cls}; no source, no rule`);
    }
    return JSON.stringify({
      id: p.id,
      noun: p.noun,
      verb: p.verb,
      expected: result.status,
      reason: result.reason,
      ruleStatus: result.ruleStatus,
      source,
    });
  });

  return lines.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function main(): void {
  const lines = buildEvalSet();
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, lines.join("\n") + "\n", "utf8");
  console.log(`wrote ${lines.length} cases to ${outPath}`);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

/** Read the JSONL on disk, if present, for the consistency test. */
export function readEvalFile(): string | null {
  if (!existsSync(outPath)) return null;
  return readFileSync(outPath, "utf8");
}
