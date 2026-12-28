'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path').posix;

// Offline caching is URL-specific. Check the entire static import tree, including version queries.
const worker = fs.readFileSync('sw.js', 'utf8');
const version = worker.match(/const APP_VERSION = '([^']+)'/)[1];
const cached = Array.from(worker.matchAll(/['"`]\.\/([^'"`]+\.mjs[^'"`]*)['"`]/g), (match) =>
    match[1].replace('${APP_VERSION}', version)
);
const html = fs.readFileSync('index.html', 'utf8');
const entry = html.match(/<script type="module" src="([^"]+)"/)[1];
const modules = new Map([[entry.split('?')[0], entry]]);
for (const file of modules.keys()) {
    const source = fs.readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(/\b(?:from|import)\s+['"](\.\.?\/[^'"]+\.mjs[^'"]*)['"]/g)) {
        const url = path.join(path.dirname(file), specifier);
        const dependency = url.split('?')[0];
        // Browsers instantiate each URL separately, even when both versions are cached.
        if (modules.has(dependency)) assert.equal(modules.get(dependency), url, 'Conflicting import in ' + file);
        modules.set(dependency, url);
    }
}
assert.deepEqual(cached.sort(), [...modules.values()].sort(), 'The offline cache must match the module graph');
assert.ok(modules.has('app/music/generation.mjs'));
assert.ok(modules.has('app/library/songs.mjs'));
