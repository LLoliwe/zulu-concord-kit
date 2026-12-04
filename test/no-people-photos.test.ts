import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
test("the faces folder holds only city photos, blank and the attribution note", () => {
  const ok = (f) => /^(city_[a-z]+\.jpg|blank\.png|ATTRIBUTION\.md)$/.test(f);
  const bad = readdirSync(new URL("../apps/shared/faces/", import.meta.url)).filter((f) => !ok(f));
  assert.deepEqual(bad, []);
});
