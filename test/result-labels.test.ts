/**
 * Result names (owner rule, 2 Dec 2026): user-facing result labels in both
 * apps and in the eval reasons must be exactly "matches this rule",
 * "conflicts with this rule", or "outside coverage", from one pure
 * function labelFor(status) in core. Internal statuses stay as they are.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { labelFor, checkAgreement } from "../core/index.ts";
import { analyse } from "../apps/umlungisi/logic.ts";
import { allRounds, checkAnswer } from "../apps/iqhoshambazo/logic.ts";
import { buildEvalSet, type EvalCase } from "../scripts/export-eval.ts";

test("labelFor maps the three internal statuses to the agreed labels", () => {
  assert.equal(labelFor("match"), "matches this rule");
  assert.equal(labelFor("mismatch"), "conflicts with this rule");
  assert.equal(labelFor("unsure"), "outside coverage");
});

test("labelFor is pure and deterministic", () => {
  for (const status of ["match", "mismatch", "unsure"]) {
    const first = labelFor(status);
    assert.equal(labelFor(status), first);
    assert.equal(labelFor(status), first);
  }
});

test("labelFor never claims a match or conflict for an unknown status", () => {
  assert.equal(labelFor("nonsense"), "outside coverage");
  assert.equal(labelFor(""), "outside coverage");
});

test("checkAgreement reasons carry the canonical label for their status", () => {
  const cases: [string, string, string][] = [
    ["abantu", "ba-khanya", "matches this rule"],
    ["abantu", "i-khanya", "conflicts with this rule"],
    ["thina", "ba-khanya", "outside coverage"],
  ];
  for (const [noun, verb, label] of cases) {
    const r = checkAgreement(noun, verb);
    assert.ok(r.reason.includes(label), `reason for ${noun}/${verb} must contain "${label}": ${r.reason}`);
    assert.equal(labelFor(r.status), label);
  }
});

test("umlungisi Report exposes the canonical label with a source or 'no rule covers this'", () => {
  const ok = analyse("abantu", "ba-khanya");
  assert.equal(ok.label, "matches this rule");
  assert.ok(ok.labelSource.startsWith("https://"));

  const bad = analyse("abantu", "i-khanya");
  assert.equal(bad.label, "conflicts with this rule");
  assert.ok(bad.labelSource.startsWith("https://"));

  const unsure = analyse("thina", "ba-khanya");
  assert.equal(unsure.label, "outside coverage");
  assert.equal(unsure.labelSource, "no rule covers this");
});

test("iqhoshambazo checkAnswer exposes the canonical label with a source or 'no rule covers this'", () => {
  const round = allRounds().find((r) => r.class === "2");
  const right = checkAnswer(round, "ba");
  assert.equal(right.label, "matches this rule");
  assert.ok(right.labelSource.startsWith("https://"));

  const wrong = checkAnswer(round, "si");
  assert.equal(wrong.label, "conflicts with this rule");
  assert.ok(wrong.labelSource.startsWith("https://"));

  // a round without a source must say so, never invent one
  const unsourced = { ...round, source: "", sourceUrl: "" };
  const unco = checkAnswer(unsourced, "ba");
  assert.equal(unco.labelSource, "no rule covers this");
});

test("eval reasons carry the canonical label for each case's expected status", () => {
  const labelOf: Record<string, string> = {
    match: "matches this rule",
    mismatch: "conflicts with this rule",
    unsure: "outside coverage",
  };
  for (const line of buildEvalSet()) {
    const c = JSON.parse(line) as EvalCase;
    assert.ok(
      c.reason.includes(labelOf[c.expected]),
      `case ${c.id} (expected ${c.expected}) reason must carry "${labelOf[c.expected]}": ${c.reason}`
    );
  }
});
