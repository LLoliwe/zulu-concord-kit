# Tasks: concord-core

- [ ] 1. Scaffold repo, licence, tsconfig, node:test setup.
- [ ] 2. Write scripts/gen-tables.ts and a test that fails when a rule has no source.
- [x] 3. Implement classify() with candidate lists for ambiguous prefixes, with tests from the cited examples only.
- [x] 4. Implement subjectConcord() and objectConcord().
- [x] 5. Implement checkAgreement() for the positive indicative case, with an "unsure" result.
- [x] 6. Add the regen hook (see .kiro/hooks/README.md) and prove it: edit one rule, tables regenerate, tests rerun.
