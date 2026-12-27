# Sample source

The guitar presets use Frank Wen’s FluidR3 GM soundfont, rendered by [MIDI.js Soundfonts](https://github.com/gleitz/midi-js-soundfonts/tree/gh-pages/FluidR3_GM) and distributed under [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/). ScaleFlow extracts individual MP3s unchanged from the steel acoustic, nylon acoustic and clean electric patches. Run `python build_samples.py --guitars-only` to rebuild those banks.

The other recordings in `manifest.json` come from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) and the [Versilian Community Sample Library](https://github.com/sgossner/VCSL), created by Versilian Studios. Both libraries release these recordings under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each manifest entry gives the original path and root pitch. The files here are loudness normalized and converted to mono MP3 at 96 kb/s. The upright piano was sampled by Simon Dalzell of Ivy Audio; credit to him and Versilian Studios is encouraged.

The available libraries do not have dedicated euphonium or alto saxophone samples. ScaleFlow uses tenor trombone recordings for euphonium and tenor saxophone recordings for alto saxophone. Its bass trombone preset uses the VSCO Old Trombone recording set. The custom preset uses flute samples.

`build_samples.py --normalize` regenerates the files and manifest from the original recordings. It requires Python and `imageio-ffmpeg` (`python -m pip install imageio-ffmpeg`).
