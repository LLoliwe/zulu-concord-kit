# Personalisation hooks (designed, not switched on)
Nothing here is live. Tonight only isiZulu is playable, and no adaptive logic runs.
Storage: on device only, one namespace per language pack (`pack:<lang>`), so switching language keeps each pack's progress and a day is credited to one streak only (no double streak credit). No new keys are written for a language that is Planned.
Signals the lesson engine can emit (events, no personal text): answer correct or not, first try or not, time to answer, hint used, item id, skill id, interest tag of the example, session length, day and time bucket.
Adaptation slots, each behind a flag that is off: (1) review scheduler: next-due time per item from recall history (spaced repetition class, e.g. SM-2 or FSRS; choice and licence check pending, Scout); (2) difficulty: pick next item band from recent accuracy, never repeat-inflate mastery; (3) pace: daily goal and session length from the learner's own choice first, suggested only after 7 days of data; (4) interests: example-sentence tags the learner picks, never inferred from contacts or photos.
Rules kept: hard items spaced, no guilt notifications, others' scores hidden by default, no stranger matching, learner can switch every hook off and clear the data.
Audience: base text 17 px, 48 px targets, plain wording, no age or ethnicity question, no assumption about who the learner is.
