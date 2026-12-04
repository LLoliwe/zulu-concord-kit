/**
 * Tests for core/concord.ts (tasks 3, 4, 5).
 *
 * Nouns and concord forms come ONLY from rules/concords.json (all cited).
 * That file has no verb examples, so verb tokens here are synthetic
 * analytic tokens: a subject concord from the rules joined by "-" to the
 * stem "khanya" (taken from the cited class-15 example ukukhanya).
 * They are NOT claimed Zulu sentences.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  classify,
  subjectConcord,
  objectConcord,
  checkAgreement,
} from "../core/concord.ts";

const rulesPath = join(dirname(fileURLToPath(import.meta.url)), "..", "rules", "concords.json");
const rules = JSON.parse(readFileSync(rulesPath, "utf8"));

// --- Task 3: classify ------------------------------------------------------

test("classify returns the cited class for unambiguous nouns", () => {
  const expected = new Map(rules.classes.map((c) => [c.example.noun, c]));
  for (const [noun, rule] of expected) {
    // Ambiguous prefixes (um-, u-) are checked separately below.
    if (rule.class === "1" || rule.class === "1a" || rule.class === "3" || rule.class === "11") continue;
    const got = classify(noun);
    assert.deepEqual(got, [rule.class], `${noun} should classify to class ${rule.class}`);
  }
});

test("classify: um- nouns are candidates for classes 1 and 3 (umuntu, umlenze)", () => {
  assert.deepEqual(classify("umuntu"), ["1", "3"]);
  assert.deepEqual(classify("umlenze"), ["1", "3"]);
});

test("classify: u- nouns are candidates for classes 1a and 11 (ubaba, uphaphe)", () => {
  assert.deepEqual(classify("ubaba"), ["1a", "11"]);
  assert.deepEqual(classify("uphaphe"), ["1a", "11"]);
});

test("classify returns an empty list when the prefix is unknown", () => {
  // "thina" is the personal pronoun 'we' (cited source, no noun prefix).
  assert.deepEqual(classify("thina"), []);
});

// --- Task 4: subjectConcord / objectConcord --------------------------------

test("subjectConcord and objectConcord return the forms from the rules", () => {
  for (const c of rules.classes) {
    assert.equal(subjectConcord(c.class), c.subj1, `class ${c.class} subject concord`);
    assert.equal(objectConcord(c.class), c.obj, `class ${c.class} object concord`);
  }
  for (const p of rules.person_concords) {
    assert.equal(subjectConcord(p.person), p.subj1, `${p.person} subject concord`);
    assert.equal(objectConcord(p.person), p.obj, `${p.person} object concord`);
  }
});

test("subjectConcord returns undefined for an unknown class", () => {
  assert.equal(subjectConcord("99"), undefined);
  assert.equal(objectConcord("99"), undefined);
});

// --- Task 5: checkAgreement -------------------------------------------------

test("checkAgreement: class 2 abantu with ba- verb matches (as draft rules, 'check this')", () => {
  const r = checkAgreement("abantu", "ba-khanya");
  assert.equal(r.status, "match");
  assert.equal(r.concord, "ba");
  assert.deepEqual(r.candidates, ["2"]);
  assert.match(r.reason, /check this/);
});

test("checkAgreement: ambiguous um- noun with u- verb matches both candidates", () => {
  const r = checkAgreement("umuntu", "u-khanya");
  assert.equal(r.status, "match");
  assert.deepEqual(r.candidates, ["1", "3"]);
});

test("checkAgreement: class 9 inja with i- verb matches", () => {
  const r = checkAgreement("inja", "i-khanya");
  assert.equal(r.status, "match");
  assert.equal(r.concord, "i");
  assert.deepEqual(r.candidates, ["9"]);
});

test("checkAgreement: wrong concord for the noun is a mismatch with expected concord and source", () => {
  const r = checkAgreement("abantu", "i-khanya"); // i- is a class 4/9 concord, abantu needs ba-
  assert.equal(r.status, "mismatch");
  assert.equal(r.concord, "i");
  assert.deepEqual(r.candidates, ["2"]);
  const e = r.expected[0];
  assert.equal(e.class, "2");
  assert.equal(e.subjectConcord, "ba");
  assert.ok(e.source.length > 0, "mismatch feedback must carry the rule's source");
});

test("checkAgreement: u- noun with lu- verb is unsure (1a vs 11 ambiguity)", () => {
  const r = checkAgreement("ubaba", "lu-khanya"); // lu- fits class 11, not 1a
  assert.equal(r.status, "unsure");
  assert.deepEqual(r.candidates, ["1a", "11"]);
  assert.match(r.reason, /unsure/);
});

test("checkAgreement: unclassifiable noun is unsure, never an error", () => {
  const r = checkAgreement("thina", "ba-khanya");
  assert.equal(r.status, "unsure");
  assert.deepEqual(r.candidates, []);
  assert.match(r.reason, /unsure/);
});

test("checkAgreement: verb with no known concord is unsure", () => {
  const r = checkAgreement("abantu", "xyz"); // synthetic non-matching token
  assert.equal(r.status, "unsure");
  assert.equal(r.concord, null);
});

test("checkAgreement: personal subject concord is unsure (noun may not be the subject)", () => {
  const r = checkAgreement("abantu", "ngi-khanya"); // ngi- is 1st singular
  assert.equal(r.status, "unsure");
  assert.equal(r.concord, "ngi");
});

test("checkAgreement: results always carry the DRAFT rule status", () => {
  const r = checkAgreement("abantu", "ba-khanya");
  assert.match(r.ruleStatus, /DRAFT/i);
});
