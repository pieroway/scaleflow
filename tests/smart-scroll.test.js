'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const shuffles = [];
const state = {
    scrollHoldsEnabled: () => false,
    measuresPerSystem: () => state.n('barsper'),
    enabled: true,
    verticalShuffleTarget: null,
    verticalShuffleAnimation: 0,
    c: () => state.enabled,
    measure: () => state.events[0].measure,
    scrollVerticalShuffleSystem: (system) => shuffles.push(system),
    M: 4,
    n: () => 2,
    verticalRowHeight: () => 100,
    verticalStartSystem: 0,
    verticalWindowStep: 8,
    verticalRenderedRows: 24,
    paper: { scrollTop: 0, clientHeight: 300 },
    events: [],
    active: 0,
    loop: null,
    loadedSection: null,
    smartFollow: null,
    verticalLastScrollTop: 0,
    maximumVerticalStart: () => Infinity,
    draw: () => {},
};
const follow = vm.runInNewContext(
    app.slice(app.indexOf('function smartScrollProgress('), app.indexOf('function followVerticalPlayback(')) +
        app.slice(app.indexOf('function followVerticalShuffle('), app.indexOf('function apply(data)')) +
        '; followVerticalShuffle',
    state
);
const chordProgress = vm.runInNewContext('smartScrollProgress', state);
assert.equal(chordProgress({ chord: 'G', local: 0, b: 0, d: 2 }, 1), null);
assert.equal(chordProgress({ chord: 'D', local: 2, b: 2, d: 2 }, 3.9), 1);
function scroll(measure, elapsed, rest = false, d = state.M, local = 0) {
    const b = measure * state.M + local;
    if (state.events[0]?.b !== b) state.events[0] = { measure, b, d, local, rest };
    state.pos = b + elapsed;
    follow();
    return state.paper.scrollTop;
}

assert.equal(scroll(0, 3.9), 0);
assert.equal(Math.round(scroll(1, 1.8)), 50);
assert.equal(scroll(1, 3.8), 100);
assert.equal(scroll(1, 3.9), 100);
assert.equal(scroll(2, 0), 100);
assert.equal(scroll(3, 0.9, false, 1, 3), 100);
assert.equal(scroll(4, 0, false, 1), 100);
assert.equal(scroll(7, 1.9, false, 2, 2), 100);
assert.deepEqual(shuffles, [2, 3]); // Ordinary shuffle still runs on the second-last visible row.
state.enabled = false;
assert.equal(scroll(9, 3.9), 100);
assert.equal(shuffles.at(-1), 4);
state.enabled = true;
state.verticalShuffleAnimation = 1;
assert.equal(scroll(11, 0), 100);
state.verticalShuffleAnimation = 0;
assert.equal(scroll(11, 3.9), 100); // No second move when the animation ends mid-hold.
for (const meter of [2, 3, 4]) {
    state.M = meter;
    state.smartFollow = null;
    state.paper.scrollTop = 0;
    assert.equal(scroll(0, meter * 0.95, true), 0);
    assert.equal(scroll(1, meter * 0.95, true), 100);
}
state.loop = { first: 0, end: 4 };
assert.equal(scroll(3, 3.9), 100);
state.loop = null;
state.paper.scrollTop = 2100;
assert.equal(scroll(45, 3.9), 2200);
assert.ok(state.verticalStartSystem > 0);

state.n = () => 4;
for (const rest of [false, true]) {
    state.paper.scrollTop = 0;
    state.verticalStartSystem = 0;
    state.smartFollow = null;
    assert.equal(Math.round(scroll(5, 1.8, rest)), 50);
    assert.equal(scroll(5, 3.9, rest), 100);
    assert.equal(scroll(6, 3.9, rest), 100); // Keep the last measure visible.
    assert.equal(scroll(7, 3.9, rest), 200);
}

// A late hold can catch up more than one row, even without Intelligent scroll.
state.scrollHoldsEnabled = () => true;
state.enabled = false;
state.paper.clientHeight = 600;
state.n = () => 2;
state.paper.scrollTop = 0;
state.smartFollow = null;
assert.equal(scroll(9, 3.9), 350);
assert.equal(scroll(11, 3.9, true), 450);
