import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allRounds, seededChips } from "../apps/iqhoshambazo/logic.ts";

// Pinned rule file, read independently of the card generator.
const pinned = JSON.parse(readFileSync(new URL("../rules/concords.json", import.meta.url), "utf8")).classes;
const byNoun = new Map(pinned.map((c: any) => [c.example.noun, c]));

test("every card's expected answer equals the pinned subject concord for its noun", () => {
  for (const r of allRounds()) {
    const p: any = byNoun.get(r.noun);
    assert.ok(p, "noun not in pinned rule: " + r.noun);
    assert.equal(r.class, p.class, r.noun + " class");
    assert.equal(r.expected, p.subj1, r.noun + " expected concord");
  }
});

test("every card offers the pinned answer among its chips, for many seeds and round numbers", () => {
  for (const r of allRounds()) {
    const p: any = byNoun.get(r.noun);
    for (let seed = 1; seed <= 200; seed++) for (let n = 1; n <= 12; n++) {
      const forms = seededChips(r, seed, n).map((c) => c.form);
      assert.ok(forms.includes(p.subj1), r.noun + " seed " + seed + " round " + n + " lacks " + p.subj1 + ": " + forms.join(","));
    }
  }
});
