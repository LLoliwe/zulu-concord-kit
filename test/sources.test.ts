/** A rule with no source must fail the test suite. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { validateRules, type Rules } from "../scripts/gen-tables.ts";

const rulesPath = join(dirname(fileURLToPath(import.meta.url)), "..", "rules", "concords.json");
const rules: Rules = JSON.parse(readFileSync(rulesPath, "utf8"));

test("every rule in rules/concords.json carries a source", () => {
  assert.doesNotThrow(() => validateRules(rules));
});

test("validateRules rejects a class rule with no source", () => {
  const broken: Rules = structuredClone(rules);
  broken.classes[0].source = undefined;
  assert.throws(() => validateRules(broken), /class 1 has no source/);
});

test("validateRules rejects a person rule with no source", () => {
  const broken: Rules = structuredClone(rules);
  broken.person_concords[0].source = "";
  assert.throws(() => validateRules(broken), /person 1sg has no source/);
});
