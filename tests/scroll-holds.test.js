'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const { createGenerator } = require('../app/music/generation.mjs');
const source = app.slice(app.indexOf('function scrollHoldsEnabled('), app.indexOf('function barAt('));
function generate(mode, whole, rests, M = 4, height = 400) {
    const settings = { mode, restChance: rests ? 10 : 0 };
    const state = {
        M,
        durs: whole ? [4, 1] : [1],
        bars: new Map(),
        events: [],
        generated: 0,
        chordPractice: () => false,
        pianoChords: () => false,
        mixedPractice: () => false,
        guitar: () => false,
        v: (id) => settings[id],
        n: (id) => Number(settings[id]),
        c: () => false,
        measuresPerSystem: () => 2,
        paper: { clientWidth: 600, clientHeight: height },
        metrics: () => ({ H: 100 }),
        targetWidth: () => 600,
    };
    vm.runInNewContext(source, state);
    // With durations ordered longest first, 0.8 always picks a quarter and avoids random rests.
    state.generator = createGenerator(
        { ...settings, inst: 'flute', key: 'C', range: '28,28', meter: M, durations: state.durs },
        { needsScrollHold: state.needsScrollHold, random: () => 0.8 }
    );
    state.events = state.generator.events;
    for (let i = 0; i < 12; i++) state.makeBar();
    assert.equal(
        state.events.reduce((sum, n) => sum + n.d, 0),
        12 * M
    );
    return state.events.filter((e) => e.d === M).map((e) => [e.measure, !!e.rest]);
}
for (const mode of ['vertical', 'shuffle']) {
    assert.deepEqual(generate(mode, true, false), [
        [3, false],
        [7, false],
        [11, false],
    ]);
    assert.deepEqual(generate(mode, false, true, 3), [
        [3, true],
        [7, true],
        [11, true],
    ]);
    assert.deepEqual(generate(mode, true, true, 4, 800), [
        [5, false],
        [11, false],
    ]);
    assert.deepEqual(generate(mode, false, false), []);
    assert.deepEqual(generate(mode, true, false, 3), []);
}
for (const mode of ['page', 'scroll']) assert.deepEqual(generate(mode, true, true), []);
