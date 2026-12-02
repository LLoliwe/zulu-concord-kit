# Result names — tasks

- [x] 1. Write failing tests in test/result-labels.test.ts (labelFor mappings, purity, unknown-status fallback, app label/labelSource fields, eval reasons).
- [x] 2. core/concord.ts: labelFor + canonical label prefixes in checkAgreement reasons; export from core/index.ts.
- [x] 3. apps/umlungisi: logic.ts label/labelSource on Report; main.ts verdict-label line and result row use the canonical label.
- [x] 4. apps/iqhoshambazo: logic.ts checkAnswer status/label/labelSource; main.ts feedback leads with the label plus source or "no rule covers this".
- [x] 5. npm run eval-export (reasons now carry the labels), npm run build, npm test green; dist self-check intact.
