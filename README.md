# ScaleFlow

ScaleFlow is a music sight-reading practice app for wind players. It generates a continuous score within a chosen written range and plays reference notes while you follow along. You can practice at your own tempo, repeat a passage, and adjust the notation and sound to suit your instrument. ScaleFlow does not listen to or grade your playing.

## Take a look

<img src="docs/screenshots/practice-mobile.png" alt="ScaleFlow practice score on a phone" width="273">

### Settings by category

![Seven settings categories in a three-column masonry layout](docs/screenshots/settings-masonry.png)

## Start practicing

1. Under Instrument, choose an instrument and comfortable written range. Under Practice, choose a key.
2. Under Rhythm, choose note lengths; under Practice, choose a pattern.
3. Set a tempo and press **Start**. One measure of count-in clicks plays before the exercise begins.
4. Follow the highlighted notes. Use **Pause** and **Resume** to keep your place, or **Repeat** to work on a passage.

A new installation starts with the Piano instrument, a C4–C5 written range, C major, 4/4, whole, half, and quarter notes, proportional measure spacing, ties, Play along audio, sampled sound, and 75% volume. Switch to Synthesized for simple tones. Your settings are saved in the browser. **Start New Session** generates a new exercise while keeping those settings.

## Practice controls

- **Instrument.** Presets set the clef, written range, reference pitch, and sound for piano, flute, piccolo, brass, and reed instruments. Custom settings let you choose these yourself.
- **Practice.** Choose the key, note-generation pattern, and accidental frequency. Select bars with Repeat, then use **Save / Load** below the score to save a named section in this browser or reopen it later as a standalone score. You can also start a new session.
- **Rhythm and notation.** Choose the meter, note lengths, whole-bar rests, measure spacing, beams, ties, slurs, tenuto marks, note names, and a larger notation view.
- **Display.** Page mode lets you revisit pages. Scrolling mode moves the score past a play marker. Page transitions and layout can be adjusted.
- **Audio.** Play along, On demand, and Silent modes control when reference notes sound. Piano samples are the default; choose synthesized tones or recorded instrument samples. Piano mode models the damper (right/sustain) pedal: samples ring past written note lengths when it is down and fade at the notated end when it is up. The metronome, volume, and timing adjustment have separate controls.
- **Passages.** Browse earlier pages, repeat selected measures, or start a fresh session.

## Offline use

ScaleFlow is a browser-based progressive web app with no backend or account requirement. Serve the project over HTTP or HTTPS; do not open `index.html` directly with a `file://` URL, since browsers restrict loading the separate sample files in that mode. Open it once while online and wait for **Offline ready** before disconnecting. The service worker caches the app, font, and instrument recordings. An HTTPS host is needed for installable and offline behavior, and all asset paths are relative.

## App updates

The app checks for service-worker updates whenever it opens. A new worker downloads the versioned app assets, activates immediately, and removes older `scaleflow-*` caches without deleting saved sections or settings. If activation changes the page controller, the page reloads after any open What's New dialog is dismissed. Release notes appear once per app version.

For a release, keep the `data-version` on `#app` in `index.html`, `APP_VERSION` in `sw.js`, and the CSS/JavaScript query versions in `index.html` and `sw.js` in sync. The cache name is derived from `APP_VERSION`. Prepend a `[version, ...changes]` entry to `releaseNotes` in `app.js` for each user-facing release. Help shows the full history. What's New shows only releases newer than the last version dismissed in this browser, newest first. First-time visitors see a welcome message.

## Project files and credits

The app is implemented in `index.html`, `app.js`, and `style.css`. `sw.js` manages offline caching, `manifest.webmanifest` defines the installable app, and `samples/manifest.json` maps recorded notes to their source files. `build_samples.py` documents how the sample set is built. A static web server is sufficient to run the project.

The bundled Bravura notation font by Steinberg Media Technologies GmbH is licensed under the SIL Open Font License 1.1. Its license is in `fonts/LICENSE-Bravura.txt`. The instrument recordings come from Versilian Studios' VSCO 2 Community Edition and Versilian Community Sample Library under CC0 1.0. Source paths and instrument substitutions are documented in `samples/README.md`.
