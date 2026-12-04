

User story: As a learner who finished a ten-round run, I want a URL that replays exactly my ten rounds in order, so that a friend can try the same challenge and compare belts; and as a learner mid-run, I want to hand a round's noun to uMlungisi, so that I can check a full phrase for it.

1. WHEN seededRounds(seed, count) is called THEN it SHALL return an ordered list of `count` distinct rounds, identical (deep-equal) for every call with the same seed, using a deterministic PRNG (mulberry32) and no Math.random anywhere in the round selection.
2. WHEN seededRounds is called with two different seeds THEN the round orders SHALL differ (for seeds chosen so this is observable).
3. WHEN seededRounds is called with count 10 on the current rule set (14 classes) THEN it SHALL return exactly 10 distinct rounds, each carrying noun, class, expected concord and source, as in allRounds().
4. WHEN a run starts with URL hash of the exact form "#c=<positive integer>" THEN the app SHALL play seededRounds(seed, 10) in order and SHALL NOT write a different seed into the hash.
5. WHEN a run starts without a valid "#c=" hash THEN the app SHALL pick a random integer seed and write it into location.hash via history.replaceState, so the URL is replayable from the first round.
6. WHEN the hash string is anything other than "#c=<positive integer>" (garbage, other keys, negatives, decimals) THEN parseChallengeHash SHALL return null, and the app SHALL fall back to a random seed.
7. WHEN the finish screen is shown THEN it SHALL contain a "Copy challenge link" pill button that copies location.href (navigator.clipboard when present, otherwise selecting a readonly input) and shows "Copied" text for 2 seconds.
8. WHEN the belt PNG is exported THEN the image SHALL additionally print "Can you match my ten? #<seed>" in black text on the white ground.
9. WHEN an answer is given THEN the feedback area SHALL show a "Check a phrase" pill link to ../umlungisi/index.html?noun=<round noun, URL encoded>.
10. WHEN uMlungisi loads with "?noun=<value>" in its query string THEN main.ts SHALL prefill the phrase input with that noun only, SHALL NOT invent a verb or a verdict it cannot know, and nounFromSearch SHALL return the decoded noun for "?noun=abantu" and null otherwise (including empty, missing, or other params).
11. WHEN any of this is built THEN dist SHALL keep the existing self-check passing: no .ts imports in dist, core/ and rules/ untouched by this feature.

