# Grammar guardrails

- Every rule in rules/concords.json must carry its source in _meta or per rule. No source, no rule.
- If a rule is unverified by a speaker, mark status DRAFT and keep it out of the "correct" feedback; show it as "check this".
- Do not invent example sentences. Examples must come from the cited source or a verified speaker.
- When unsure about a form (tone, vowel coalescence, nasal changes), say so in the UI instead of guessing.

## Result names (added by the owner, 2 Dec 2026)

User-facing result labels, in both apps and in the eval reasons, must be exactly one of:
- "matches this rule"
- "conflicts with this rule"
- "outside coverage"

The internal status values (match, mismatch, unsure) stay as they are. "unsure" must always be shown as "outside coverage" and never as an error. Every label is shown with its rule source or the words "no rule covers this".
