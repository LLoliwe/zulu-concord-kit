# Devpost draft (NOT submitted). Owner review required.

Category: Skeleton Crew. Repo: zulu-concord-kit (private until owner review).
Skip student bonus.

## Name
IsiZulu Dev Kit: uMlungisi and iQhoshambazo

## Short description
A small, honest toolkit for isiZulu subject-concord agreement. Concord rules live in one JSON file with a cited source per rule. Two apps read it: uMlungisi checks a short phrase, iQhoshambazo drills noun classes. Agreement locks a bead strand, mismatch breaks it. When the rules do not cover a case, the app says so instead of guessing.

## What it does
- uMlungisi: type a noun plus verb, get match, mismatch or "unsure", with the rule and its source.
- iQhoshambazo: ten rounds, pick the subject concord for a noun, finish with a downloadable bead belt (PNG).
- One shared rules file, 40 passing tests, no network calls, fonts self-hosted.

## Honest limits
- Rules come from a secondary source (Wikipedia, Zulu grammar) and are marked DRAFT. No first-language speaker has checked them or the Zulu UI wording (app names, Hlola, Asiqiniseki, Iyawa, Isigege siphelele, Thwebula).
- Bead colours are a visual system only. Their meanings differ by region and maker.
- No kasi or township forms. Rudwick 2005 and Brookes 2014 are cited as abstracts only.

## How Kiro was used (write-up)
Kiro Web needs a paid plan, so the build used Kiro CLI (chat, non-interactive) on free access. Kiro generated the rules schema, the two apps and the tests; steering/spec files are in /.kiro (design.md holds the visual rules). I did not take its output on trust: screenshots found ink-on-ink buttons, paper-on-paper labels, a grid bug and a module that failed to parse, and those were fixed by hand and re-tested. Kiro credit use is UNVERIFIED (usage page showed 0/50, grant not yet redeemed). Do not claim credits used.

## Built with
TypeScript, plain JS modules, Node test runner, Bricolage Grotesque and Public Sans (OFL), Kiro CLI.

## Links (fill after owner approval)
- Repo: TBD (public + licence + /.kiro not gitignored)
- uMlungisi URL: TBD
- iQhoshambazo URL: TBD
- YouTube demo (<3 min, public): TBD, needs owner approval to upload
