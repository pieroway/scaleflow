# ScaleFlow settings reorganization

## Settings levels preview

Open the [interactive comparison](settings-levels.html) or [full screenshot](screenshots/settings-levels.png). On desktop, change an instrument or practice mode in any column to update all three. Select a level to try a single drawer. On phones, switch levels at the top. The preview shares choices until you reload and leaves the app untouched.

Proposal for review. No app behavior changes in this planning step. The [piano chord roadmap](piano-chord-roadmap.md) is parked separately.

Open the [interactive settings mockup](settings-mockup.html) to switch between Overview and Drawer. All sections start expanded. The [Classic piano preview](screenshots/settings-piano-expanded.png) and [Grayscale guitar preview](screenshots/settings-guitar-expanded.png) show two example configurations. Playback, shuffle preview and session actions are illustrative.

## Recommended layout

Keep the current drawer, accordion sections, themes and immediate updates. Put two decisions above the sections so a player can change the exercise without hunting inside a panel. Keep these controls in the scrollable area on small screens.

Example with mixed piano practice

```text
Practice settings                     Collapse all   Close

Instrument             Piano                            ▾
Practice mode          Mixed notes and chords            ▾
Clef                   Grand staff                      ▾

› Melody               D major · Ascending · C3–C5
› Chords              All 24 triads · 2 every other bar
› Rhythm              4/4 · Quarter, eighth
› Layout              Page · 2 measures × 2 systems
› Notation            Note names · Measure numbers
› Sound               Sampled · Play along · 75%

Start new session
```

The summaries show live settings, including values restored from saved music. Allow them to wrap below headings on narrow phones. The mode selector appears for piano and guitar. Show the clef for staff instruments and the notation selector for guitar whenever a score is shown. Show only controls that work for the selected mode.

## Where each control goes

| Area | Controls in reading order | Current location |
|---|---|---|
| **Always visible setup** | Instrument, Practice mode, Clef or Guitar notation | Instrument |
| **Melody** | Key, scale type where applicable, practice pattern, lower and upper note or fret range, guitar fingering, outside-key accidentals and frequency | Practice and Instrument |
| **Chords** | Chord exercise, key and difficulty or chord selection or progression, order, frequency, count, placement, duration, playing pattern or chord playback, guitar diagrams | Instrument |
| **Rhythm** | Time signature, note lengths, Quarter only and Select all, whole-bar rests, ties, slurs, tenuto | Rhythm and Engraving |
| **Layout** | Display mode, measures per system, systems per page, Larger notation, measure spacing, horizontal spacing, intelligent scroll, vertical shuffle duration and preview | Display and Engraving |
| **Notation** | Theme, barlines, measure numbers, beaming, ghost key signature, labels below staff, name format, enlarged highlight | Display, Practice and Engraving |
| **Sound** | Audio mode, volume, Hear next, source, synthesized tone, piano pedal, reference pitch, count-in, metronome, accent, expandable Audio sync with adjustment, ±5 ms and Zero | Audio, Sync and Instrument |

Leave tempo and Start/Pause on the main screen. Keep Repeat and Save / Load in the footer. Put **Start new session** at the end of the drawer with a short explanation that it replaces the exercise and clears repeat selections. Keep it away from Close. Do not add an Apply step or duplicate settings.

## Make related controls easy to discover

- **Practice mode** uses the same labels for guitar and piano. Single notes shows Melody, Chords shows Chords, and Mixed shows both. Other instruments show Melody without a redundant mode selector. Keep the remaining sections in the same order. Hide empty groups.
- **Chords** uses three short subheadings, *Choose chords*, *When to change* and *How to play*. In Chords mode, show **Change chords** with every measure, two beats or beat. In Mixed, put **Measures with chords**, **Chords per selected measure**, **Placement** and **Duration** together. Show a plain-language preview such as “Two one-beat chords on beats 3 and 4 of every other measure.” Random placement should describe the rule without predicting exact beats.
- **Rhythm** keeps time signature visible in every mode. In chord-only practice show a short link to Chords → When to change. Keep optional articulation controls together under *Articulation*. Show guitar strumming in Chords because stroke speed can differ from chord changes.
- **Layout** puts horizontal spacing directly under Proportional when Horizontal scroll is active. Only show system counts and scrolling controls in modes where they apply. Explain that Larger notation can reduce measures per system. Keep visual choices independent of exercise generation.
- **Sound** keeps count-in and metronome together under *Keeping time*. Put Bluetooth timing correction under *Audio sync*. Show the pedal only for sampled piano and tone choices only for supported synthesized instruments. Preserve visual count-in when audio is silent.
- Keep the current values when controls disappear. If a combination becomes invalid, explain the adjustment beside the affected field. Show short hints at the point of use and move longer examples to Help. Use text as well as color for state.

## Common tasks to test

| User wants to… | Proposed path |
|---|---|
| Alternate single notes and two piano chords | Practice mode → Mixed, then Chords → When to change |
| Change a guitar chord every two beats | Practice mode → Chords, then Chords → Change chords |
| Strum sixteenths while changing once a bar | Chords → When to change, then How to play |
| Practice frets 5–8 in TAB | Guitar notation → TAB only, then Melody → Fret range |
| Fit more bars across the screen | Layout → Display mode, then spacing or measures per system |
| Show beat counts | Notation → Below the staff → Rhythm counts |
| Correct delayed Bluetooth sound | Sound → Audio sync |

## Implementation sequence if approved

1. **Move setup and exercise controls.** Refactor the markup built by `groups` and visibility in `describe()`. Reuse existing controls and event handlers. Replace positional assumptions such as hiding the whole section containing measure spacing. Verify every instrument and practice mode before adding summaries.
2. **Move layout, notation and sound.** Use small subheadings and short descriptions. Preserve Classic and Grayscale styling, mobile drawer behavior, scroll position, keyboard focus, accessible names and expand/collapse for visible sections only. Opening a section must never generate new music.
3. **Test and document.** Check the tasks above on desktop and phone in both themes, starting from fresh defaults. Switch between instruments, save an exercise and reload it. Check playback, repeat, page history and offline reload. Update Help paths, README screenshots, release notes and cache versions as features ship. Commit each meaningful change separately.

## Review criteria

Someone unfamiliar with the drawer should be able to find chord count, fret range, horizontal spacing and audio sync without opening unrelated sections. Test the proposed labels before considering a search box, favorites, a wizard or a separate advanced settings screen.
