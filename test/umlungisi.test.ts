/**
 * Smoke tests for apps/umlungisi (task: single page, input, result panel).
 * Pure logic only; nouns and concords come from the cited examples.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { analyse, sourceUrl } from "../apps/umlungisi/logic.ts";

const here = dirname(fileURLToPath(import.meta.url));

test("analyse: class 2 noun with ba- verb reports candidates, expected concord and source", () => {
  const r = analyse("abantu", "ba-khanya");
  assert.equal(r.status, "match");
  assert.deepEqual(r.candidates.map((c) => c.class), ["2"]);
  assert.equal(r.candidates[0].subjectConcord, "ba");
  assert.ok(r.candidates[0].sourceUrl.startsWith("https://"));
  assert.match(r.ruleStatus, /DRAFT/);
});

test("analyse: unclassifiable noun stays unsure, never an error", () => {
  const r = analyse("thina", "ba-khanya");
  assert.equal(r.status, "unsure");
  assert.deepEqual(r.candidates, []);
  assert.match(r.reason, /unsure/);
});

test("analyse: ambiguous um- noun shows both candidate classes", () => {
  const r = analyse("umuntu", "u-khanya");
  assert.deepEqual(r.candidates.map((c) => c.class), ["1", "3"]);
  assert.equal(r.candidates.filter((c) => c.subjectConcord === "u").length, 2);
});

test("analyse: mismatch carries the draft-rule caveat and a source link", () => {
  const r = analyse("abantu", "i-khanya");
  assert.equal(r.status, "mismatch");
  assert.ok(r.candidates[0].sourceUrl.length > 0);
  assert.match(r.reason, /draft rules|check this/i);
});

test("sourceUrl extracts the URL from a citation string", () => {
  assert.ok(
    sourceUrl("https://en.wikipedia.org/wiki/Zulu_grammar (sections: ...), fetched 2 Dec 2026").startsWith(
      "https://en.wikipedia.org"
    )
  );
});

test("built bundle (dist) imports core and behaves like the TS core, when present", async () => {
  const distCore = join(here, "..", "dist", "umlungisi", "core.js");
  if (!existsSync(distCore)) return; // smoke: only after npm run build
  const core = await import(pathToFileURL(distCore).href);
  assert.deepEqual(core.classify("abantu"), ["2"]);
  assert.equal(core.subjectConcord("2"), "ba");
  assert.equal(core.checkAgreement("abantu", "ba-khanya").status, "match");
  assert.match(core.meta.status, /DRAFT/);
});
