// Engineering guard for Pyrum's preview core: its hard-coded rule must match the pinned concord rule.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { RULE, TILES, grade } from "../apps/pyrum/core.mjs";
const rules = JSON.parse(readFileSync(new URL("../rules/concords.json", import.meta.url), "utf8"));
test("pyrum RULE matches rules/concords.json class 11", () => {
  const c = rules.classes.find((x) => x.class === String(RULE.nounClass));
  assert.ok(c); assert.equal(c.subj1, RULE.subject); assert.equal(c.example.noun, RULE.noun);
});
test("pyrum grade accepts only the subject prefix from its tiles", () => {
  const ids = TILES.map((t) => t.id); const ok = [];
  for (const a of ids) for (const b of ids) if (a !== b && grade([a, b])) ok.push(a + b);
  assert.deepEqual(ok, ["t2t3"]);
});
