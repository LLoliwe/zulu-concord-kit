# isiZulu Dev Kit

Built for Kiroween 2026, Skeleton Crew category. Built with Kiro.

A small template for Bantu-language tools. isiZulu noun-class agreement lives in one rules file (`rules/concords.json`). One pure-TypeScript core reads it. Two static web apps sit on that core:

- **iQhoshambazo**, a ten-round drill. A noun appears, you pick the subject concord that agrees with it. Every answer lands a bead on a ten-place belt. At the end you get a score, a per-class tally and a PNG of your belt.
- **uMlungisi**, a checker. Type a noun and a verb prefix. It shows whether they agree, which rule applies, and draws the result as two strands that lock or break.

Live: https://lloliwe.github.io/zulu-concord-kit/

No backend, no accounts, no analytics. Everything runs in the browser.

## Honest status

- The rules are a **draft** taken from a secondary source (Wikipedia, "Zulu grammar"). They have **not** been checked by a Zulu speaker. Do not use them to teach or grade anyone until they are.
- Scope is noun prefixes, the primary subject concord (positive indicative) and the object concord. Tone marks are dropped. There is no vocabulary list, no speech and no kasi forms.
- The UI strings in isiZulu are also unverified drafts.
- Bead colours carry no fixed meaning. Beadwork meanings vary by region and maker, so the apps use colour only to tell noun classes apart.

## Run it

```
npm run gen     # rebuild core/generated/tables.ts from rules/concords.json
npm test        # 62 tests
npm run build   # writes dist/iqhoshambazo and dist/umlungisi
```

Open `dist/iqhoshambazo/index.html` or `dist/umlungisi/index.html` in a browser. Node 22 or newer runs the TypeScript directly.

## Layout

```
rules/concords.json   the data, with source and status in _meta
core/                 classify noun, subject/object concord, checkAgreement
apps/iqhoshambazo/    drill
apps/umlungisi/       checker
apps/shared/          theme, beads, fonts (Host Grotesk and Public Sans, both OFL)
test/                 node:test suites
.kiro/                specs, steering and hooks used to build it
```

## Using the template for another language

Replace `rules/concords.json` and the steering notes in `.kiro/steering/`. The core, the tests and both apps read the data, so they follow.

## Licence

MIT for the code. The rule data derives from Wikipedia text and is CC BY-SA 4.0. Fonts keep their own OFL licences in `apps/shared/fonts/`. See `NOTICE`.
