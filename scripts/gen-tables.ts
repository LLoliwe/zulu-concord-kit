/**
 * gen-tables.ts: rules/concords.json -> core/generated/tables.ts
 * Fails (non-zero exit) if any rule carries no source. No source, no rule.
 * Generated files are never hand edited; change rules/concords.json and rerun.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const rulesPath = join(repoRoot, "rules", "concords.json");
const outPath = join(repoRoot, "core", "generated", "tables.ts");

type ClassRule = {
  class: string;
  plural: string | null;
  prefix_full: string;
  subj1: string;
  obj: string;
  example: { noun: string; gloss: string };
  source?: string;
};

type PersonRule = { person: string; subj1: string; obj: string; source?: string };

export type Rules = {
  _meta: { language: string; scope: string; source: string; source_grade: string; status: string };
  classes: ClassRule[];
  person_concords: PersonRule[];
  known_gaps: string[];
};

/** Throws a descriptive error if any rule lacks a source. */
export function validateRules(data: Rules): void {
  const problems: string[] = [];
  for (const c of data.classes) {
    if (!c.source || c.source.trim() === "") problems.push(`class ${c.class} has no source`);
  }
  for (const p of data.person_concords) {
    if (!p.source || p.source.trim() === "") problems.push(`person ${p.person} has no source`);
  }
  if (!data._meta.source || data._meta.source.trim() === "") problems.push("_meta has no source");
  if (problems.length > 0) {
    throw new Error("No source, no rule:\n  " + problems.join("\n  "));
  }
}

function generate(): void {
  const data: Rules = JSON.parse(readFileSync(rulesPath, "utf8"));
  validateRules(data);

  const out = [
    "// AUTO-GENERATED from rules/concords.json by scripts/gen-tables.ts. DO NOT EDIT.",
    "// Rules are DRAFT and unverified by a speaker of isiZulu.",
    `const meta = ${JSON.stringify(data._meta, null, 2)} as const;`,
    `const classes = ${JSON.stringify(data.classes, null, 2)} as const;`,
    `const personConcords = ${JSON.stringify(data.person_concords, null, 2)} as const;`,
    `const knownGaps = ${JSON.stringify(data.known_gaps, null, 2)} as const;`,
    "",
    "export { meta, classes, personConcords, knownGaps };",
    "",
  ].join("\n");

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, out);
  console.log(`gen-tables: wrote ${outPath} (${data.classes.length} classes, ${data.person_concords.length} persons, all sourced)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    generate();
  } catch (err) {
    console.error(`gen-tables: ${(err as Error).message}`);
    process.exit(1);
  }
}
