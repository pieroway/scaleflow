const APP_VERSION = '1.36.14';
const CACHE = `scaleflow-v${APP_VERSION}`;
const FILES = [
    './',
    './index.html',
    './docs/full-fretboard.html',
    './docs/full-fretboard.pdf',
    './docs/full-chords.pdf',
    './docs/full-fretboard-tab.pdf',
    `./style.css?v=${APP_VERSION}`,
    './app/music/practice.mjs?v=1.36.14',
    './app/state.mjs?v=1.36.13',
    './app/settings/controls.mjs?v=1.36.14',
    './app/playback/transport.mjs?v=1.36.14',
    './app/playback/scheduler.mjs?v=1.36.14',
    './app/display/viewport.mjs?v=1.36.14',
    './app/score/renderer.mjs?v=1.36.14',
    './app/score/layout.mjs?v=1.36.14',
    './app/score/notation.mjs?v=1.36.14',
    './app/display/pages.mjs?v=1.36.14',
    './app/playback/audio.mjs?v=1.36.14',
    './app/display/scroll.mjs?v=1.36.14',
    './app/library/passages.mjs?v=1.36.14',
    './app/settings/storage.mjs?v=1.36.14',
    './app/ui/releases.mjs?v=1.36.14',
    './app/library/songs.mjs?v=1.36.14',
    `./app.js?v=${APP_VERSION}`,
    './app/music/theory.mjs?v=1.36.10',
    './app/music/generation.mjs?v=1.36.10',
    './samples/manifest.json',
    './manifest.webmanifest',
    './fonts/Bravura.woff2',
    './icon-180.png',
    './icon-192.png',
    './icon-512.png',
];
self.addEventListener('install', (e) =>
    e.waitUntil(
        (async () => {
            const cache = await caches.open(CACHE);
            const response = await fetch('./samples/manifest.json', { cache: 'reload' });
            if (!response.ok) throw Error('Sample list unavailable');
            const manifest = await response.json();
            const files = [
                ...new Set(
                    Object.values(manifest)
                        .flat()
                        .map((item) => './samples/' + item.file)
                ),
            ];
            const assets = [...FILES, ...files].map((url) => new Request(url, { cache: 'reload' }));
            await cache.addAll(assets);
            await self.skipWaiting();
        })()
    )
);
self.addEventListener('activate', (e) =>
    e.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys.filter((k) => k.startsWith('scaleflow-') && k !== CACHE).map((k) => caches.delete(k))
                )
            )
            .then(() => self.clients.claim())
    )
);
self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
    if (e.request.mode === 'navigate') {
        e.respondWith(
            fetch(e.request, { cache: 'no-cache' }).catch(
                async () => (await caches.match(e.request)) || caches.match('./index.html')
            )
        );
        return;
    }
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
