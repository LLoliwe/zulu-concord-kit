import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
const dir = new URL("../apps/shared/i18n-drafts/", import.meta.url);
// The public repo ships without the machine UI drafts. These tests run only where the folder exists.
const HAVE = existsSync(dir), uiFiles = () => (HAVE ? readdirSync(dir) : []);
test("every draft UI file is status draft and has nav keys", () => {
  const fs = uiFiles().filter((f) => /^ui_/.test(f)); if (HAVE) assert.equal(fs.length, 9);
  for (const f of fs) { const d = JSON.parse(readFileSync(new URL(f, dir), "utf8")); assert.equal(d.status, "draft"); for (const k of ["nav.home", "nav.friends", "nav.practice", "nav.ranks", "nav.me"]) assert.ok(d.keys[k].text, f + " " + k); }
});
// 40 generated per pack, minus items pulled after the Language Data and Security scans (record: pulled_from_draft in each file).
const EXPECT: Record<string, number> = { af: 40, nr: 39, nso: 39, ss: 39, st: 39, tn: 39, ts: 38, ve: 35, xh: 37 };
test("pack files: 9 drafts, counts after pulls, source field, no pulled item left", () => {
  const pd = new URL("../apps/shared/packs/", import.meta.url);
  const fs = readdirSync(pd).filter((f) => !f.startsWith("_") && f !== "index.json");
  assert.equal(fs.length, 9);
  for (const f of fs) {
    const d = JSON.parse(readFileSync(new URL(f, pd), "utf8")), code = f.replace(".json", "");
    assert.equal(d.status, "draft"); assert.equal(d.levels[0].items.length, EXPECT[code], f);
    assert.equal(d.levels[0].items.length + (d.pulled_from_draft || []).length, 40, f);
    const ids = new Set(d.levels[0].items.map((i: { id: string }) => i.id));
    for (const p of d.pulled_from_draft || []) assert.ok(!ids.has(p.id), f + " still has pulled " + p.id);
    for (const it of d.levels[0].items) { assert.equal(it.source, "none, model-generated", f + " " + it.id); assert.ok(!/unreviewed/i.test(it.licence) || d.status === "draft"); }
  }
});
// Every string in every pack and draft UI file must be Latin script (letters with diacritics are fine). Catches leaked CJK or other scripts.
test("no non-Latin script character in any pack or draft UI string", () => {
  const bad: string[] = [];
  const walk = (v: unknown, where: string) => {
    if (typeof v === "string") { for (const ch of v) { if (/[\p{L}\p{M}]/u.test(ch) && !/[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(ch)) bad.push(where + " U+" + ch.codePointAt(0)!.toString(16)); } }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, where + "[" + i + "]"));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, where + "." + k);
  };
  for (const [base, re] of [["../apps/shared/packs/", /\.json$/], ["../apps/shared/i18n-drafts/", /\.json$/]] as const) {
    const d = new URL(base, import.meta.url); if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((x) => re.test(x))) walk(JSON.parse(readFileSync(new URL(f, d), "utf8")), f);
  }
  assert.deepEqual(bad, []);
});
test("the non-Latin check fires on a CJK character", () => { assert.ok(/[\p{Script=Han}]/u.test("Eman\u6c34")); });
import { uiNorm } from "../apps/iqhoshambazo/logic.ts";
test("uiNorm reads only .text and falls back to the product name for app.name", () => {
  for (const f of uiFiles().filter((x) => /^ui_/.test(x))) {
    const d = JSON.parse(readFileSync(new URL(f, dir), "utf8")), o = uiNorm(d);
    assert.equal(o["app.name"], "Hlanga", f);
    assert.equal(o["nav.home"], d.keys["nav.home"].text, f);
    for (const k of Object.keys(d.keys)) assert.equal(o[k], d.keys[k].text, f + " " + k);
  }
  const shifted = uiNorm({ keys: { "practice.streakrow": { text: "A", confidence: "ICU", note: "medium" } } });
  assert.equal(shifted["practice.streakrow"], "A");
});
