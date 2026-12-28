'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('function reflowDisplay()');
const code = app.slice(start, app.indexOf("$('mode').addEventListener", start));
const noop = () => {};
const state = {
    pos: 96 * 4 + 2.5,
    measuresPerSystem: () => 2,
    measure: () => Math.floor(state.pos / 4),
    verticalMode: () => true,
    M: 4,
    paper: { clientHeight: 400, scrollTop: 0 },
    verticalRenderedRows: 24,
    scrollHoldsEnabled: () => false,
    verticalWindowStep: 8,
    maximumVerticalStart: () => Infinity,
    cancelVerticalShuffleAnimation: noop,
    clearTimeout: noop,
    verticalTouchClickTimer: 0,
    describe: noop,
    status: noop,
    save: noop,
    draw: () => {
        state.first = state.verticalStartSystem;
        state.height = 125;
    },
    verticalRowHeight: () => state.height,
    setVerticalScrollTop: (top) => {
        state.top = top;
    },
    beginVerticalFollow: () => {
        state.origin = state.top;
    },
};
vm.runInNewContext(
    app.slice(app.indexOf('function playbackScrollTop('), app.indexOf('function maximumVerticalStart(')) +
        app.slice(
            app.indexOf('function cancelVerticalShuffleForUser('),
            app.indexOf('function animateVerticalShuffle(')
        ) +
        code,
    state
);
state.verticalResumeBar = 33;
state.verticalSelectedBar = 33;
state.verticalShuffleTarget = 42;
state.reflowDisplay();
assert.equal(state.verticalResumeBar, null);
assert.equal(state.verticalSelectedBar, null);
assert.equal(state.verticalShuffleTarget, null);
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

// Bound both late shuffles and early smart scrolling, even at fractional zoom.
for (const row of [99.25, 131.7, 198.5]) {
    for (const system of [0, 1, 12, 100]) {
        for (const fraction of [0, 0.25, 0.99]) {
            state.pos = (system + fraction) * 3 * state.M;
            for (const requested of [0, system * row, (system + 2) * row]) {
                const top = state.playbackScrollTop(requested, row);
                assert.ok(top >= 0 && top <= system * row);
                assert.ok(top + state.paper.clientHeight >= (system + 2) * row);
            }
        }
    }
}
// Repeat back to a system outside the rendered window.
state.pos = 0;
state.paper.scrollTop = 4000;
state.keepPlaybackVisible();
assert.equal(state.first, 0);
assert.equal(state.top, 0);

// Cached audio must not start the clock in the frame that positions the score.
const test = require('node:test');
test('paint the current note before scheduling the count-in', async () => {
    const frames = [],
        order = [];
    const click = app.indexOf("$('start').addEventListener('click', async");
    const handler = app.slice(click, app.indexOf('async function hear(', click));
    let startPlayback;
    const context = {
        $: () => ({
            addEventListener: (_, fn) => {
                startPlayback = fn;
            },
        }),
        verticalShufflePreviewOrigin: null,
        verticalResumeBar: null,
        verticalMode: () => true,
        running: false,
        starting: false,
        started: false,
        version: 1,
        countIn: null,
        enableAudio: async () => true,
        stopSounds: noop,
        guide: {},
        document: {},
        updateActive: () => order.push('highlight'),
        positionScore: () => order.push('position'),
        requestAnimationFrame: (fn) => frames.push(fn),
        v: () => 'both',
        M: 4,
        clock: () => {
            order.push('clock');
            return 0;
        },
        status: noop,
        updatePlaybackCue: noop,
        schedule: () => order.push('schedule'),
        setInterval: noop,
        tick: noop,
    };
    vm.runInNewContext(handler, context);
    const pending = startPlayback();
    frames.shift()();
    await Promise.resolve();
    assert.deepEqual(order, ['highlight', 'position']);
    assert.equal(context.countIn, null);
    frames.shift()();
    await pending;
    assert.deepEqual(order, ['highlight', 'position', 'clock', 'schedule']);
});
