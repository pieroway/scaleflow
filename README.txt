SCALEFLOW 1.0 — Progressive Web App

INSTALL ON IPHONE
1. Unzip ScaleFlow-PWA.zip on a computer.
2. Publish the extracted folder containing index.html, app.js, style.css,
   manifest.webmanifest, sw.js and the three PNG icons to an HTTPS static host.
   No build, database, API key or backend is needed.
   Example: https://app.netlify.com/drop (drag the extracted folder into the page).
3. Open the published HTTPS URL in Safari on iPhone.
4. Open Share (or Page Menu > Share), choose Add to Home Screen, enable
   Open as Web App if offered, then tap Add.
5. Launch ScaleFlow from its icon while online at least once. Wait for the
   footer to report Offline ready before attempting to use it offline.

PRACTICE
Start/Pause/Resume and Tempo are always in the top toolbar. Tempo changes
retain the generated notes. Tap Settings or drag the handle from the bottom
in portrait / toward the left in landscape. Use the tabs to switch categories.
Drag the drawer grip down/right, tap Close, or tap outside to dismiss.
Settings are stored on the device using localStorage when available. Each new
session generates fresh music. Ties and slurs are generated within measures.
Reference sounds are synthesized, not instrument recordings.

LOCAL DEVELOPMENT
From the extracted folder run: python -m http.server 8000
Open http://localhost:8000 in a browser on that computer. Service workers work
on localhost or HTTPS; ordinary HTTP on a LAN IP does not provide offline
installation. Use a static HTTPS host for an iPhone installation.

UPDATES
Redeploy all files together at the same URL. Increment the cache version in
sw.js for future code changes. The service worker refreshes on a subsequent
online visit; close and reopen if needed.

VERIFICATION
Chromium browser automation with a mobile-sized viewport passed initial score
rendering, tempo preservation, tabs, instrument changes, rhythm selection,
engraving settings, continuous scrolling, play/pause, landscape layout and
simulated pointer drag opening/closing. Local HTTP navigation in the test
environment was blocked, so actual service-worker caching, persistence across
reloads and Safari/iPhone installation/audio have not been verified. The app
has not been published to an external host.
