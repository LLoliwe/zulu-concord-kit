import test from "node:test";
import assert from "node:assert/strict";
import { srsReview as review, srsRecall as recall, srsDue as isDue, SRS_DAY as DAY } from "../apps/iqhoshambazo/srs.ts";
const T0 = 1e12;
test("right answers grow the interval, wrong answers reset it and stay due", () => {
  let c = review(undefined, true, T0); const s1 = c.s; c = review(c, true, c.due); assert.ok(c.s > s1);
  const w = review(c, false, c.due); assert.ok(w.s < c.s); assert.equal(w.due, c.due); assert.ok(w.d > c.d);
});
test("recall is 0.9 when elapsed equals stability, and due only after the interval", () => {
  const c = review(undefined, true, T0); assert.ok(Math.abs(recall(c, T0 + c.s * DAY) - 0.9) < 1e-9); assert.equal(isDue(c, c.due - 1), false); assert.equal(isDue(c, c.due), true); assert.equal(isDue(undefined, 0), true);
});
test("harder words grow slower and values stay bounded", () => {
  const a = review(undefined, true, T0), b = Object.assign({}, a, { d: 9 }); const na = review(a, true, a.due), nb = review(b, true, b.due); assert.ok(na.s > nb.s);
  let c = a; for (let i = 0; i < 60; i++) c = review(c, true, c.due); assert.ok(c.s <= 180 && c.d >= 1);
});
import { aiFlag, aiSwitchHtml } from "../apps/iqhoshambazo/srs.ts";
test("fresh habit: Personal signals OFF, Adaptive review ON", () => {
  for (const h of [undefined, null, {}, { ai: {} }]) { assert.equal(aiFlag(h, "sig"), false); assert.equal(aiFlag(h, "sched"), true); }
  assert.equal(aiFlag({ ai: { sig: true } }, "sig"), true); assert.equal(aiFlag({ ai: { sched: false } }, "sched"), false);
});
test("switch markup state always equals aria-checked", () => {
  for (const on of [true, false]) { const x = aiSwitchHtml("sig", on, "L", "S"); assert.ok(x.includes('aria-checked="' + on + '"')); assert.ok(x.includes('role="switch"')); }
});
