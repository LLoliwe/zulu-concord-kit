/** The exported evaluation set must be deterministic, sourced, and draft-honest. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEvalSet, readEvalFile, type EvalCase } from "../scripts/export-eval.ts";
import { checkAgreement } from "../core/index.ts";

function parse(lines: string[]): EvalCase[] {
  return lines.map((l) => JSON.parse(l) as EvalCase);
}

test("buildEvalSet is deterministic: two builds are identical, ids sorted and unique", () => {
  const a = buildEvalSet();
  const b = buildEvalSet();
  assert.deepEqual(a, b);
  const ids = a.map((l) => (JSON.parse(l) as EvalCase).id);
  assert.deepEqual([...ids].sort(), ids);
  assert.equal(new Set(ids).size, ids.length);
});

test("every line has exactly the agreed shape", () => {
  for (const line of buildEvalSet()) {
    const c = JSON.parse(line) as Record<string, unknown>;
    assert.deepEqual(Object.keys(c), [
      "id",
      "noun",
      "verb",
      "expected",
      "reason",
      "ruleStatus",
      "source",
    ]);
  }
});

test("the set contains match, mismatch and unsure cases", () => {
  const expecteds = parse(buildEvalSet()).map((c) => c.expected);
  for (const value of ["match", "mismatch", "unsure"] as const) {
    assert.ok(expecteds.includes(value), `missing expected "${value}"`);
  }
});

test("every expected value comes from checkAgreement, never a guess", () => {
  for (const c of parse(buildEvalSet())) {
    const result = checkAgreement(c.noun, c.verb);
    assert.equal(result.status, c.expected, `case ${c.id}: ${c.noun} / ${c.verb}`);
  }
});

test("every line carries a non-empty source", () => {
  for (const c of parse(buildEvalSet())) {
    assert.ok(typeof c.source === "string" && c.source.trim() !== "", `case ${c.id} has no source`);
    assert.ok(c.source.startsWith("https://"), `case ${c.id} source is not a citation`);
  }
});

test("every line says the rules are DRAFT", () => {
  for (const c of parse(buildEvalSet())) {
    assert.match(c.ruleStatus, /DRAFT/);
  }
});

test("the file on disk, when present, equals a fresh build", () => {
  const onDisk = readEvalFile();
  if (onDisk === null) return; // not yet exported; the writer test covers it
  const fresh = buildEvalSet().join("\n") + "\n";
  assert.equal(onDisk, fresh);
});
