# Requirements: two apps from one core

uMlungisi (writing checker)
1. WHEN the user types a short isiZulu phrase THEN the app SHALL show detected noun class, expected subject concord, and a source link, or say it is unsure.
2. The app SHALL label all feedback as draft rules.

iQhoshambazo (drill game)
3. WHEN a round starts THEN the game SHALL pick a noun from the cited examples and ask for the matching subject concord.
4. WHEN the player answers THEN the game SHALL show right or wrong plus the rule and its source.
5. The game SHALL work offline after first load and on a slow connection (no large assets).

Both: SHALL import only from core/, never duplicate grammar data.
