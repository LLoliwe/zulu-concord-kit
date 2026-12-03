/**
 * Property-based tests for checkAgreement (no dependencies).
 * A seeded generator makes hundreds of random cases per property; the seed
 * is printed on failure so any case can be replayed (PBT_SEED=<n> npm test).
 * Verb tokens are synthetic: a concord from the rules, "-", and a random stem.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAgreement, labelFor } from "../core/concord.ts";
import { classes, personConcords } from "../core/generated/tables.ts";

const SEED = Number(process.env.PBT_SEED ?? 20261203);
const RUNS = 500;
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const r = rng(SEED);
const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)];
const letters = "abcdefghijklmnopqrstuvwxyz";
const word = (min = 0, max = 10) =>
  Array.from({ length: min + Math.floor(r() * (max - min + 1)) }, () => pick([...letters])).join("");
const concords = [...new Set(classes.map((c) => c.subj1).filter(Boolean))] as string[];
const nouns = classes.map((c) => c.example?.noun).filter(Boolean) as string[];
const STATUSES = ["match", "mismatch", "unsure"];

function forAll(name: string, gen: () => [string, string], prop: (n: string, v: string) => void) {
  test(name, () => {
    for (let i = 0; i < RUNS; i++) {
      const [n, v] = gen();
      try { prop(n, v); } catch (e) {
        throw new Error(`${name} failed at run ${i}, seed ${SEED}, noun "${n}", verb "${v}": ${(e as Error).message}`);
      }
    }
  });
}

forAll("total: any input gives one of three labels, never throws",
  () => [word(0, 12), word(0, 12)],
  (n, v) => {
    const res = checkAgreement(n, v);
    assert.ok(STATUSES.includes(res.status));
    assert.ok(res.reason.startsWith(labelFor(res.status)));
  });

forAll("sound: mismatch only when the concord fits no candidate class",
  () => [pick(nouns), pick(concords) + "-" + word(1, 8)],
  (n, v) => {
    const res = checkAgreement(n, v);
    const fits = res.expected.map((e) => e.subjectConcord);
    if (res.status === "mismatch") assert.ok(!fits.includes(res.concord!));
    if (res.status === "match") assert.ok(fits.length > 0 && fits.every((f) => f === res.concord));
  });

forAll("own concord: a class example noun with its own concord is never a conflict",
  () => { const c = pick(classes.filter((k) => k.example?.noun && k.subj1)); return [c.example.noun, c.subj1 + "-" + word(1, 8)]; },
  (n, v) => assert.notEqual(checkAgreement(n, v).status, "mismatch"));

forAll("stem-blind: the verb stem after the concord never changes the verdict",
  () => [pick(nouns), pick(concords)],
  (n, c) => {
    const a = checkAgreement(n, c + "-" + word(1, 8)).status;
    const b = checkAgreement(n, c + "-" + word(1, 8)).status;
    assert.equal(a, b);
  });

forAll("grounded: every match or conflict cites a rule source",
  () => [pick(nouns), pick(concords) + "-" + word(1, 6)],
  (n, v) => {
    const res = checkAgreement(n, v);
    if (res.status !== "unsure") assert.ok(res.expected.every((e) => /^https:\/\//.test(e.source)));
  });

const personal = personConcords.map((p) => p.subj1) as string[];
forAll("no guessing: a personal concord that fits no candidate class is never called a conflict",
  () => [pick(nouns), pick(personal) + "-" + word(1, 8)],
  (n, v) => {
    const res = checkAgreement(n, v);
    const fits = res.expected.map((e) => e.subjectConcord);
    if (!fits.includes(res.concord!)) assert.equal(res.status, "unsure");
  });
