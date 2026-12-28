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

// Cached audio must not start the clock in the frame that positions the score.
const test = require('node:test');
test('paint the current note before scheduling the count-in', async () => {
    const frames = [], order = [];
    const click = app.indexOf("$('start').addEventListener('click', async");
    const handler = app.slice(click, app.indexOf('async function hear(', click));
    let startPlayback;
    const context = {
        $: () => ({addEventListener: (_, fn) => { startPlayback = fn; }}),
        verticalShufflePreviewOrigin:null, verticalResumeBar:null, verticalMode:() => true,
        running:false, starting:false, started:false, version:1, countIn:null,
        enableAudio:async () => true, stopSounds:noop, guide:{}, document:{},
        updateActive:() => order.push('highlight'), positionScore:() => order.push('position'),
        requestAnimationFrame:fn => frames.push(fn), v:() => 'both', M:4,
        clock:() => { order.push('clock'); return 0; },
        status:noop, updatePlaybackCue:noop, schedule:() => order.push('schedule'),
        setInterval:noop, tick:noop
    };
    vm.runInNewContext(handler, context);
    const pending = startPlayback();
    frames.shift()();
    await Promise.resolve();
    assert.deepEqual(order, ['highlight','position']);
    assert.equal(context.countIn, null);
    frames.shift()();
    await pending;
    assert.deepEqual(order, ['highlight','position','clock','schedule']);
});
