'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const notes = [0, 1, 2].map((b, i) => ({ b, i, d: 1 }));
const state = {
    active: -1,
    loop: null,
    manual: new Map(),
    performance,
    get: (i) => notes[i],
    v: (id) => (id === 'audio' ? 'along' : undefined),
};
const { updateActive, isRed } = vm.runInNewContext(
    app.slice(app.indexOf('function updateActive('), app.indexOf('async function enableAudio(')) +
        app.slice(app.indexOf('function isRed('), app.indexOf('const pitchY =')) +
        '({ updateActive, isRed })',
    state
);

for (const [beat, expected] of [
    [-1, []],
    [0, [0]],
    [0.99, [0]],
    [1, [1]],
    [2, [2]],
]) {
    state.pos = beat;
    updateActive();
    assert.deepEqual(
        notes.filter(isRed).map((note) => note.i),
        expected,
        'Play along at beat ' + beat
    );
}
