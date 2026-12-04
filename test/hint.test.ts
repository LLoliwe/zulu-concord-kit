import test from "node:test";
import assert from "node:assert/strict";
import { validateHint, makeAttemptGate, resumeOffer, canCheck, commitAttempt, packHash, NO_HINT, NOT_COVERED } from "../apps/iqhoshambazo/hint.ts";
const pack = { sceneId: "coffee", revision: 2, hints: [{ id: "h1", needs: "concord-mismatch", text: "placeholder" }, { id: "h2", needs: "missing-prefix", text: "placeholder" }] };
const miss = (tag: string, o: object = {}) => ({ attemptId: "a1", sceneId: "coffee", revision: 2, verdict: "miss" as const, tag, ...o });
test("a supported hint id is accepted", () => { assert.deepEqual(validateHint("h1", pack, miss("concord-mismatch")), { kind: "hint", hint: pack.hints[0] }); });
test("unknown id, wrong-tag id, non-string and free text are rejected", () => {
  for (const p of ["h9", "h2", 7, null, undefined, "Say ngiyabonga", "h1; drop"]) assert.deepEqual(validateHint(p, pack, miss("concord-mismatch")), { kind: "none", label: NO_HINT });
});
test("stale revision or other scene is rejected", () => {
  assert.equal(validateHint("h1", pack, miss("concord-mismatch", { revision: 1 })).kind, "none");
  assert.equal(validateHint("h1", pack, miss("concord-mismatch", { sceneId: "other" })).kind, "none");
});
test("plausible variant outside the pack is Not covered, never wrong; a match gets no hint", () => {
  assert.deepEqual(validateHint("h1", pack, miss("concord-mismatch", { verdict: "variant-outside-pack" })), { kind: "none", label: NOT_COVERED });
  assert.equal(validateHint("h1", pack, miss("x", { verdict: "match" })).kind, "none");
});
test("repeated Check gives one result per attempt", () => {
  const g = makeAttemptGate(); let n = 0; const a = g("a1", () => ++n); const b = g("a1", () => ++n); assert.equal(a, b); assert.equal(n, 1);
});
test("resume shows only for an unfinished turn on the same revision", () => {
  assert.deepEqual(resumeOffer({ sceneId: "coffee", revision: 2, turn: 3, done: false }, pack, 6), { show: true, turn: 3 });
  for (const s of [null, undefined, { sceneId: "coffee", revision: 2, turn: 3, done: true }, { sceneId: "coffee", revision: 1, turn: 3, done: false }, { sceneId: "coffee", revision: 2, turn: 6, done: false }, { sceneId: "coffee", revision: 2, turn: -1, done: false }]) assert.equal(resumeOffer(s as any, pack, 6).show, false);
});
test("no check before confirm; typed and corrected speech are identical once confirmed", () => {
  assert.equal(canCheck({ attemptId: "a", text: "x", confirmed: false }), false);
  assert.equal(canCheck({ attemptId: "a", text: "  ", confirmed: true }), false);
  assert.equal(canCheck(null), false);
  assert.equal(canCheck({ attemptId: "a", text: "x", confirmed: true }), true);
});
test("an interrupted save leaves result, progress and due unchanged", () => {
  const prev = { result: "miss", progress: { xp: 10, due: 5 } }, next = { result: "match", progress: { xp: 20, due: 9 } };
  assert.deepEqual(commitAttempt(prev, next, () => { throw new Error("quota"); }), prev);
  let saved: unknown = null; assert.deepEqual(commitAttempt(prev, next, (c) => { saved = c; }), next); assert.deepEqual(saved, next);
});
test("pack hash changes when any hint changes", () => {
  const a = packHash(pack), b = packHash({ ...pack, hints: [{ ...pack.hints[0], text: "edited" }, pack.hints[1]] });
  assert.notEqual(a, b); assert.equal(a, packHash(pack));
});
