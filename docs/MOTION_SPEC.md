# Recap story motion spec (v8.2)

Beat length 3800 ms (auto-advance), tap right = next, tap left = back, hold = pause all animation. Reduced motion: counts snap to final value and entrance/ambient animation is off.
State inputs (same for a future Rive state machine): IN.xp, IN.streak, IN.correct, IN.total. Today the motion is CSS plus a JS counter; it is NOT yet a Rive state machine.

| Beat | Number (count-up 1100 ms, ease-out cubic) | Entrance (0-0.9 s) | Hold ambient (0.9-3.4 s) | Exit (3.42-3.8 s) | Input |
|---|---|---|---|---|---|
| 1 Streak | 0 to 5 | slab wipe 500 ms cubic-bezier(.2,.9,.2,1); numeral slam 620 ms cubic-bezier(.2,1.6,.3,1) from 2.6x, -6deg | numeral pulse 1.3 s ease-in-out; ghost numeral drift 4 s; stripe scroll 1.6 s linear | slab wipe out 380 ms; numeral off left 380 ms ease-in; panel drop 300 ms | IN.streak |
| 2 First try | 0 to 7 (of 9) | as beat 1; 9 squares drop 450 ms staggered 70 ms | as beat 1; square glow 1.2 s staggered | as beat 1 | IN.correct, IN.total |
| 3 Today's XP | 0 to +90 (70 + 20 bonus) | as beat 1 | as beat 1 | as beat 1 | points + bonus |
| 4 Level | 0 to 3; 0 to 340 XP | as beat 1; XP bar grow 1100 ms cubic-bezier(.2,.8,.2,1) | as beat 1 | as beat 1 | IN.xp |
| 5 Back in 3 days | 0 to 8 words | as beat 1; word chips drop 400 ms staggered 80 ms | as beat 1; chips float 1.6 s staggered | as beat 1 | words kept |
| 6 Your week | 0 to 5 days | as beat 1; 7 day tiles drop 450 ms staggered 70 ms | as beat 1; played tiles glow 1.3 s | as beat 1 | week grid |
| 7 Share | none | card slam 600 ms from 2x | card float 2 s | none (last beat, close or share) | none |

Measured with ffmpeg at 12 fps on the beat clips (pixel diff over a 130 px wide frame, threshold 8): changes occur in every 1/12 s step from 0.5 s to the end of each clip, so no dead hold over 1.0 s. Beat 7 is the exception by design.
