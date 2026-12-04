# Near you: provider seam (v8.2)

The Near-you screen renders whatever `NEAR_PROVIDER.search(kind, place)` returns. Today the provider is `sample-fixtures` (live: false), so every card is labelled SAMPLE and uses stock photos of models. No venue, teacher or group on screen is real.

Shape per group: t (title), k (circle/meetup/walk), w (schedule), n (members), d (distance), img, f[] (member photos), v (venue rule), a (accent).
Shape per teacher: n, r (role), img, c (class), d (distance), a.

A real provider must: return only hosts or teachers verified by us; give the venue only after host approval; never match strangers one to one; ask for location permission before sending any lat/lon; and keep photos from the provider with a rights record. No provider is selected. Candidate sources are an inventory task for Scout and need a verified API before any live listing appears.

## Globe seam (v8.6)

The Globe screen reads `GLOBE_PROVIDER.pins()` (city-level pins: id, city, lat, lon, groups count, tutors count) and `GLOBE_PROVIDER.circle()` (people in the user's own circle, by city). Today both are `sample-fixtures` (live: false) and every pin, count and photo is labelled SAMPLE. City level only, never a street. No device location is read. A verified provider replaces the two functions and must keep the same shapes. Land dots come from Natural Earth 110m land via the `world-atlas` package (ISC) and `d3-geo`, sampled on a 2 degree grid into `GLOBE_LAND` in main.ts.

## Recap music beats (v8.6)

The songs, artists and missed-plans beats render only when the recap data carries `music` (SAMPLE fixture only today). Artist and song links are outbound Spotify search URLs (`https://open.spotify.com/search/<artist>`), opened in a new tab. Nothing is streamed or hosted by the app. Real stream and attendance data need a connected source that does not exist yet.

## POPIA
A friend's city is shown only with that friend's own opt-in. Nothing is shared automatically from device location. City level only, never a street. Any live provider must store the opt-in per person and honour withdrawal.

## Globe libraries and licences (v9)
- globe.gl 2.46.2, MIT (bundles three.js MIT, d3 ISC/BSD, h3-js Apache-2.0 and others; see THIRD_PARTY_NOTICES.md). Vendored as apps/shared/rive/globe.gl.min.js.
- Land: Natural Earth 110m land (public domain) via world-atlas (ISC), drawn as dots (hex cells) with no border lines, so no country or disputed borders are shown.
- No map tiles, no keys, no paid APIs, no network calls after the files load. OSM, Overture and Nominatim are not used yet. Using them later needs a self-hosted or licensed tile source and an attribution line.
- The globe falls back to the v8.6 canvas globe when WebGL is not available.
- Privacy: city level only, counts under 5 are hidden, circles and friends appear only with their own opt-in, no minors, no device location read.
