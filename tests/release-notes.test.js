'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('sw.js', 'utf8');
const current = html.match(/data-version="([^"]+)"/)[1];
const {
    releaseNotes,
    validVersion,
    releasesBetween,
    compareVersions,
    changesBetween,
    minorHistory,
    historyVersion,
    legacyPatches,
    featureNames,
} = vm.runInNewContext(
    app.slice(app.indexOf('const releaseNotes ='), app.indexOf('function renderReleases(')) +
        '; ({releaseNotes, validVersion, releasesBetween, compareVersions, changesBetween, minorHistory, historyVersion, legacyPatches, featureNames})'
);
assert.equal(releaseNotes[0][0], current, 'Add release notes for the current version');
const generation = fs.readFileSync('app/music/generation.mjs', 'utf8');
for (const [source, base] of [
    [app, './'],
    [generation, './app/music/'],
]) {
    for (const [, path] of source.matchAll(/from ['"]\.\/([^'"]+\.mjs[^'"]*)['"]/g)) {
        assert.ok(worker.includes(base + path), 'Missing offline module: ' + path);
    }
}
assert.equal(worker.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/)[1], current);
for (const asset of ['style.css', 'app.js']) assert.ok(html.includes(asset + '?v=' + current));
releaseNotes.forEach(([version, ...changes], index) => {
    assert.ok(validVersion(version));
    assert.ok(changes.length && changes.every((change) => change.trim()));
    if (index) assert.ok(compareVersions(releaseNotes[index - 1][0], version) > 0);
});
const versions = (from, to) => Array.from(releasesBetween(from, to), (entry) => entry[0]);
assert.deepEqual(versions('1.1.1', '1.2.0'), ['1.2.0', '1.1.4', '1.1.3', '1.1.2']);
assert.deepEqual(versions('1.1.4', '1.2.0'), ['1.2.0']);
assert.equal(historyVersion('1.1.9'), '1.2.0');
assert.equal(historyVersion('1.1.99'), '1.19.0');
assert.equal(historyVersion('1.1.102'), '1.20.0');
assert.equal(historyVersion('1.1.105'), '1.23.0');
assert.equal(historyVersion(current), current);
const prior = releaseNotes.filter(([v]) => compareVersions(v, '1.23.0') <= 0 && v !== '1.0.0').reverse();
const legacy = Object.values(legacyPatches).flat();
assert.equal(legacy.length, prior.length);
legacy.forEach((patch, i) => assert.equal(historyVersion('1.1.' + patch), prior[i][0]));
assert.deepEqual(versions(historyVersion('1.1.102'), '1.23.1'), ['1.23.1', '1.23.0', '1.22.0', '1.21.0']);
assert.deepEqual(versions(current, current), []);
assert.deepEqual(versions('1.2.0', '1.1.89'), []);
assert.equal(versions(null, current).length, releaseNotes.length);
assert.ok(compareVersions('1.10.0', '1.9.99') > 0);
assert.ok(compareVersions('2.0.0', '1.99.99') > 0);
assert.equal(validVersion('invalid'), false);

const history = minorHistory(releaseNotes);
for (const minor of history.keys()) assert.ok(featureNames[minor], 'Add a Help title for ' + minor);
assert.ok(history.has('1.0') && history.has('1.1'));
assert.deepEqual([...history.values()].flat(), Array.from(changesBetween(null, current)));
assert.deepEqual(Array.from(changesBetween(current, current)), []);

// Simulate skipping three releases, including one with multiple changes.
releaseNotes.unshift(
    ['2.0.8', 'Eight'],
    ['2.0.7', 'Seven A', 'Seven B'],
    ['2.0.6', 'Six'],
    ['2.0.5', 'Five'],
    ['2.0.4', 'Four'],
    ['2.0.0', 'Initial']
);
const missed = ['Eight', 'Seven A', 'Seven B', 'Six', 'Five'];
assert.deepEqual(Array.from(changesBetween('2.0.4', '2.0.8')), missed);
assert.deepEqual(Array.from(minorHistory(releaseNotes).get('2.0')), [...missed, 'Four', 'Initial']);
assert.deepEqual(Array.from(changesBetween(current, '2.0.0')), ['Initial']);
