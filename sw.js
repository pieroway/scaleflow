const APP_VERSION = '1.38.43';
const CACHE = `scaleflow-v${APP_VERSION}`;
const FILES = [
    './',
    './index.html',
    './docs/full-fretboard.html',
    './docs/full-fretboard.pdf',
    './docs/full-chords.pdf',
    './docs/full-fretboard-tab.pdf',
    `./style.css?v=${APP_VERSION}`,
    './styles/themes/classic.css?v=1.36.19',
    './styles/base.css?v=1.36.18',
    './styles/layout.css?v=1.36.19',
    './styles/controls.css?v=1.36.19',
    './styles/settings.css?v=1.36.19',
    './styles/score.css?v=1.38.1',
    './styles/responsive.css?v=1.38.5',
    './styles/themes/grayscale.css?v=1.36.19',
    './styles/themes/apple.css?v=1.38.7',
    './styles/themes/professional.css?v=1.38.0',
    './app/ui/theme.mjs?v=1.38.4',
    './app/music/practice.mjs?v=1.36.14',
    './app/modules.mjs?v=1.36.16',
    './app/state.mjs?v=1.36.13',
    './app/settings/controls.mjs?v=1.36.16',
    './app/playback/transport.mjs?v=1.36.16',
    './app/playback/scheduler.mjs?v=1.36.16',
    './app/display/viewport.mjs?v=1.38.6',
    './app/score/renderer.mjs?v=1.38.6',
    './app/score/layout.mjs?v=1.36.14',
    './app/score/notation.mjs?v=1.38.35',
    './app/display/pages.mjs?v=1.38.9',
    './app/playback/audio.mjs?v=1.36.16',
    './app/display/scroll.mjs?v=1.38.9',
    './app/library/passages.mjs?v=1.38.3',
    './app/settings/storage.mjs?v=1.36.16',
    './app/ui/releases.mjs?v=1.38.43',
    './app/library/songs.mjs?v=1.36.14',
    `./app/main.mjs?v=${APP_VERSION}`,
    './app/ui/elements.mjs?v=1.36.15',
    './app/settings/form.mjs?v=1.38.41',
    './app/settings/hints.mjs?v=1.38.38',
    './app/ui/drawer.mjs?v=1.36.16',
    './app/ui/debug.mjs?v=1.38.35',
    './app/display/pagination.mjs?v=1.36.15',
    './app/settings/ranges.mjs?v=1.36.17',
    './app/music/exercise.mjs?v=1.36.17',
    './app/playback/actions.mjs?v=1.38.3',
    './app/settings/visibility.mjs?v=1.38.38',
    './app/ui/header.mjs?v=1.36.16',
    './app/ui/help.mjs?v=1.38.43',
    './app/display/navigation.mjs?v=1.36.19',
    './app/library/collection.mjs?v=1.38.3',
    './app/settings/events.mjs?v=1.38.3',
    './app/score/setup.mjs?v=1.38.9',
    './app/playback/setup.mjs?v=1.36.16',
    './app/display/setup.mjs?v=1.38.9',
    './app/settings/setup.mjs?v=1.38.3',
    './app/playback/start.mjs?v=1.36.16',
    './app/ui/events.mjs?v=1.36.16',
    './app/ui/startup.mjs?v=1.36.16',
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
    if (new URL(e.request.url).pathname.endsWith('/app/ui/releases.mjs')) {
        e.respondWith(
            fetch(e.request, { cache: 'no-store' }).catch(async () =>
                (await caches.match(e.request)) || Response.error()
            )
        );
        return;
    }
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
