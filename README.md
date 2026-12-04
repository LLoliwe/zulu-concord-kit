# Hlanga (isiZulu Dev Kit)

Built for Kiroween 2026, Skeleton Crew category, by Lebohang Loliwe with Kiro.

A small template for Bantu-language tools. isiZulu noun-class agreement lives in one rules file (`rules/concords.json`). One pure-TypeScript core reads it. Two static web apps sit on that core:

- **Hlanga** (the app in `apps/iqhoshambazo/`), a daily ten-word practice app with a ten-round concord drill. A noun appears, you pick the subject concord that agrees with it. Every answer lands a bead on a ten-place belt. At the end you get a score, a per-class tally and a PNG of your belt.
- **uMlungisi**, a checker. Type a noun and a verb prefix. It shows whether they agree, which rule applies, and draws the result as two strands that lock or break.

Live: https://lloliwe.github.io/zulu-concord-kit/

No backend, no accounts, no analytics. Everything runs in the browser.

## Kiroween entry and how Kiro was used

Category: **Skeleton Crew**. This repo is a small template with two example apps on it.

Kiro files are tracked in `.kiro/` at the repo root:
- **Specs** (`.kiro/specs/`): requirements, design and tasks for the concord core, the apps, challenge links, result names and the eval export.
- **Steering** (`.kiro/steering/`): product, structure, tech, design and grammar guardrails. Replace these when you adapt the template.
- **Hooks** (`.kiro/hooks/`): one regenerates the concord tables and runs the tests when `rules/concords.json` is saved, one runs the core tests when core files are saved.

Honest note: a captured log of a hook firing in Kiro is not in the repo yet. `docs/kiro-hook-evidence/` explains how to add one.

## Honest status

- The rules are a **draft** taken from a secondary source (Wikipedia, "Zulu grammar"). They have **not** been checked by a Zulu speaker. Do not use them to teach or grade anyone until they are.
- Scope is noun prefixes, the primary subject concord (positive indicative) and the object concord. Tone marks are dropped. There is no vocabulary list, no speech and no kasi forms.
- The UI strings in isiZulu are also unverified drafts.
- Bead colours carry no fixed meaning. Beadwork meanings vary by region and maker, so the apps use colour only to tell noun classes apart.

## Run it

You need Node 22.18 or newer, which runs the TypeScript directly. There are no dependencies to install.

```
git clone https://github.com/LLoliwe/zulu-concord-kit.git
cd zulu-concord-kit
npm run gen     # rebuild core/generated/tables.ts from rules/concords.json
npm test        # 112 tests, including property-based tests
PUBLIC_BUILD=1 npm run build   # the release build: writes dist/iqhoshambazo and dist/umlungisi
npm run check:photos           # fails if people photo files are tracked
```

A plain `npm run build` makes the review build. It is for design review only and is not for release. Open `dist/iqhoshambazo/index.html` or `dist/umlungisi/index.html` in a browser.

## Try it in two minutes

1. Open the checker: https://lloliwe.github.io/zulu-concord-kit/umlungisi/
2. Type `abantu bakhanya` and press Hlola. It matches the rule for class 2 and links the source.
3. Type `izinja likhanya`. It conflicts: class 10 takes zi.
4. Type `abantu ukhanya`. It says outside coverage, because u is a personal concord.
5. Open the drill: https://lloliwe.github.io/zulu-concord-kit/iqhoshambazo/ and play ten rounds. At the end, save your belt or copy the challenge link.

## Practice and Coffee demo (Draft)

Practice has a "Today's scene" coffee meetup. The real scene has no turns yet and shows "Planned". A placeholder pack with no isiZulu runs only in the review build. It is Draft. The hint step checks your answer against the pack and says "Not covered" when it does not know. No model is called. Only Zulu is playable. Friends and Versus are Planned. People photos are not in this repository.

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
