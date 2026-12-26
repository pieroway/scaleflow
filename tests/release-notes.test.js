'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('sw.js', 'utf8');
const current = html.match(/data-version="([^"]+)"/)[1];
const { releaseNotes, validVersion, releasesBetween, compareVersions } = vm.runInNewContext(
    app.slice(app.indexOf('const releaseNotes ='), app.indexOf('function renderReleases(')) +
    '; ({releaseNotes, validVersion, releasesBetween, compareVersions})');
assert.equal(releaseNotes[0][0], current, 'Add release notes for the current version');
assert.ok(worker.includes("APP_VERSION='" + current + "'"));
for (const asset of ['style.css', 'app.js']) assert.ok(html.includes(asset + '?v=' + current));
releaseNotes.forEach(([version, ...changes], index) => {
    assert.ok(validVersion(version));
    assert.ok(changes.length && changes.every(change => change.trim()));
    if (index) assert.ok(compareVersions(releaseNotes[index - 1][0], version) > 0);
});
const versions = (from, to) => Array.from(releasesBetween(from, to), entry => entry[0]);
assert.deepEqual(versions('1.1.1', '1.1.5'), ['1.1.5', '1.1.4', '1.1.3', '1.1.2']);
assert.deepEqual(versions('1.1.4', '1.1.5'), ['1.1.5']);
assert.deepEqual(versions('1.1.9', '1.1.16'), ['1.1.16', '1.1.13']);
assert.deepEqual(versions('1.1.88', '1.1.89'), ['1.1.89']);
assert.deepEqual(versions(current, current), []);
assert.deepEqual(versions('1.2.0', '1.1.89'), []);
assert.equal(versions(null, current).length, releaseNotes.length);
assert.ok(compareVersions('1.10.0', '1.9.99') > 0);
assert.ok(compareVersions('2.0.0', '1.99.99') > 0);
assert.equal(validVersion('invalid'), false);
