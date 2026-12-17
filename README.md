# ScaleFlow 1.1

An installable, offline-capable music practice web app for wind instruments.

## Publish with GitHub Pages

1. Create a public repository named `scaleflow` on GitHub (public is required for GitHub Free).
2. Upload the extracted files directly to the repository root on `main`, including `.nojekyll` if using Git. Commit the files.
3. In Settings > Pages, choose Deploy from a branch, `main`, `/ (root)`, then Save.
4. Once deployed, the site URL will be `https://YOUR-USERNAME.github.io/scaleflow/`.
5. Open that URL in Safari on iPhone, choose Share > Add to Home Screen, enable Open as Web App, then Add.
6. Launch while online and check for Offline ready before testing offline.

Settings use independently expandable sections; the double-chevron button expands or collapses all sections. Expansion states persist on this device.

No build step or backend is required. All app and manifest paths are relative, so project-site deployment is supported. The `.nojekyll` file bypasses Jekyll processing. Future updates should increment the cache version in `sw.js` and commit the changed files. The public repository and published site are accessible to others. See README.txt for original app notes and verification limitations. See README.txt for test coverage and limitations.

Music notation glyphs use Bravura by Steinberg Media Technologies GmbH, bundled as `fonts/Bravura.woff2` under the SIL Open Font License 1.1. See `fonts/LICENSE-Bravura.txt`. The browser downloads and caches the font with the app, so users do not need to install it.
