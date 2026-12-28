'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSession } = require('../app/state.mjs');
const { createControls } = require('../app/settings/controls.mjs');
const { createStorage } = require('../app/settings/storage.mjs');

test('sessions own their mutable settings, exercise and playback data', () => {
    const first = createSession();
    const second = createSession();
    for (const [key, value] of Object.entries(first)) {
        if (value && typeof value === 'object') assert.notEqual(value, second[key], key);
    }
});

test('switching songs preserves exercise settings and horizontal mode keeps page counts', () => {
    const session = createSession();
    const fields = {};
    const $ = (id) => (fields[id] ??= { id, value: '' });
    const { v, rememberExercise, restoreExercise } = createControls({ session, $ });
    const checks = [{ checked: true }];
    $('key').value = 'D';
    $('barsper').value = '4';
    rememberExercise(checks);
    $('key').value = 'G';
    checks[0].checked = false;
    rememberExercise(checks);
    let saved;
    createStorage(session, {
        $,
        v,
        checks,
        page: () => false,
        verticalMode: () => false,
        controls: () => Object.values(fields),
        sectionHeaders: [],
        writeStorage: (key, data) => {
            saved = JSON.parse(data);
        },
    }).saveSettings();
    assert.equal(saved.values.key, 'D');
    assert.deepEqual(saved.durations, [true]);
    assert.equal(saved.displayModes.page.barsper, '2');
    assert.equal(v('key'), 'G');
    restoreExercise(checks, () => {}, {});
    assert.equal(v('key'), 'D');
    assert.equal(checks[0].checked, true);
    assert.equal(session.exerciseDefaults, null);
});
