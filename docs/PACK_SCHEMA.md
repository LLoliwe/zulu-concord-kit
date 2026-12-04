# Language pack data file (drafts), no network
File: apps/shared/packs/<code>.json, bundled, read at start. Codes: zu xh ss nr nso st tn ts ve af en sasl.
{
  "lang": "isiXhosa",
  "status": "draft",                      // draft = machine draft, not speaker-checked
  "levels": [ { "n": 1, "name": "Beginner", "items": [ { "id": "greet-01", "en": "Hello", "text": "Molo", "note": "", "model": "MADLAD-400 3B", "prompt_id": "p-017", "licence": "Apache-2.0", "category": "greetings", "generated_on": "2026-12-04" } ] } ],
  "levels_planned": [2, 3, 4, 5]          // shown as Planned, no content
}
Rules: item count and categories come from the English source list (greetings, numbers, family, food, places, courtesy). Every item carries model, prompt id and licence. A pack with status draft is badged "Draft, not speaker-checked" on every card. SASL: video-first, no text pack until signs are sourced. isiZulu keeps the engine levels. Progress is stored per pack under `pack:<code>` (cards seen per level), only when a pack exists. The build fails if a pack item lacks model, prompt_id or licence.
Optional per item: "category" (greetings, numbers, family, food, places, courtesy). Not required by the build yet.
