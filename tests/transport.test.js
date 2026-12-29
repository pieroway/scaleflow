'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createScheduler } = require('../app/playback/scheduler.mjs');
const { createPlayhead, createTransport } = require('../app/playback/transport.mjs');
const { createTimeline } = require('../app/playback/actions.mjs');

test('the timeline follows live loop and meter changes and converts sync milliseconds to seconds', () => {
    const session = { M: 4, pos: 9, loop: null, ac: true, ctx: { currentTime: 1.25 } };
    const timeline = createTimeline({ session, n: () => -150 });
    assert.equal(timeline.measure(), 2);
    assert.equal(timeline.clock(), 1.25);
    assert.equal(timeline.offset(), -0.15);

    session.M = 3;
    session.loop = { first: 4, end: 6 };
    assert.equal(timeline.loopStart(), 12);
    assert.equal(timeline.loopLength(), 6);
    assert.equal(timeline.measure(), 4);
    session.pos = 15.25;
    assert.equal(timeline.measure(), 5);
});

test('non-repeating passages end on the same metronome beat at every tempo', () => {
    for (const bpm of [40, 60, 120, 180, 300]) {
        const state = {
            M: 3,
            beat: 60 / bpm,
            anchor: 0,
            nextBeat: 0,
            running: true,
            loadedSection: { bars: [{}, {}] },
        };
        const clicks = [];
        let now = 0;
        const { schedule } = createScheduler(state, {
            clock: () => now,
            offset: () => 0,
            v: () => 'silent',
            c: () => true,
            sound: (_note, _click, delay, accent) => clicks.push([state.nextBeat, accent]),
        });
        for (let i = 0; i <= 6; i++) {
            now = i * state.beat;
            schedule();
        }
        assert.deepEqual(
            clicks,
            [
                [0, true],
                [1, false],
                [2, false],
                [3, true],
                [4, false],
                [5, false],
            ],
            bpm + ' BPM'
        );
    }
});

test('wrapping a loop preserves fractional beats and the queued audio time', () => {
    const state = {
        loop: { first: 1, end: 2, firstNote: 4 },
        M: 4,
        beat: 0.5,
        pos: 12.25,
        anchor: 10,
        active: 7,
        nextBeat: 13,
        audioShift: 8,
    };
    let wraps = 0;
    const { updateActive } = createPlayhead(state, {
        loopStart: () => 4,
        loopLength: () => 4,
        eventAt: (i) => ({ i, b: i }),
        onLoopWrap: () => wraps++,
    });
    updateActive();
    assert.equal(wraps, 1);
    assert.equal(state.pos, 4.25);
    assert.equal(state.active, 4);
    assert.equal(state.anchor + state.nextBeat * state.beat, 16.5);
    assert.equal(state.audioShift, 0);
});

test('a tempo change and a seek keep one scheduler and one frame loop', () => {
    let now = 10;
    const frames = new Set(),
        timers = new Set(),
        noop = () => {};
    const state = { beat: 0.5, pos: 0, M: 4, countIn: { start: 10, remaining: 4 }, lastFrame: 0 };
    const transport = createTransport(state, {
        clock: () => now,
        stopSounds: noop,
        schedule: noop,
        requeue: noop,
        updateActive: noop,
        onFrame: noop,
        onPositionChange: noop,
        onPlaying: noop,
        updateStatus: noop,
        updatePlaybackCue: noop,
        hideCountIn: noop,
        setInterval: (fn) => {
            const timer = { fn };
            timers.add(timer);
            return timer;
        },
        clearInterval: (timer) => timers.delete(timer),
        requestAnimationFrame: (fn) => {
            const frame = { fn };
            frames.add(frame);
            return frame;
        },
        cancelAnimationFrame: (frame) => frames.delete(frame),
    });
    function advance(seconds) {
        assert.equal(frames.size, 1);
        assert.equal(timers.size, 1);
        const [frame] = frames;
        frames.delete(frame);
        now += seconds;
        frame.fn(now * 1000);
    }
    transport.startTimers();
    advance(1);
    assert.equal(state.pos, 0);
    transport.setBeatDuration(1);
    advance(2.5);
    assert.equal(state.pos, 0.5);
    transport.setBeatDuration(0.5);
    advance(0.25);
    assert.equal(state.pos, 1);
    transport.pause();
    transport.seekToNote({ i: 12, b: 8 });
    transport.resumeFromPosition();
    advance(0.25);
    assert.equal(state.pos, 8.5);
    assert.equal(state.nextAudio, 12);
    transport.halt();
    assert.equal(frames.size, 0);
    assert.equal(timers.size, 0);
});
