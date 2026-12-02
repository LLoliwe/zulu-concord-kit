# Devpost text (DRAFT for the owner to review. Not submitted.)

Category: Skeleton Crew. Student bonus: skipped. Repo: https://github.com/LLoliwe/zulu-concord-kit

## Name
isiZulu Dev Kit: uMlungisi and iQhoshambazo

## Short description
One rules file for isiZulu noun-class agreement, one small core, two apps. uMlungisi checks a noun and verb prefix and says whether it matches a rule, conflicts with it, or is outside coverage. iQhoshambazo is a ten-round drill where each right answer lands a bead on a belt, and a replayable link gives a friend the same ten questions.

## What it does
- uMlungisi: type a noun and a verb. The result is one of three labels, with the rule source or "no rule covers this". It never claims an error it cannot back up.
- iQhoshambazo: ten rounds, pick the subject concord for a noun. Wrong answers show the rule and source. Finish with a belt PNG, a per-class tally and "Copy challenge link". A "Check a phrase" link opens the checker with that noun filled in.
- One rules file (rules/concords.json, 14 noun classes), one core, no network calls, fonts self-hosted.
- eval/concord-cases.jsonl: 59 generated test cases (match, conflict, outside coverage) usable to test any model or tool against the same rules.

## Honest limits
- The rules are a draft from a secondary source (English Wikipedia, "Zulu grammar", CC BY-SA) and no first-language speaker has checked them or the isiZulu interface words.
- Scope is noun prefixes and the primary subject concord (positive indicative) plus the object concord. No vocabulary, no speech, no kasi forms.
- Bead colours only tell classes apart. Their cultural meanings vary by region and maker.

## How Kiro was used
Kiro CLI only (no IDE, Web, Crew, powers or MCP). Kiro Web needs a paid plan.
- Steering: five files in .kiro/steering (product, design, tech, structure, grammar guardrails). The "Result names" rule was written by the owner into steering, and Kiro then changed the core, both apps and the eval set to follow it.
- Specs: concord-core, apps, eval-export, challenge-link, result-names in .kiro/specs. For the last three, tests were written first and seen failing, then the code made them pass. Test count went from 40 to 62.
- Hooks: two hook files are defined in .kiro/hooks. They have not been observed firing from the CLI.
- Verification: Kiro output was not taken on trust. Screenshots found real bugs the tests missed (an invisible white bead, a round counter that never updated, a hint button with no listener).

## Built with
TypeScript, Node test runner, Host Grotesk and Public Sans (OFL), Kiro CLI.

## Links
- Repo: https://github.com/LLoliwe/zulu-concord-kit
- Apps: https://lloliwe.github.io/zulu-concord-kit/
- YouTube demo (under 3 minutes, public): not recorded yet.
