'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('function reflowDisplay()');
const code = app.slice(start, app.indexOf("$('mode').addEventListener", start));
const noop = () => {};
const state = {
    pos: 96 * 4 + 2.5, measuresPerSystem: () => 2, measure: () => Math.floor(state.pos / 4),
    verticalMode: () => true, scrollHoldsEnabled: () => false, verticalWindowStep: 8, maximumVerticalStart: () => Infinity,
    cancelVerticalShuffleAnimation: noop, clearTimeout: noop, verticalTouchClickTimer: 0,
    describe: noop, status: noop, save: noop,
    draw: () => { state.first = state.verticalStartSystem; state.height = 125; },
    verticalRowHeight: () => state.height,
    setVerticalScrollTop: top => { state.top = top; },
    beginVerticalFollow: () => { state.origin = state.top; }
};
vm.runInNewContext(code, state);
state.reflowDisplay();
assert.equal(state.first, 40);
assert.equal(state.origin, 48 * 125);
assert.equal(state.pos, 386.5);

// A saved passage can end before a full window of systems fits.
state.measuresPerSystem = () => 3;
state.maximumVerticalStart = () => 12;
state.reflowDisplay();
assert.equal(state.first, 12);
assert.equal(state.origin, 32 * 125);
assert.equal(state.pos, 386.5);
