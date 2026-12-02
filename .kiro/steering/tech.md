# Tech

- TypeScript, Node 22+, no runtime dependencies in the core package. Tests with node:test.
- Core package `core/` exposes pure functions: classify noun by prefix, subjectConcord(class), objectConcord(class), checkAgreement(sentence tokens).
- Apps are static web apps (plain HTML + TS) deployable to a free static host. No backend, no accounts, no analytics, no secrets.
- Generated tables live in `core/generated/` and are produced by `scripts/gen-tables.ts` from `rules/concords.json`. Never hand edit generated files.
- Open-source licence file at the repo root. Do not add .kiro to .gitignore.
