'use strict';
const assert = require('node:assert/strict');
const { createPlayhead } = require('../app/playback/transport.mjs');
const notes = [0, 1, 2].map((b, i) => ({ b, i, d: 1 }));
const state = {
    active: -1,
    loop: null,
    manual: new Map(),
    performance,
    eventAt: (i) => notes[i],
    v: (id) => (id === 'audio' ? 'along' : undefined),
};
const { updateActive } = createPlayhead(state, state);
const isRed = require('../app/score/renderer.mjs').createHighlight(state);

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
