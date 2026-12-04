
# Challenge link + handoff — design

## Shape

Three pure functions carry the feature; DOM wiring only consumes them.

- `apps/iqhoshambazo/logic.ts`: `mulberry32(seed)`, `seededRounds(seed, count)`, `parseChallengeHash(hash)`.
- `apps/umlungisi/logic.ts`: `nounFromSearch(search)`.
- Everything stays in the existing apps. `rules/` and `core/` are untouched (no new grammar data, per guardrails).

## Determinism

`mulberry32` (standard 32-bit PRNG, state = one uint32). `seededRounds` runs a Fisher-Yates shuffle of `allRounds()` driven by that PRNG, then slices `count`. Same seed, same shuffle, same order. Distinctness comes for free: `allRounds()` returns one entry per class. The current rule set has 14 classes, so 10 distinct rounds always exist.

Seed picking (normal start) uses Math.random once, for the seed integer only — round selection itself is purely seeded. That keeps `#c=<seed>` replayable while the normal start stays unpredictable.

## Hash protocol

`parseChallengeHash("#c=123")` → 123. Accepts only `#c=` followed by decimal digits (positive integer, no sign, no decimals). Anything else → null. On start: valid seed → play `seededRounds(seed, 10)`; invalid → `seed = 1 + Math.floor(Math.random() * 2**31)`, then `history.replaceState(null, "", "#c=" + seed)` before the first round. The hash is written before play so the URL is shareable from round 1.

## Finish screen

"Copy challenge link" pill (existing button style: white ground, black border, radius 999px). Click: `navigator.clipboard.writeText(location.href)` when available; fallback: a readonly input holding `location.href`, `select()` + `document.execCommand("copy")`. A "Copied" text node appears next to the pill and is removed after 2000ms. The button keeps its label so focus and label never change.

The belt PNG gains one line under the existing footer text: "Can you match my ten? #<seed>", drawn with `#000` on the existing white fill, same Public Sans stack.

## Handoff

After each answer, feedback appends a link-styled pill "Check a phrase" → `../umlungisi/index.html?noun=` + `encodeURIComponent(round.noun)`. It sits with the Next button, not replacing it.

uMlungisi `main.ts` reads `nounFromSearch(location.search)` at load. When it returns a noun, the phrase input is set to that noun alone and the existing render runs — with no verb, `analysePhrase` reports the noun's candidates and stays "unsure", which is exactly the honest output. The existing "abantu bakhanya" default only applies when the input is empty and no noun param exists. No auto-run of a fabricated phrase.

## Visual rules honoured

Pill buttons, `#FFFFFF` ground, `#000` ink, no new colours, no shadows or gradients. Reduced motion is untouched (copy feedback is a text swap, no animation).

## Testing

`test/challenge-link.test.ts` (node:test) covers: seed determinism, cross-seed difference, distinctness, count 10, hash accept/reject, and the noun param parser. Parsers are pure so tests import them from `logic.ts` directly.
