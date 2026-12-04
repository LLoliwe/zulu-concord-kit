# Design direction: "Isigqoko" (bead grammar as visual system)

Rejected on 2026-12-02 by the owner: dark ink background, centred card stack, amber/teal glow or gradient underline, a disclaimer banner at the top, generic labels. Do not reintroduce any of it.

## Idea
Noun-class agreement is the product. Zulu beadwork is a coded visual grammar built from one unit, the triangle, in a small set of colours, in rows. We use that as the structure: every noun class owns a bead strand (a repeating row of triangles with its own orientation and colour pair). A concord that agrees repeats the noun's strand exactly. A mismatch breaks the strand: a different triangle orientation and a visible gap, never only a colour change.

Cultural care: bead colour meanings differ by region and maker. Never print a fixed "red means X" meaning. Use the palette and the triangle grammar as a visual system and say once, in the footer, that meanings are regional (sources: Museums Victoria article 16600, Horniman Museum object HC.1999.1024, Missions Museum Germany Zulu beadwork page).

## Visual system
- Ground: pure white #FFFFFF. Ink: true black #000000. No ivory, cream, beige or any off-white anywhere (owner rule, 2026-12-02). Colour lives only on the beads: royal blue, signal red, green, yellow, black, white (white beads carry an ink outline). Flat only. No gradients, no glow, no shadows, no blur.
- Layout: asymmetric, edge-to-edge, hard 2px ink rules, big type that bleeds off the grid. NOT a centred column of rounded cards. Mobile first at 380px, then widen to a 12-column desktop with a full-height bead strand running as a structural band.
- Type: real self-hosted fonts (woff2 in apps/shared/fonts, SIL OFL licences included). A characterful variable display face for the noun and headings, plus a clean text face. Support Zulu text (no missing glyphs). Noun is set huge.
- Class identity: 15 classes map deterministically to 15 distinct strands (orientation x colour pair x rhythm). Pure function, unit tested for uniqueness and determinism.
- Draft honesty: a slim "DRAFT RULES - unverified by a speaker" tag in the header row and full wording in the footer. No banner block at the top.
- No generic labels ("Result", "Candidates" cards). Write like a designed product: short, specific, Zulu-forward with English gloss.
- Motion: WAAPI/CSS only. Beads thread in with stagger, strands lock on match, snap out of phase on mismatch. Every animation has a prefers-reduced-motion fallback that shows the end state instantly. No layout jank.
- Accessibility: AA contrast, visible focus, never colour alone (shape and text carry meaning), keyboard operable, aria-live for results.

## uMlungisi (checker) hero moment
Full-viewport opening: giant input line where the noun is typed straight into the type. On submit the noun's strand threads across the screen, the verb's concord threads below it, and they either lock together (agreement) or visibly fail to align. Result copy sits under it in the same type system.

## iQhoshambazo (drill) feel
A game: rounds with a streak counter and pace, chips are beads you drop onto the noun's strand. Correct beads add to a belt (isigege-like) that grows along the bottom. A 10 round run ends with the finished belt, drawn from the real answers, exportable as a PNG. Wrong answers drop a bead out of the belt. Sound off by default.
