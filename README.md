# ClefStride

ClefStride is a browser-based sight-reading practice app for guitar, piano and wind instruments. Choose a range, a key and a rhythm, then follow the score at your own tempo. You can hear reference notes, loop a tricky passage or save it for your next practice session. ClefStride doesn’t use a microphone or grade your playing.

## Development checks

Use Node.js 24 or newer and run `npm ci` from the project root. The browser app runs without npm.

- `npm run check` checks formatting, runs ESLint and runs the tests.
- `npm run format` applies Prettier. Review the diff before committing.
- `npm run lint` and `npm test` run individual checks.

Prettier uses four spaces, single quotes in JavaScript, semicolons and a target width of 115 characters.
Keep formatting-only commits separate from behavior changes. Documentation, samples and generated manifests
are outside the formatting pass. ESLint uses separate globals for browser scripts, the service worker and Node tests.

## How I built ClefStride with Codex

I used OpenAI Codex to program and test ClefStride. I described how I wanted the music to look and sound, tried each change in the browser and used what I saw and heard to guide the next revision. Codex wrote code, ran automated tests and checked the app in Chrome at desktop and phone sizes.

For example, enlarging the highlighted note made it easier to follow, but the stems no longer met the noteheads correctly. I worked with Codex to adjust how the noteheads grow and add tests that check the alignment of stems and beams.

![ClefStride playing a piano exercise in G major across two staves, with middle C highlighted in red](docs/screenshots/grand-staff.png)

## Song library

In **Settings → Music source**, select **Song library**. Choose a melody and written key. Guitar players can select TAB at Intermediate or Expert. Use the main tempo control and press Start. Turn off Repeat for a single playthrough. To loop a shorter passage, select its bars with Repeat on. Choose **Generated exercises** to return to your previous exercise settings.

Use the **Song** or **Saved passage** dropdown above the score to switch pieces. Use **Save / Load** to manage saved passages.

The ten offline studies use the melody line from Alfred Moffat’s public-domain [Our Old Nursery Rhymes](https://www.gutenberg.org/ebooks/61009) (Augener, 1911). The app shows the original page number for each tune. These historical tunes can differ from familiar versions. The studies double note lengths in 2/4 and 6/8 for 4/4 and paired 3/4 bars, tie dotted values and sustain through short phrase-end rests. They omit the accompaniment and lyrics. Playback uses ClefStride’s instruments.

## Play your first exercise

Choose a **Settings level** at the top of Settings. Beginner shows the essentials. Intermediate adds clef, guitar notation, fret limits, chord patterns and more rhythm options. Expert reveals every applicable control. Switching levels preserves the exercise, including hidden choices. Use **Show more settings** at the bottom to move up one level. New profiles start at Beginner. Existing profiles start at Expert until you choose a level.

**Hints** starts on for Beginner and off for Intermediate and Expert. Toggle it in the Settings header to show or hide short explanations. ClefStride remembers your choice separately for each level on this device.

1. Open **Settings → Instrument**. Pick your instrument and set a comfortable range under **Melody** using **Lower note** and **Upper note**. For guitar, choose Intermediate or Expert to set fret limits.
2. Under **Melody**, choose **C major** and **Continuous up and down**.
3. Under **Rhythm**, choose **4/4** and select just quarter notes. At Intermediate or Expert, turn off **Ties** under **Rhythm** for a new note on every beat. Under **Sound**, select **Play along** and turn on the metronome.
4. Close Settings, set the tempo to **60 BPM** and press **Start**. Count four beats, then come in on the next click. Each quarter note lasts one second at this tempo.

For a rhythm exercise, add eighth notes and choose **Notation → Below the staff → Rhythm counts**. Count *1 & 2 & 3 & 4 &* while keeping the numbers on the metronome clicks. A label such as *2–3* means to hold the note through both beats.

## Piano chords

Choose **Settings → Instrument → Piano**, then set **Practice mode** to **Chords**. Start with C major (C, E, G). Select **Sound → Sound source → Sampled instrument** to hear all three piano notes together. Tap a chord to hear it again.

Choose one triad, all major or minor triads, or all 24 in order or shuffled. Chords change every measure, every two beats or every beat. In 3/4, changing every two beats places chords on beats 1 and 3. Select **Notation → Below the staff → Note names** to see the three pitches.

All triads are in root position at concert pitch. Treble places roots from C4 to B4 and bass from G2 to F♯3. On grand staff, roots from C through F♯ use treble and G through B use bass. Switch back to **Single notes** for melody range and key settings.

### Mixed piano practice

Choose **Practice mode → Mixed notes and chords**. Set the melody key and pattern and note range under **Melody**. Choose the triads under **Chords**. Chords replace melody beats and the melody resumes where it left off.

For a 4/4 exercise, select quarter notes, **Every measure**, **2** chords, **End of measure** and **One beat**. Play two melody notes, then one triad on each of beats 3 and 4. Set **Measures with chords** to **50%** to alternate melody-only and mixed measures.

## Guitar practice

### Chords

ClefStride currently supports **17 open guitar chords** in Chords and Mixed practice at every settings level. These common shapes let you practice changes near the nut without a full barre. Each chord has one fingering so the diagram, TAB and playback agree. Future versions will likely add more chords.

See the [one-page chart of all 17 shapes](docs/full-chords.pdf). The [full fretboard studies](docs/full-fretboard.html) also use movable triads such as Bm and G/D that you cannot select in the app.

Under **Settings → Instrument**, select a guitar and set **Practice mode** to **Chords**. Tap a diagram to hear the selected playing pattern. Under **Chord exercise**, pick a single shape, all 17, or one of these exercises.

- **By key** offers C, G and D major, plus A and E minor. Beginner uses three chords. Intermediate adds more major or minor shapes. Advanced includes seventh chords. Each set uses shapes from the open chord library.
- **Choose chords** lets you build a set, starting with C, G, D and Em. Play in library order or shuffle. With two or more chords, shuffle uses each once per round and avoids consecutive repeats across rounds.
- **Progression** repeats one of six fixed sequences, including G–D–Em–C and a 12-bar blues in A. Use one chord per measure for the traditional 12-bar timing.

Set **Change chords** to every measure, every two beats or every beat. In 3/4 the two-beat option changes on beats 1 and 3, so the final chord lasts one beat. At 60 BPM in 4/4, start with one chord per measure for four seconds per chord. Use **Repeat** to focus on a change and **Save / Load** to preserve the exact order and timing of the selected measures.

The diagram runs from low E on the left to high E on the right. The thick top line is the nut. Play open strings marked ○ and skip strings marked ×. Numbers indicate the index (1), middle (2), ring (3) and little (4) fingers. On Dm7, hold both first-fret notes with the index finger.

| Shapes | Chords |
|---|---|
| Major | C, G, D, A, E |
| Minor | Am, Em, Dm |
| Dominant seventh | C7, G7, D7, A7, E7, B7 |
| Minor seventh | Am7, Em7, Dm7 |

### Strumming and arpeggios

Choose **Playing pattern** under Chords. Try Am in 4/4 at 60 BPM with one chord per measure. Tap the diagram or press **Start** and follow the highlighted beat. Switching patterns keeps your current chord sequence. Saved passages include the pattern, and older sections use **All strings together**.

- **Strumming** starts with a downstroke on each chord. Whole, half and quarter notes repeat every four, two and one beats respectively. Eighth and sixteenth notes alternate down and up with two or four strokes per beat. Count sixteenths *1 e & a*. A downstroke (↓) sweeps from low to high, an upstroke (↑) reverses direction and a dash lets the strings ring. A chord change on a dash adds a downstroke.
- **Arpeggios** pick one string per eighth note, moving low to high, high to low, or up and back. Follow the string numbers under the diagram. String 6 is low E and string 1 is high E. The pattern skips muted strings and restarts on each chord.

### Mixed notes and chords

Choose **Mixed notes and chords** under **Settings → Practice mode**. Set the percentage of measures that contain a chord (10%, 25%, 50%, 75% or every measure). Set **Chords per selected measure** from one up to the number of beats in the measure. Start and End group the chords together. Random chooses distinct positions. If the duration cannot fit the selected count, it switches to one beat. **Follow rhythm** groups short notes into whole beats for chord changes. Melody notes can still be as short as a sixteenth. You can also reserve one beat, two beats or the whole measure.

The melody uses your practice key, pattern and fret limits. Chords use the selected open shapes, with simultaneous notes or strumming from whole through sixteenth notes under **Chord playback**. The chord sequence advances independently of the melody. Read stacked pitches and fret numbers at the same horizontal position. Turn on **Show chord diagrams** to see fingerings above the music. Chord names stay aligned with the notes just above the staff or TAB. When strumming, follow the arrows and counts below each diagram. The current step lights up during playback and when you tap a chord.

For three measures of ascending A minor pentatonic and a fourth measure of Am, use the single-note setup below, select **Am**, set **Measures with chords** to **25%** and choose **Whole measure**. Set four measures per system.

### Single notes

Choose **Acoustic guitar**, **Classical guitar** or **Electric guitar (clean)** and select **Sampled instrument** for steel-string, nylon-string or clean electric samples. **Synthesized** remains available and takes over if samples cannot load. Standard tuning is E2, A2, D3, G3, B3, E4 from low to high. Written treble notes sound one octave lower.

Start with **TAB with standard notation** to follow both views together. The top line is high E and the bottom line is low E. A zero means an open string. **TAB only** shows rhythm symbols above the strings. You can switch to **Standard** at any time without changing the exercise.

The default fret range is 0–4. Set the limits anywhere from 0 to 19. Tied notes stay on the same string. If a single fret has no pitches in the chosen scale, ClefStride shows a notice and uses the chromatic pitches on that fret.

- **Full fretboard** rotates through all positions for each pitch. Choose **Chromatic** and **Ascending scales** to cover all 66 positions on frets 0–10 over successive passes.
- **Position-based** uses the minimum fret and up to four frets above it, within your limits.
- **Lowest fret** always uses the lowest available fret for the pitch.

For a two-note-per-string exercise, choose **Position-based** and frets **5–8**. Under **Melody**, select **Minor pentatonic**, **A minor** and **Ascending scales**. Use 4/4, quarter notes, and three measures per system. Turn off ties, rests and added accidentals. From low E to high E, the fret pairs are 5–8, 5–7, 5–7, 5–7, 5–8 and 5–8. Switch to **Major pentatonic** to practice the relative major.

<table border="0" frame="void" rules="none" style="border: 0">
  <tr style="border: 0">
    <td valign="top" style="border: 0"><img src="docs/screenshots/practice-mobile.png" alt="Flute exercise in D major with eighth-note counts below the staff and the current note highlighted" width="312" height="663"></td>
    <td valign="top" style="border: 0"><img src="docs/screenshots/settings-mobile.png" alt="Mobile Settings drawer with live section summaries over the paused score" width="312" height="663"></td>
  </tr>
</table>

## Read the score

Choose **Settings → Layout → Display mode** to control how the music moves. A *system* is one line of music, including both staves when you use the grand staff.

| Display mode | How it works |
| --- | --- |
| Page mode | Turn pages and revisit earlier measures. Set measures per system and systems per page, or let ClefStride fit as many systems as space allows. |
| Continuous | The score follows playback and keeps the current system and the next one in view. |
| Vertical Shuffle | The score moves up in steps, speeding up when necessary to keep the next complete system visible. Adjust the duration and preview the movement in Settings. |
| Horizontal scroll | One continuous system moves past a fixed PLAY marker across the full width of the screen. Rotate your phone to landscape to use it. |

Both vertical modes scale tall music to fit two complete systems when needed. In both vertical modes, selecting **Whole** in 4/4 or enabling **Whole-bar rests** lets ClefStride include extra full measures in newly generated melody passages to scroll toward the upper third during playback. Rest frequency can exceed the selected percentage. Existing music and scheduled chords stay intact.

With **Vertical Shuffle**, enable **Intelligent scroll** to move up one system during a whole note or whole-bar rest when the following music can stay in view. The move follows the tempo. In either vertical mode, pause and double-click or double-tap a measure to resume from it.

- **Settings → Clef** offers treble, bass and grand staff. Grand staff shows one melody. Notes below middle C appear on the bass staff, and middle C and higher notes appear on the treble staff.
- **Notation → Theme** offers Classic, Apple, [Professional](styles/themes/professional.css) and [Grayscale](docs/screenshots/grayscale.png). Professional pairs a white score with navy controls and a cool gray background. Grayscale uses square corners. Apple adapts to the system appearance while keeping the score on white paper. All themes highlight the current note or rest in red. Your choice is saved in this browser.
- **Notation → Below the staff** offers note names, rhythm counts or no labels. **Enlarge highlighted notes** makes the active notehead 25% larger.
- **Notation → Ghost key signature** fades the key signature and adds reminder accidentals beside the notes.
- **Rhythm** controls the meter, note lengths and chance of a whole-bar rest. It also groups ties, slurs and tenuto marks. Find spacing under **Layout** and beams under **Notation**.

## Listen and adjust

The header shows the instrument and sound source. Adjusting your range keeps the selected instrument.

- **Play along** sounds each note as it turns red. **On demand** lets you tap a note or choose **Hear next**. **Silent** turns off reference notes.
- **Count-in** gives one measure before Start and Resume. Choose clicks, a visible countdown or both. The metronome has its own switch and keeps time through rests.
- **Sound source** offers sampled instruments or synthesized tones. Slurred pitches connect smoothly, while Piano and Piano-like sounds keep a distinct attack for each pitch. For sampled piano, the **Damper pedal** controls how long notes ring.
- **Sound → Audio sync** adjusts the timing of the reference sound against the highlight. Check it again when switching speakers or headphones.

## Repeat and save a passage

Choose **Repeat** below the score. Tap one measure or drag across several, then press **Start**. The passage loops after one count-in. Turn Repeat off to continue through the score.

To keep the passage, choose **Save / Load**, enter a name and select **Save selected bars**. Set **Music source** to **Saved passages** and choose from the header dropdown. You can also use **Save / Load** and press **Load selected**. Settings and named passages stay in the current browser. Clearing site data removes them.

**Settings → Start New Session** generates fresh music and clears page history and repeat selections. Your settings and named passages remain available.

## Run locally

ClefStride uses static files. From the repository root, start a local server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [ClefStride on localhost](http://127.0.0.1:8000/). Use a web server that serves `.mjs` as JavaScript. Browsers can block module imports and instrument samples when you open `index.html` directly from disk. The browser runs the modules without Node.js or a build step.

To run the regression tests with Node.js, use the following command from the repository root.

```sh
node --test
```

The tests cover notation, highlighting, rhythm counts, scrolling, slur playback and release notes. For visual changes, also check the running app in portrait and landscape. For audio changes, try both sampled and synthesized sounds.

## Offline use and updates

Open the app over HTTPS or on localhost while online. Wait for **Offline ready** before disconnecting. The service worker caches the app, notation font and recordings. On iPhone, use Safari’s **Share → Add to Home Screen**, then launch the installed app once while online.

ClefStride checks for updates at launch. New users see a welcome message. Returning users see all changes since the last version they dismissed, newest first, under one **What’s New** heading for the installed version. **Help → Full version history** groups all documented changes by minor version. For example, expand **Version 1.1** to read changes from every recorded 1.1.x release.

### Preparing a release

Use **major.minor.patch** for each release. Increase the major number for an incompatible change, the minor number for a new feature, or the patch number for fixes and refinements. Reset the numbers to the right of the one you increase. For example, after 1.23.1 the next fix is 1.23.2, the next feature is 1.24.0 and a breaking change is 2.0.0.

Earlier releases through 1.1.105 were regrouped by feature for Help. The frozen `legacyPatches` table translates previously dismissed updates to the new numbering. Leave it unchanged for future releases.

1. Update the app’s `data-version` and the CSS and JavaScript query versions in [index.html](index.html). Set the same `APP_VERSION` in [sw.js](sw.js) to refresh the offline cache.
2. Prepend a `[version, ...changes]` entry to `releaseNotes` in [app/ui/releases.mjs](app/ui/releases.mjs) for each release, using its full version number. Give each user-visible change its own string. Keep earlier entries so What’s New and Help can group them for display.
3. For a new major or minor version, add a short title to `featureNames` in [app/ui/releases.mjs](app/ui/releases.mjs).
4. For each changed module, update its versioned imports and the matching URL in `sw.js`. If an import changes inside another module, update that module’s version too.
5. Run `npm run check` and check the updated app in a browser, including an offline reload.

## Module interfaces

[Startup](app/main.mjs) passes one session and an ordered list of factories to [connectModules](app/modules.mjs). Each factory receives the shared API and returns the named functions or values it provides. Duplicate names stop startup. Keep mutable practice data in the session.

- Use `create…` for factories. Destructure dependencies that are already available. For callbacks provided later, read them from `api` when the handler runs. Keep the smaller factories inside each module independent by passing only the dependencies they need.
- Use `bind…` for listeners that publish no API. Restore settings after all modules connect. Applying rhythm settings generates a fresh exercise and saves preferences.
- Use `barAt(index)` for layout and `eventAt(index)` for playback. Both use zero-based indices and can extend generated music. For a fixed passage, bar lookup wraps and event lookup returns `null` at the end.
- Use `reflowDisplay()` for layout changes that preserve the current beat. Use `resetExercise()` to replace the music. The playhead position is in beats, the audio clock is in seconds, and `session.beat` is seconds per beat.

## Styles and themes

[style.css](style.css) sets the load order for the app and settings mockups. [Classic](styles/themes/classic.css) defines the base palette. Professional is selected when no theme has been saved. Shared rules in [styles](styles/) cover typography, layout, controls, settings, the score and responsive layouts. [Grayscale](styles/themes/grayscale.css) overrides the palette and selected controls. [Apple](styles/themes/apple.css) adapts the [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) to web controls and respects system appearance, contrast and transparency preferences.

To add a theme, register its stable ID and label in [theme.mjs](app/ui/theme.mjs). Create `styles/themes/<id>.css` and scope overrides to `:root[data-theme='<id>']` or its descendants. Set `--browser-color` for browser chrome. Inline SVG uses the same palette as the interface, including `--paper` for TAB masks, `--diagram-grid` for frets and `--highlight` for the current note. Add the same versioned URL to the end of [style.css](style.css) and the offline list in [sw.js](sw.js). Keep those versions in sync when editing a stylesheet. Run `npm run check` to verify registration and caching.

## Project files and credits

[app/main.mjs](app/main.mjs) connects the controls to the [browser modules](app/). Each practice session shares a [live state object](app/state.mjs) across rendering, playback and scrolling. Module factories receive their dependencies separately so tests can supply a small set of controls, a clock or a mock audio device. Import the relevant module directly in a test to exercise the same code as the browser.

[Music](app/music/) creates exercises and [library](app/library/) supplies songs and saved passages. [Score](app/score/) draws notation, [display](app/display/) handles pagination and scrolling, and [playback](app/playback/) schedules and plays audio. [Settings](app/settings/) manages preferences and storage. [UI](app/ui/) supplies the release history for Help and update dialogs.

[Music theory](app/music/theory.mjs) defines pitch spelling, fretboard positions and chord shapes. [Exercise generation](app/music/generation.mjs) keeps each exercise’s rhythm, pattern and chord sequence independent of the browser. The app supplies a settings snapshot and can request a scrolling hold. Each generated bar shares its note objects with the playback timeline.

[HTML](index.html), [JavaScript](app/main.mjs) and [CSS](style.css) implement the app. The [web app manifest](manifest.webmanifest) defines installation settings, and the [service worker](sw.js) handles offline caching.

The Bravura notation font by Steinberg Media Technologies GmbH is distributed under the [SIL Open Font License 1.1](fonts/LICENSE-Bravura.txt). Guitar samples come from FluidR3 GM via MIDI.js Soundfonts (CC BY 3.0). Other instrument recordings come from Versilian Studios’ VSCO 2 Community Edition and Versilian Community Sample Library under CC0 1.0. See the [sample credits and instrument substitutions](samples/README.md), [recording manifest](samples/manifest.json) and [sample preparation script](build_samples.py).
