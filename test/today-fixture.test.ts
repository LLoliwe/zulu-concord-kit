import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../apps/iqhoshambazo/main.ts", import.meta.url), "utf8");
test("Today/Me sample fixtures agree on 8 words kept", () => {
  const lists = [...src.matchAll(/words: \[((?:"[a-z]+",? ?)+)\]/g)].map((m) => m[1].split(",").length);
  assert.ok(lists.length >= 2);
  for (const n of lists.filter((x) => x > 5)) assert.equal(n, 8);
});
test("streak tile headline stays short", () => { assert.ok(!src.includes("Start your run")); });
test("no map tile host in CSP", () => {
  for (const f of ["iqhoshambazo", "umlungisi"]) assert.ok(!readFileSync(new URL(`../apps/${f}/index.html`, import.meta.url), "utf8").includes("openfreemap"));
});
