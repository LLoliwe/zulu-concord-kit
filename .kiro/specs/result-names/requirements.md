
User story: As a learner reading a result in uMlungisi or iQhoshambazo (or a model reading the eval set), I want every result to be named with the same three agreed phrases, so that I never mistake "unsure" for an error or a verdict a speaker has not checked.

1. WHEN any result is shown to the user THEN the result label SHALL be exactly one of "matches this rule", "conflicts with this rule", "outside coverage", produced by one pure function `labelFor(status)` in core, exported from `core/index.ts`.
2. WHEN the internal status is "match" THEN labelFor SHALL return "matches this rule"; WHEN it is "mismatch" THEN "conflicts with this rule"; WHEN it is "unsure" THEN "outside coverage", never an error wording.
3. WHEN labelFor receives any other string (unknown, empty) THEN it SHALL return "outside coverage", because an unknown status must never claim a match or a conflict.
4. WHEN a result label is shown in either app THEN it SHALL be shown together with its rule source, or the words "no rule covers this" when no source exists.
5. WHEN the eval set is generated THEN each case's reason SHALL contain the canonical label for its expected status.
6. WHEN this is implemented THEN the internal status values ("match", "mismatch", "unsure") SHALL NOT change, `rules/` SHALL be untouched, and no isiZulu text SHALL be invented (existing strings only).
7. WHEN uMlungisi shows a result THEN the reading's "result" row and the verdict area SHALL both use labelFor's output (the old "locked"/"snapped"/"hollow" words are belt/strand copy, not result labels, and are replaced where they acted as the result).
8. WHEN iQhoshambazo checks an answer THEN its feedback SHALL show the canonical label for the answer ("matches this rule" or "conflicts with this rule") with the round's source, or "no rule covers this" for an unsourced round.
