'use strict';
const assert = require('node:assert/strict');
const { createGenerator } = require('../app/music/generation.mjs');

const settings = {
    inst: 'flute',
    clef: 'treble',
    practice: 'notes',
    meter: 4,
    key: 'G',
    range: '28,35',
    pattern: 'up',
    durations: [1],
};
const first = createGenerator(settings);
const second = createGenerator(settings);
settings.durations[0] = 2;
settings.pattern = 'down';
const changed = createGenerator(settings);

// An exercise can run ahead for layout without advancing another exercise or picking up edits.
const bar = first.nextBar();
first.nextBar();
assert.deepEqual(second.nextBar(), bar);
assert.deepEqual(
    bar.notes.map((note) => note.p.m),
    [60, 62, 64, 66]
);
assert.deepEqual(
    changed.nextBar().notes.map((note) => note.d),
    [2, 2]
);
assert.equal(first.events.length, 8);
assert.equal(second.events.length, 4);
assert.equal(bar.notes[0], first.events[0]);
assert.notEqual(bar.notes[0], second.events[0]);
