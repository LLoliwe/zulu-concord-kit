import { test } from "node:test";
import assert from "node:assert/strict";
import { allRounds, seededChips } from "../apps/iqhoshambazo/logic.ts";
import { classify, classes } from "../core/index.ts";

test("no distractor chip is also a valid concord for another class the noun prefix allows", () => {
  for (const r of allRounds()) {
    const alt = new Set(classify(r.noun).filter((c) => c !== r.class));
    const altForms = new Set(classes.filter((c) => alt.has(c.class)).map((c) => c.subj1).filter((f) => f !== r.expected));
    for (let seed = 1; seed <= 40; seed++) {
      const chips = seededChips(r, seed, 1);
      assert.equal(chips.filter((c) => c.form === r.expected).length, 1);
      for (const c of chips) if (c.form !== r.expected) assert.ok(!altForms.has(c.form), r.noun + " has a second valid chip " + c.form);
    }
  }
});
