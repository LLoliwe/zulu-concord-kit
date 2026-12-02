# Result names — design

## One function

`core/concord.ts` gains `labelFor(status: string): string`, a pure lookup over a `Record<string, string>`:

- `match` -> "matches this rule"
- `mismatch` -> "conflicts with this rule"
- `unsure` -> "outside coverage"
- anything else -> "outside coverage" (an unknown status can never claim agreement or conflict)

The record is keyed by plain strings so the function needs no cast (the custom type-stripping in `scripts/build-apps.ts` cannot erase `as Record<...>`). `labelFor` is exported from `core/index.ts`; the app bundles get it through `./core.js` for free.

## Labels reach the user through three channels

1. **checkAgreement reasons** now open with the canonical label ("outside coverage — cannot classify the noun ..."), so the eval set's `reason` field carries the label with no change to `scripts/export-eval.ts` or its seven fixed keys.
2. **uMlungisi** (`apps/umlungisi/logic.ts`): `Report` gains `label` (from `labelFor(result.status)`) and `labelSource` (the deciding candidate's source, or "no rule covers this" when unsure or unsourced). `main.ts` renders a `verdict-label` line under the strand verdict and the `result` row of the reading shows the label instead of "locked/snapped/hollow".
3. **iQhoshambazo** (`apps/iqhoshambazo/logic.ts`): `checkAnswer` derives a `match`/`mismatch` status, exposes `label` and `labelSource` (round source, or "no rule covers this" for an unsourced round). `main.ts` feedback leads with the label and appends the source link or "no rule covers this"; the bead-lock Zulu line stays as secondary copy, unchanged.

## What does not change

Internal statuses, `rules/`, the eval case shape, all existing Zulu strings. The regeneration is `npm run eval-export` (reasons changed) and `npm run build` (core.js, main.js).

## Visual rules

The label line reuses the black-on-white type system (`theme.css`: `.verdict-label`, uppercase, 15px, source link underlined in ink). No new colours, no banner block: it sits under the strand verdict, not above the input.

## Testing

`test/result-labels.test.ts` (written first, red): the three mappings, purity/determinism, the unknown-status fallback, reason-label coupling in `checkAgreement`, `Report.label`/`labelSource` (source vs "no rule covers this"), `checkAnswer.label`/`labelSource` including an unsourced round, and every eval reason carrying its case's canonical label.
