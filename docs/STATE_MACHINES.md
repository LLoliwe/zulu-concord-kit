# State machines (design source of truth)
Plain statecharts for every moving flow. The Rive state machine "Beat" (apps/shared/rive/beat.riv, source docs/rive-src/beat.rml) runs inside the recap slab. Entry -> Enter (slab wipe) -> Hold (pulse loop) -> Exit when `leaving` is true.

## Recap (story)
states: idle -> beat[n] (timer 3.8s) -> beat[n+1] ... -> share. Events: tap-right next, tap-left prev, hold pause, receipts-open pause, receipts-close resume, close. Beats with `act` (music, plans) stop auto-advance targets under 300px and keep links tappable. Reduced motion: no timer fill, no count-up.
Rive view model inputs (built): number xp, streak, correct; color accent; boolean leaving. The app sets xp, streak, correct and accent on load; it does not set `leaving` (the CSS exit runs instead), so Exit is proven only in the bare test clip. On by default; ?rive=0 turns it off; reduced motion skips it.

## Booking (Discover)
list -> detail (events only) -> checkout (priced) | ticket (free) -> ticket. Back: checkout->detail, detail->list. Quantity 1..6. Payment is a placeholder state "provider not connected".

## Business listing
applied -> in_review -> approved. Only approved appears in public lists. Review is planned and not live.

## Globe
idle(auto-spin) -> dragging -> idle; pin tap -> selected(city) (fly-to, sheet) -> back -> idle. Filters: all, community, tutors, events, food, my circle. Counts under 5 are hidden.

## Habit
word: new -> kept(1..n) ; miss -> hard (repair bench) -> kept again. Spacing: miss back tomorrow, keep back in 3 days.
sound: WebAudio oscillator blips only (main.ts blip()), off by default, no audio files shipped

## Node (apps/shared/rive/node.riv, source docs/rive-src/node.rml)
Used for map pins (only when a city has 5 or more sample people).
- States: Idle (ring pulse loop), Selected. Switched by boolean `selected`.
- View model: `count` (number, maps to halo size), `accent` (colour), `selected` (boolean).
- Owner split: globe.gl owns the 3D Earth and selection, Rive owns the pulse, HTML owns controls and counts. No scripts in the .riv, no hosted assets.

## Contour (apps/shared/rive/contour.riv, source docs/rive-src/contour.rml)
One state machine "Contour", one looping animation (Breathe, 4 s, rings drift in opposite phases). View model: `level` (0 to 100, mapped by range converters to the width and height of 5 concentric ellipses) and `accent` (core fill). The recap sets `level` per beat from real data (streak/7, first-try share, points/100, XP into level, words/10, days played/7) and eases it in over 0.9 s. Removed from view under Reduce Motion and with ?rive=0.
