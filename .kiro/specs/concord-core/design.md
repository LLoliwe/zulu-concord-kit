# Design: concord-core

Data: rules/concords.json (classes, person_concords, known_gaps).
Generator: scripts/gen-tables.ts reads the JSON and writes core/generated/tables.ts (typed maps).
API: classify(noun), subjectConcord(class), objectConcord(class), checkAgreement(noun, verb).
v0 classification is by prefix only. Ambiguous prefixes (um- for classes 1 and 3, ku- for 15 and 17, u- for 1a and 11) return a list of candidate classes, not a single answer.
Verb check: a primary subject concord at the start of a positive indicative verb, matched against the candidate classes. No tone, no coalescence.
