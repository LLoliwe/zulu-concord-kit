/**
 * Challenge link + handoff (task: seeded rounds, hash parser, noun param).
 * Pure functions only; no grammar data is invented here.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seededRounds, parseChallengeHash, mulberry32 } from "../apps/iqhoshambazo/logic.ts";
import { nounFromSearch } from "../apps/umlungisi/logic.ts";

test("mulberry32 is deterministic for a seed and differs across seeds", () => {
  const a1 = mulberry32(42), a2 = mulberry32(42), b = mulberry32(43);
  const seq1 = [a1(), a1(), a1()];
  const seq2 = [a2(), a2(), a2()];
  assert.deepEqual(seq1, seq2);
  assert.notDeepEqual(seq1, [b(), b(), b()]);
  for (const v of seq1) assert.ok(v >= 0 && v < 1, "PRNG output must be in [0,1)");
});

test("same seed gives the identical ordered round list", () => {
  const r1 = seededRounds(123, 10);
  const r2 = seededRounds(123, 10);
  assert.equal(r1.length, 10);
  assert.deepEqual(r1, r2);
});

test("different seeds give different orders (for observable seeds)", () => {
  const r1 = seededRounds(1, 10);
  const r2 = seededRounds(2, 10);
  assert.ok(r1.some((r, i) => r.noun !== r2[i].noun), "seed 1 and 2 should order rounds differently");
});

test("rounds are distinct within a run", () => {
  for (const seed of [0, 1, 7, 999, 2147483646]) {
    const rounds = seededRounds(seed, 10);
    const nouns = rounds.map((r) => r.noun);
    assert.equal(new Set(nouns).size, 10, `seed ${seed} must give 10 distinct nouns`);
  }
});

test("count 10 works and every round carries class, expected concord and source", () => {
  const rounds = seededRounds(2026, 10);
  assert.equal(rounds.length, 10);
  for (const r of rounds) {
    assert.ok(r.noun.length > 0);
    assert.ok(r.class.length > 0);
    assert.ok(r.expected.length > 0);
    assert.ok(r.sourceUrl.startsWith("https://"));
  }
  // distinctness holds for any count the pool can serve
  assert.equal(new Set(seededRounds(5, 14).map((r) => r.noun)).size, 14);
});

test("seededRounds never uses Math.random (determinism under stubbed Math.random)", () => {
  const original = Math.random;
  Math.random = () => { throw new Error("Math.random must not be used in seededRounds"); };
  try {
    const rounds = seededRounds(77, 10);
    assert.equal(rounds.length, 10);
  } finally {
    Math.random = original;
  }
});

test("parseChallengeHash accepts '#c=123' and rejects garbage with null", () => {
  assert.equal(parseChallengeHash("#c=123"), 123);
  assert.equal(parseChallengeHash("#c=1"), 1);
  assert.equal(parseChallengeHash("#c=2147483646"), 2147483646);
  for (const bad of ["", "#", "#c=", "#c=abc", "#c=12.5", "#c=-3", "#c=0", "c=123", "#x=123", "#c=12a", "#C=123", "garbage"]) {
    assert.equal(parseChallengeHash(bad), null, `expected null for ${JSON.stringify(bad)}`);
  }
});

test("nounFromSearch returns the noun for '?noun=abantu' and null otherwise", () => {
  assert.equal(nounFromSearch("?noun=abantu"), "abantu");
  assert.equal(nounFromSearch("?noun=abantu%20bakhanya"), "abantu bakhanya"); // URL-decoded
  assert.equal(nounFromSearch(""), null);
  assert.equal(nounFromSearch("?verb=bakhanya"), null);
  assert.equal(nounFromSearch("?noun="), null);
  assert.equal(nounFromSearch("?noun=abantu&verb=ba"), "abantu");
  assert.equal(nounFromSearch("?other=1&noun=abantu"), "abantu");
});
