# Requirements: eval-export

User story: As a contributor tuning or replacing the checker logic, I want a machine-readable evaluation set generated from the same rules the apps use, so that any change to core/ is scored against cases whose provenance is the rule file itself.

1. WHEN the export script runs THEN it SHALL write eval/concord-cases.jsonl with one JSON object per line, each of the shape {id, noun, verb, expected, reason, ruleStatus, source}.
2. WHEN a case is generated THEN its expected value SHALL be one of "match", "mismatch", or "unsure", and SHALL be produced only by calling checkAgreement from core/index.ts; the script SHALL exit non-zero if checkAgreement returns a status that disagrees with the case's intended label.
3. WHEN the export runs THEN every noun class in rules/concords.json SHALL contribute: one own-concord case (example noun + the class's subject concord + a stub such as "a-"), one cross-class mismatch case (the same noun + a different class's concord), and unsure cases that are never guessed: a noun with no known prefix, a verb with no known concord, and an ambiguous-prefix case where the prefix group admits one.
4. WHEN a class's own prefix group is ambiguous between classes with different subject concords (u- for 1a and 11) THEN the own-concord pairing SHALL be labelled "unsure" by checkAgreement, and the class SHALL NOT emit a "match" case, because v0 cannot confirm agreement for such a noun; the set SHALL record this rather than guess.
5. WHEN any case is emitted THEN its source field SHALL carry the citation of the rule it was built from, and no grammar fact outside rules/concords.json (via core/index.ts) SHALL be used.
6. WHEN the export runs twice THEN the output SHALL be byte-identical (sorted, no timestamps, no random ids).
7. IF eval/concord-cases.jsonl exists on disk THEN the test suite SHALL verify it equals a fresh build.
