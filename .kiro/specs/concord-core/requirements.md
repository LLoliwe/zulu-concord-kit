# Requirements: concord-core

User story: As an app builder, I want isiZulu concord rules defined as data, so that several apps can share one verified rule set.

1. WHEN rules/concords.json changes THEN the system SHALL regenerate core/generated tables and fail the build if any class lacks a source.
2. WHEN given a noun with a known prefix THEN classify() SHALL return its class or "unknown".
3. WHEN given a class THEN subjectConcord() and objectConcord() SHALL return the forms in rules/concords.json.
4. WHEN a sentence pairs a noun with a verb whose subject concord does not match the noun's class THEN checkAgreement() SHALL flag it with the expected concord and the rule's source.
5. IF a noun cannot be classified THEN the system SHALL say it is unsure and SHALL NOT claim an error.
6. The core SHALL have no runtime dependencies and SHALL run in Node and the browser.
