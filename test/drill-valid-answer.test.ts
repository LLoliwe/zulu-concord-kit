import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allRounds, seededChips, seededRounds, drillTypes, checkAnswer } from "../apps/iqhoshambazo/logic.ts";
const pinned = JSON.parse(readFileSync(new URL("../rules/concords.json", import.meta.url), "utf8"));
const TYPES = ["pick", "pick", "build", "pick", "pick", "build", "pick", "pick", "build", "pick"];
test("every card's expected start is the pinned subject concord (all classes)", () => {
  const rounds = allRounds(); assert.ok(rounds.length >= 10);
  for (const r of rounds) { const c = pinned.classes.find((x: any) => x.class === r.class && x.example.noun === r.noun); assert.ok(c, r.noun); assert.equal(r.expected, c.subj1, r.noun); }
});
test("pick cards: exactly one chip equals the pinned concord, for every card and 200 seeds", () => {
  for (const r of allRounds()) { const c = pinned.classes.find((x: any) => x.class === r.class && x.example.noun === r.noun);
    for (let s = 1; s <= 200; s++) for (let n = 1; n <= 10; n++) { const chips = seededChips(r, s, n); assert.equal(chips.length, 4, r.noun); assert.equal(chips.filter((x) => x.form === c.subj1).length, 1, r.noun + " seed " + s); assert.equal(new Set(chips.map((x) => x.form)).size, 4); } }
});
test("uphaphe offers lu- and checks lu as right", () => {
  const r = allRounds().find((x) => x.noun === "uphaphe")!; assert.ok(seededChips(r, 7, 1).some((c) => c.form === "lu")); assert.equal(checkAnswer(r, "lu").right, true);
});
test("build cards keep the pinned concord and only exist when it has 2+ letters", () => {
  for (let s = 1; s <= 300; s++) { const rs = seededRounds(s, 10), ty = drillTypes(rs, TYPES);
    ty.forEach((t, i) => { const c = pinned.classes.find((x: any) => x.class === rs[i].class && x.example.noun === rs[i].noun); assert.equal(rs[i].expected, c.subj1); if (t === "build") assert.ok(c.subj1.length >= 2); }); }
});
