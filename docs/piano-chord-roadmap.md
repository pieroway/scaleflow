# Piano chord roadmap

Saved for later. The [settings plan](settings-plan.md) is the current design priority. The remaining phases are proposals, not scheduled releases.

## What already works

- **Phase 1 shipped in the local v1.31.0 build.** All 24 major and minor triads in root position, individual or grouped practice, ordered or shuffled changes, treble, bass and grand staff, simultaneous sampled playback, repeat and saved exercises.
- **The original Phase 3 was implemented early in v1.32.0.** Mixed practice alternates a melody with chord events. Frequency, count, placement and duration are configurable. Both hands do not yet play independent parts.
- v1.32.1 aligned measures across Page mode systems and improved proportional beat placement.

## Phase 2 next — inversions and chord types

1. Start with the existing 24 triads. Add root position, first inversion, second inversion and a mix of positions. Keep root position as the default. A C major test should produce C–E–G, E–G–C and G–C–E with ascending pitches and the same root name.
2. Separate chord identity from the notes actually played. Let the lowest note determine the inversion label. Decide whether to show slash names such as C/E by default. Keep the notation, chord name and audio in agreement.
3. Add dominant, major and minor sevenths, with third inversion available for four-note chords. Then consider diminished, augmented, sus2 and sus4 shapes. Validate note spelling in every key, including accidentals carried across a measure.
4. Apply the options to both Chords and Mixed. Store the exact voicing for saved passages. Load older passages in root position. Check narrow layouts, ledger lines, playback, repeats, shuffle and save/load before expanding the library further.

## Phase 3 follow-up — mixed practice

Retain the existing mixed generator. Extend its choices to the new inversions and chord types. Keep melody range and chord register distinct. Consider an optional key-based chord set and progressions after Phase 2.

## Phase 4 — independent hands

Start with left-hand chords under a right-hand melody on grand staff. Then add right-hand chords over bass notes and different voicings in both hands. Model simultaneous voices independently, including held notes, rests, stems, highlighting, seeking and repeat boundaries. Consider hands-separate listening, broken chords and arpeggios.

## Phase 5 — learning aids

Add an optional keyboard diagram that highlights the actual pitches, followed by printable chord and inversion references generated from the same chord definitions. Link the references from Help → Chords and include them in the offline cache.

## Where to resume

In the music, score and library modules, start with `triads`, `pianoSet`, `pianoEvent`, `chordStackSVG` and saved-section handling. Extend `tests/piano-chords.test.js` and `tests/slur-audio.test.js`. Keep guitar fingering and strum logic separate. Assign release numbers when changes are implemented.
