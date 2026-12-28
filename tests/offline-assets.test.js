'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path').posix;

// Offline caching is URL-specific. Check the entire static import tree, including version queries.
const worker = fs.readFileSync('sw.js', 'utf8');
const cached = new Set(Array.from(worker.matchAll(/['"`]\.\/([^'"`]+\.mjs[^'"`]*)['"`]/g), (match) => match[1]));
const html = fs.readFileSync('index.html', 'utf8');
const entry = html.match(/<script type="module" src="([^"]+)"/)[1];
const version = worker.match(/const APP_VERSION = '([^']+)'/)[1];
assert.ok(cached.has(entry.replace(version, '${APP_VERSION}')), 'Missing offline entry point: ' + entry);
const files = new Set([entry.split('?')[0]]);
for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(/\bfrom\s+['"](\.\.?\/[^'"]+\.mjs[^'"]*)['"]/g)) {
        const url = path.join(path.dirname(file), specifier);
        assert.ok(cached.has(url), 'Missing offline module: ' + url);
        files.add(url.split('?')[0]);
    }
}
assert.ok(files.has('app/music/generation.mjs'));
assert.ok(files.has('app/library/songs.mjs'));
