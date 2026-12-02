# Tasks: eval-export

- [x] 1. Spec: requirements, design, tasks in .kiro/specs/eval-export/.
- [x] 2. scripts/export-eval.ts with a pure buildEvalSet() and a writer main, guard that checkAgreement agrees with every intended label.
- [x] 3. npm script "eval-export".
- [x] 4. test/eval-export.test.ts: determinism, all three expected values, source on every line, DRAFT ruleStatus, disk file matches a fresh build.
- [x] 5. Run npm run eval-export and npm test; fix until green.
