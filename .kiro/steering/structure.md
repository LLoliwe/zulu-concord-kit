# Structure

rules/concords.json            single source of truth for grammar data, with citations
eval/concord-cases.jsonl       generated model-evaluation set (scripts/export-eval.ts)
core/                          shared logic and generated tables
apps/umlungisi/                writing checker app
apps/iqhoshambazo/             drill game app
scripts/gen-tables.ts          rules -> core/generated
.kiro/steering/                this guidance
.kiro/specs/                   requirements, design, tasks
.kiro/hooks/                   automation notes (see hooks/README.md)
