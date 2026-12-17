# ScaleFlow

ScaleFlow is a music sight-reading practice app for wind players. It generates a continuous score within a chosen written range and plays reference notes while you follow along. You can practice at your own tempo, repeat a passage, and adjust the notation and sound to suit your instrument. ScaleFlow does not listen to or grade your playing.

## Take a look

![ScaleFlow practice score on a phone](docs/screenshots/practice-mobile.png)

### Settings by category

<table>
  <tr>
    <td valign="top"><img src="docs/screenshots/settings-display.png" alt="Expanded Display settings" width="320"></td>
    <td valign="top"><img src="docs/screenshots/settings-instrument.png" alt="Expanded Instrument settings" width="320"></td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/settings-rhythm.png" alt="Expanded Rhythm settings" width="320"></td>
    <td valign="top"><img src="docs/screenshots/settings-engraving.png" alt="Expanded Engraving settings" width="320"></td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/settings-audio.png" alt="Expanded Audio settings" width="320"></td>
    <td valign="top"><img src="docs/screenshots/settings-sync.png" alt="Expanded Sync settings" width="320"></td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/screenshots/settings-exercise.png" alt="Expanded Exercise settings" width="320"></td>
    <td></td>
  </tr>
</table>

## Start practicing

1. Choose an instrument, key, and comfortable written range in Settings.
2. Choose note lengths and a practice pattern under Rhythm and Instrument.
3. Set a tempo and press **Start**. One measure of count-in clicks plays before the exercise begins.
4. Follow the highlighted notes. Use **Pause** and **Resume** to keep your place, or **Repeat** to work on a passage.

A new installation starts with flute, C4–C5, C major, 4/4, whole, half, and quarter notes, proportional measure spacing, ties, Play along audio, sampled sound, and 75% volume. Your settings are saved in the browser. **Start New Session** generates a new exercise while keeping those settings.

## Practice controls

- **Instruments and pitch.** Presets set the clef, written range, and sounding pitch for flute, piccolo, brass, and reed instruments. Custom settings let you choose these yourself. Accidentals and chromatic practice are available.
- **Rhythm and notation.** Choose the meter, note lengths, whole-bar rests, measure spacing, beams, ties, slurs, tenuto marks, note names, and a larger notation view.
- **Display.** Page mode lets you revisit pages. Scrolling mode moves the score past a play marker. Page transitions and layout can be adjusted.
- **Audio.** Play along, Preview, On demand, and Silent modes control when reference notes sound. Choose synthesized sound or recorded instrument samples. The metronome, volume, and timing adjustment have separate controls.
- **Passages.** Browse earlier pages, repeat selected measures, or start a fresh session.

## Offline use

ScaleFlow is a browser-based progressive web app with no backend or account requirement. Open it once while online and wait for **Offline ready** before disconnecting. The service worker caches the app, font, and instrument recordings. An HTTPS host is needed for installable and offline behavior, and all asset paths are relative.

## Project files and credits

The app is implemented in `index.html`, `app.js`, and `style.css`. `sw.js` manages offline caching, `manifest.webmanifest` defines the installable app, and `samples/manifest.json` maps recorded notes to their source files. `build_samples.py` documents how the sample set is built. A static web server is sufficient to run the project.

The bundled Bravura notation font by Steinberg Media Technologies GmbH is licensed under the SIL Open Font License 1.1. Its license is in `fonts/LICENSE-Bravura.txt`. The instrument recordings come from Versilian Studios' VSCO 2 Community Edition and Versilian Community Sample Library under CC0 1.0. Source paths and instrument substitutions are documented in `samples/README.md`.
