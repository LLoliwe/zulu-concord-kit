# Design: eval-export

Script: scripts/export-eval.ts. Reads nothing but core/index.ts (classify, subjectConcord, ruleSource, checkAgreement, classes, meta). Writes eval/concord-cases.jsonl, one compact JSON object per line, keys in fixed order, lines sorted by id. No timestamps, no randomness.

Case construction per class C (in rules order):

- own (id `${class}-own`): noun = example noun of C, verb = subjectConcord(C) + "a-" stub. Intended label: "match" if every candidate class returned by classify(noun) shares C's subject concord, else "unsure" (the u- prefix group, 1a vs 11, where no single concord can satisfy both). This is derived from the data, not hardcoded.
- mismatch (id `${class}-mismatch`): same noun, verb = subjectConcord(D) + "a-" where D is the first other class in rules order whose subject concord matches none of the noun's candidate classes and is not a personal concord (a personal concord would yield "unsure", not a mismatch). Intended label: "mismatch".
- unsure-unknown-noun (id `${class}-unsure-unknown-noun`): noun "xyz" (stub, no known prefix), verb = subjectConcord(C) + "a-". Intended label: "unsure".
- unsure-no-concord (id `${class}-unsure-no-concord`): example noun, verb "e-" (stub, starts with no known subject concord). Intended label: "unsure".
- unsure-ambiguous (id `${class}-unsure-ambiguous`), only for classes in an ambiguous prefix group (um- for 1/3, u- for 1a/11): noun "ubaba" (the class 1a example from the rules, u- prefix), verb = subjectConcord(C) + "a-". The concord satisfies only part of the candidate set, so the intended label is "unsure". Skipped when the pairing duplicates the own case (class 1a).

Guard: for every case, checkAgreement(noun, verb).status must equal the intended label, else the script throws (exit non-zero). The emitted "expected" is that verified status; "reason" is checkAgreement's reason, "ruleStatus" mirrors the DRAFT status of the rule set, "source" is the class rule's citation.

Counts with the current rules: 14 classes, 59 cases: 12 "match" (1a and 11 cannot match under v0), 14 "mismatch", 33 "unsure". Classes 1, 3 and 11 carry five cases each (the extra ambiguous one), class 1a's own case doubles as its ambiguous case, the rest carry four. All three expected values are present.

npm run eval-export. Test: test/eval-export.test.ts (node:test) imports the pure builder from the script, checks determinism, presence of all three expected values, a source on every line, DRAFT in every ruleStatus, and file-on-disk consistency. Same style as test/sources.test.ts.
