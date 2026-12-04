// Same challenge seed must give the same concord chips, in the same order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { seededRounds, seededChips } from "../apps/iqhoshambazo/logic.ts";

const forms = (seed: number) =>
  seededRounds(seed, 10).map((r, i) => seededChips(r, seed, i + 1).map((c) => c.form).join(","));

test("same seed gives the same chips and order in every round", () => {
  for (const seed of [1, 123, 20261203, 2147483646]) assert.deepEqual(forms(seed), forms(seed));
});

test("each round has 4 distinct chips including the expected concord", () => {
  for (const seed of [7, 20261203]) {
    seededRounds(seed, 10).forEach((r, i) => {
      const c = seededChips(r, seed, i + 1).map((x) => x.form);
      assert.equal(c.length, 4);
      assert.equal(new Set(c).size, 4);
      assert.ok(c.includes(r.expected));
    });
  }
});

test("different seeds do not all collapse to one chip layout", () => {
  assert.notDeepEqual(forms(1), forms(2));
});
