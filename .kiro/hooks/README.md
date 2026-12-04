# Hook plan (create inside Kiro, not by hand)

Hook 1: on save of rules/concords.json, run `npm run gen && npm test`. Purpose: the demo moment.
Hook 2: on save of any core/ file, run the unit tests.
Create these with Kiro's own hook tool so the hook files in .kiro/hooks/ are genuinely Kiro made. Commit them.
