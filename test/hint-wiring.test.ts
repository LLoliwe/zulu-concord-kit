import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { judgeTurn, validateHint, defaultProposal, NOT_COVERED } from "../apps/iqhoshambazo/hint.ts";
const main = readFileSync(new URL("../apps/iqhoshambazo/main.ts", import.meta.url), "utf8");
const build = readFileSync(new URL("../scripts/build-apps.ts", import.meta.url), "utf8");
test("the app imports and calls the hint core, and the build bundles it", () => {
  assert.match(main, /from "\.\/hint\.ts"/); assert.match(build, /"hint\.ts"/);
  for (const f of ["stepCoffee(", "canCheck(", "commitAttempt(", "resumeOffer(", 'renderCoffee($("practice"))']) assert.ok(main.includes(f), f);
});
test("the real coffee pack ships as Planned with no turns and no isiZulu", () => {
  assert.match(main, /COFFEE_REAL = \{ sceneId: "coffee-meetup", revision: 0, status: "planned", hints: \[\], turns: \[\] \}/);
});
const pack = { sceneId: "s", revision: 1, hints: [{ id: "h", needs: "m", text: "t" }] };
const turn = { id: "1", prompt: "p", accepted: ["Ok A"], knownMisses: [{ text: "bad", tag: "m" }] };
test("judge: accepted matches, known miss gets the pack hint, anything else is Not covered", () => {
  assert.equal(judgeTurn(turn, " ok  a ", pack, "x").verdict, "match");
  const r = judgeTurn(turn, "bad", pack, "x"); assert.equal(r.verdict, "miss"); assert.equal(validateHint(defaultProposal(pack, r), pack, r).kind, "hint");
  const v = judgeTurn(turn, "something else", pack, "x"); assert.deepEqual(validateHint("h", pack, v), { kind: "none", label: NOT_COVERED });
});
import { stepCoffee, makeAttemptGate, commitAttempt } from "../apps/iqhoshambazo/hint.ts";
const cp = { sceneId: "c", revision: 1, status: "draft", hints: [{ id: "h", needs: "m", text: "cue" }], turns: [turn, { id: "2", prompt: "q", accepted: ["b"], knownMisses: [] }] };
test("stepCoffee behaviour: match advances, known miss cues, uncovered says Not covered, no save on non-match", () => {
  const g = makeAttemptGate(), s0 = { sceneId: "c", revision: 1, turn: 0, done: false };
  assert.deepEqual(stepCoffee(cp, s0, "ok a", "1", g).next, { sceneId: "c", revision: 1, turn: 1, done: false });
  assert.deepEqual(stepCoffee(cp, s0, "bad", "2", g), { label: "cue", next: null });
  assert.deepEqual(stepCoffee(cp, s0, "zzz", "3", g), { label: NOT_COVERED, next: null });
  assert.equal(stepCoffee(cp, { ...s0, turn: 1 }, "b", "4", g).next.done, true);
  assert.deepEqual(stepCoffee(cp, { ...s0, revision: 9, turn: 1 }, "ok a", "5", g).next.turn, 1);
});
test("save failure keeps the previous record", () => {
  const prev = { turn: 0 }, next = { turn: 1 }; assert.equal(commitAttempt(prev, next, () => { throw new Error("full"); }), prev);
});
test("public build: tapping Friends or Versus shows a coming-soon sheet and does not silently go home", () => {
  assert.match(main, /soonSheet\(t === "friends" \? "Friends" : "Versus"\); return;/);
  assert.ok(!main.includes('t = "home"; }'), "no silent redirect");
  assert.match(main, /function soonSheet\(name\)[\s\S]*role", "status"[\s\S]*coming soon/);
});
