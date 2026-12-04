import test from "node:test";
import assert from "node:assert/strict";
import { category, msg } from "../apps/iqhoshambazo/plural.ts";
const CLDR49: Record<string, string[]> = { zu: ["one", "one", "other"], xh: ["other", "one", "other"], st: ["other", "one", "other"], tn: ["other", "one", "other"], af: ["other", "one", "other"], en: ["other", "one", "other"] };
test("CLDR plural categories for 0/1/2 in the runtime", () => { for (const [l, want] of Object.entries(CLDR49)) assert.deepEqual([0, 1, 2].map((n) => category(l, n)), want, l); });
test("every UI plural message at 0/1/2 (English strings use the English rule)", () => {
  const e: Record<string, [string, string, string]> = { day: ["days", "day", "days"], sharedWord: ["s", "", "s"], hardIs: [" hard words are", " hard word is", " hard words are"], hardS: ["s", "", "s"], interest: [" interests", " interest", " interests"], time: [" times in a row", " time", " times in a row"], tries: ["tries", "try", "tries"] };
  for (const [k, v] of Object.entries(e)) [0, 1, 2].forEach((n, i) => assert.equal((msg as any)[k](n), v[i], k + " " + n));
});
test("pinned table agrees with runtime ICU where available", () => { for (const l of Object.keys(CLDR49)) for (const n of [0, 1, 2, 5, 21]) assert.equal(category(l, n), new Intl.PluralRules(l).select(n), l + " " + n); });
