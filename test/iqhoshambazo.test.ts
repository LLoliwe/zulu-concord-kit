/**
 * Smoke tests for apps/iqhoshambazo (task: round loop, score, rule reveal).
 * Rounds use ONLY the cited example nouns from rules/concords.json.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { allRounds, nextRound, checkAnswer, ruleSetStatus } from "../apps/iqhoshambazo/logic.ts";

const here = dirname(fileURLToPath(import.meta.url));
const rules = JSON.parse(readFileSync(join(here, "..", "rules", "concords.json"), "utf8"));

test("allRounds uses only the cited example nouns, with class and source", () => {
  const rounds = allRounds();
  assert.equal(rounds.length, rules.classes.length);
  for (const r of rounds) {
    const rule = rules.classes.find((c) => c.class === r.class);
    assert.ok(rule, `round class ${r.class} must exist in the rules`);
    assert.equal(r.noun, rule.example.noun, "nouns must come from the cited examples");
    assert.equal(r.expected, rule.subj1);
    assert.ok(r.sourceUrl.startsWith("https://"), "every round must carry a source link");
  }
});

test("nextRound returns one round with a well-formed question", () => {
  const r = nextRound(0.0); // deterministic: first round
  assert.equal(r.noun, rules.classes[0].example.noun);
  assert.ok(r.class.length > 0);
  assert.ok(r.prefix.length > 0);
});

test("checkAnswer: right answer for a class 2 noun is ba (draft rule, cited)", () => {
  const round = allRounds().find((r) => r.class === "2");
  const ok = checkAnswer(round, "ba");
  assert.equal(ok.right, true);
  assert.match(ok.rule, /abantu/);
  assert.match(ok.rule, /draft/i);
  assert.ok(ok.sourceUrl.startsWith("https://"));
});

test("checkAnswer: wrong answer is marked wrong, with the expected form revealed", () => {
  const round = allRounds().find((r) => r.class === "5"); // iqanda -> li
  const bad = checkAnswer(round, "si");
  assert.equal(bad.right, false);
  assert.equal(bad.expected, "li");
  assert.match(bad.rule, /iqanda/);
});

test("checkAnswer: answer comparison is trim- and case-insensitive", () => {
  const round = allRounds().find((r) => r.class === "6"); // amaqanda -> a
  assert.equal(checkAnswer(round, " A ").right, true);
});

test("ruleSetStatus surfaces the DRAFT status to the UI", () => {
  assert.match(ruleSetStatus(), /DRAFT/);
});

test("built bundle main.js has no .ts imports and no duplicated tables, when present", async () => {
  const main = join(here, "..", "dist", "iqhoshambazo", "main.js");
  if (!existsSync(main)) return;
  const src = readFileSync(main, "utf8");
  assert.match(src, /from "\.\/core\.js"/);
  assert.doesNotMatch(src, /\.ts"/);
  // The grammar tables must not be duplicated into the app bundle.
  assert.doesNotMatch(src, /AUTO-GENERATED/);
  const core = await import(pathToFileURL(join(here, "..", "dist", "iqhoshambazo", "core.js")).href);
  assert.deepEqual(core.classify("izinja"), ["10"]);
});
