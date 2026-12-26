'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const state = {
    M: 4, n: () => 2, verticalRowHeight: () => 100, verticalStartSystem: 0,
    verticalWindowStep: 8, verticalRenderedRows: 24, paper: { scrollTop: 0, clientHeight: 300 },
    events: [], active: 0, loop: null, loadedSection: null, smartFollow: null,
    verticalLastScrollTop: 0, maximumVerticalStart: () => Infinity, draw: () => {}
};
const follow = vm.runInNewContext(
    app.slice(app.indexOf('function smartScrollProgress('), app.indexOf('function followVerticalPlayback(')) +
    '; followSmartScroll', state);
function scroll(measure, elapsed, rest = false, d = state.M, local = 0) {
    const b = measure * state.M + local;
    state.events[0] = { measure, b, d, local, rest };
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
assert.equal(scroll(7, 1.9, false, 2, 2), 100);
assert.equal(scroll(8, 0), 200); // First system beyond the visible area.
for (const meter of [2, 3, 4]) {
    state.M = meter;
    state.smartFollow = null;
    state.paper.scrollTop = 0;
    assert.equal(scroll(0, meter * 0.95, true), 0);
    assert.equal(scroll(1, meter * 0.95, true), 100);
}
state.loop = { first: 0, end: 4 };
assert.equal(scroll(3, 3.9), 100);
assert.equal(scroll(0, 0), 0);
state.loop = null;
scroll(50, 0);
assert.ok(state.verticalStartSystem > 0);
assert.equal(scroll(0, 0), 0);
assert.equal(state.verticalStartSystem, 0);
