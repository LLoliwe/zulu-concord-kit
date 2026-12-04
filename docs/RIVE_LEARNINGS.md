# Rive learnings (paid Voyager plan, 4 Dec 2026)

How beat.riv was produced: text-authored, not drawn in the Rive visual editor and not hand-assembled binary. docs/rive-src/beat.rml (Rive markup) was built and published with the Rive CLI 1.12.0 (`rive . --publish`) while logged in to workspace lebo-TB8X6 on the Voyager plan ($49 a month, approved by Lebo). The published file is 1488 bytes with 0 errors, 0 warnings and no splash. The earlier free-plan file was 15391 bytes and played a splash for about 3 s. The login is in the vault, not in the repo.

What is built
- State machine "Beat": Enter (slab wipe) -> Hold (looping pulse) -> Exit when the view model boolean `leaving` is true.
- View model: xp, streak, correct (numbers drive three bar widths), accent (colour drives the slab), leaving (boolean).
- Runtime: @rive-app/canvas-lite 2.57.1 (MIT), apps/shared/rive/rive.js and rive.wasm, served locally, no CDN. The wasm path must be set with RuntimeLoader.setWasmUrl, otherwise the file never loads (found in testing).
- Integration: lazy loaded when the recap opens, on by default, ?rive=0 turns it off, skipped for reduced motion. The app sets xp, streak, correct and accent. It never sets `leaving`.

Proof: a real-time capture of a bare page showing only the Rive canvas (rive_proof clip): slab wipes in, bars show xp, streak and correct, no splash, and `leaving=true` collapses the slab. In the app, the Rive canvas sits behind the beat text, so on photo beats it is mostly covered by the photo layer; the bare clip is the proof of the Rive element.

Cost: about 1.5 MB on first use (runtime 572 KB, wasm 915 KB, riv 1.5 KB).
Plan limits (rive.app/pricing, 4 Dec 2026): 25 seats max, 5,000 CLI publishes per seat per month, unlimited files, libraries included.
