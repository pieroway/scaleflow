'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const events = [60, 62, 64].map((m, i) => ({ i, b: i, d: 1, p: { m }, legato: i < 2 }));
const nodes = [];
function voice() {
    const node = {
        connect() {},
        frequency: {
            setValueAtTime(hz, time) {
                node.changes.push([hz, time]);
            },
        },
        changes: [],
        playbackRate: {},
        start(t, offset) {
            node.startAt = t;
            node.offset = offset;
        },
        stop(t) {
            node.stopAt = t;
        },
    };
    nodes.push(node);
    return node;
}
const ctx = {
    state: 'running',
    currentTime: 0,
    createOscillator: voice,
    createBufferSource: voice,
    createGain: () => ({
        connect() {},
        gain: {
            setValueAtTime() {},
            exponentialRampToValueAtTime() {},
            linearRampToValueAtTime() {},
        },
    }),
};
const settings = { tone: 'pure', source: 'synth', inst: 'flute' };
const state = {
    ctx,
    events,
    beat: 0.5,
    nextAudio: 0,
    loop: null,
    voices: new Set(),
    v: (key) => settings[key],
    n: (key) => (key === 'vol' ? 75 : 0),
    sampleBank: new Map([['flute', [{ midi: 60, buffer: { duration: 4 } }]]]),
};
const { playAlong, sound } = vm.runInNewContext(
    app.slice(app.indexOf('function chordSteps('), app.indexOf('const chordKeys =')) +
        app.slice(app.indexOf('function audioSlur('), app.indexOf('function schedule()')) +
        '; ({playAlong, sound})',
    state
);

playAlong(events[0], 0.1);
assert.equal(nodes.length, 1);
assert.deepEqual(
    nodes[0].changes.map((change) => change[1]),
    [0.6, 1.1]
);
assert.equal(state.nextAudio, 2);
assert.ok(nodes[0].stopAt > 1.5);

// On resume the scheduler already points at the next note.
state.nextAudio = 2;
playAlong(events[1], 0, 0.2);
assert.equal(nodes[1].changes.length, 1);
assert.ok(Math.abs(nodes[1].changes[0][1] - 0.204) < 1e-6);
assert.equal(state.nextAudio, 3);
sound(events[0], false, 0, false, 0.3);
assert.equal(nodes[2].changes.length, 0);

settings.source = 'sample';
state.nextAudio = 0;
playAlong(events[0], 0.1);
playAlong(events[1], 0.6);
assert.equal(nodes[3].offset, 0);
assert.ok(nodes[4].offset > 0);
assert.ok(nodes[3].stopAt > nodes[4].startAt + 0.04);
assert.equal(state.nextAudio, 0);

// Piano articulates each pitch even when the score has a phrase mark.
settings.inst = 'piano';
settings.pianoPedal = 'cutoff';
state.sampleBank.set('piano', state.sampleBank.get('flute'));
playAlong(events[0], 0.1);
playAlong(events[1], 0.6);
assert.equal(nodes[6].offset, 0);
assert.ok(nodes[5].stopAt < nodes[6].startAt);
settings.pianoPedal = 'sustain';
playAlong(events[0], 0.1);
assert.ok(nodes[7].stopAt > 3);
settings.source = 'synth';
for (const [inst, tone] of [
    ['flute', 'piano'],
    ['piano', 'pure'],
]) {
    Object.assign(settings, { inst, tone });
    playAlong(events[0], 0.1);
    assert.equal(nodes.at(-1).changes.length, 0);
    assert.equal(state.nextAudio, 0);
}

// All guitar voices pluck separately and transpose written E3 to sounding E2.
state.n = (id) => (id === 'trans' ? -12 : 75);
settings.source = 'sample';
const partialCounts = new Set();
for (const inst of ['acoustic', 'classical', 'electric']) {
    settings.inst = inst;
    const start = nodes.length;
    playAlong({ ...events[0], p: { m: 52, string: 6, fret: 0 } }, 0.1);
    assert.ok(Math.abs(nodes[start].frequency.value - 82.407) < 0.001);
    assert.equal(nodes[start].changes.length, 0);
    assert.equal(state.nextAudio, 0);
    partialCounts.add(nodes.length - start);
}
assert.equal(partialCounts.size, 3);

// Chord attacks share a single timestamp even if the audio clock advances.
settings.inst = 'acoustic';
let now = 1;
Object.defineProperty(ctx, 'currentTime', { get: () => (now += 0.001) });
const before = nodes.length;
playAlong({ i: 0, b: 0, d: 4, pitches: [57, 64, 69, 72, 76].map((m, i) => ({ m, string: 5 - i })) }, 0.1);
const chord = nodes.slice(before);
assert.equal(chord.length, 40);
assert.equal(new Set(chord.map((node) => node.startAt)).size, 1);
assert.deepEqual(
    chord.filter((_, i) => i % 8 === 0).map((o) => Math.round(o.frequency.value)),
    [110, 165, 220, 262, 330]
);

const am = { b: 0, local: 0, d: 4, pitches: [57, 64, 69, 72, 76].map((m, i) => ({ m, string: 5 - i })) };
function attacks(style, remaining = null) {
    settings.chordStyle = style;
    const start = nodes.length;
    playAlong(am, 0.1, remaining);
    return nodes.slice(start).filter((_, i) => i % 8 === 0);
}
const frequencies = (voices) => voices.map((o) => Math.round(o.frequency.value));
const alternating = attacks('alternate');
const fast = attacks('sixteenth');
assert.equal(fast.length, 80);
assert.ok(Math.abs(fast[5].startAt - fast[0].startAt - state.beat / 4) < 1e-6);
assert.equal(alternating.length, 40);
assert.deepEqual(frequencies(alternating.slice(0, 10)), [110, 165, 220, 262, 330, 330, 262, 220, 165, 110]);
assert.ok(alternating.every((node, i) => !i || node.startAt > alternating[i - 1].startAt));
assert.ok(Math.abs(alternating[5].startAt - alternating[0].startAt - 0.25) < 1e-6);
assert.equal(attacks('down').length, 20);
assert.equal(attacks('folk').length, 30);
assert.deepEqual(frequencies(attacks('rising')), [110, 165, 220, 262, 330, 110, 165, 220]);
assert.deepEqual(frequencies(attacks('falling')), [330, 262, 220, 165, 110, 330, 262, 220]);
assert.deepEqual(frequencies(attacks('bounce')), [110, 165, 220, 262, 330, 262, 220, 165]);
// Resume after two beats without replaying the first half.
assert.deepEqual(frequencies(attacks('bounce', am.d * state.beat * 0.92 - 1)), [330, 262, 220, 165]);

const banks = JSON.parse(fs.readFileSync('samples/manifest.json', 'utf8'));
// A piano triad ignores both guitar patterns and the single-note transposition.
Object.assign(settings, { inst: 'piano', chordStyle: 'sixteenth', mixStrum: 'sixteenth' });
state.sampleBank.set(
    'piano',
    banks.piano.map(({ midi }) => ({ midi, buffer: { duration: 3, midi } }))
);
const startTriad = nodes.length;
playAlong({ b: 0, local: 0, d: 2, piano: true, chord: 'C', pitches: [60, 64, 67].map((m) => ({ m })) }, 0.1);
const triadVoices = nodes.slice(startTriad);
assert.equal(new Set(triadVoices.map((node) => node.startAt)).size, 1);
assert.deepEqual(
    triadVoices.map((node) => Math.round(node.buffer.midi + 12 * Math.log2(node.playbackRate.value))),
    [60, 64, 67]
);
for (const inst of ['acoustic', 'classical', 'electric']) {
    settings.inst = inst;
    state.sampleBank.set(
        inst,
        banks[inst].map((entry) => {
            assert.ok(fs.statSync('samples/' + entry.file).size > 0);
            return { ...entry, buffer: { duration: 3, midi: entry.midi } };
        })
    );
    for (const midi of [40, 59, 83]) {
        playAlong({ ...events[0], p: { m: midi + 12, string: 1 } }, 0.1);
        const node = nodes.at(-1);
        assert.equal(node.buffer.midi + 12 * Math.log2(node.playbackRate.value), midi);
    }
    for (const [style, count] of [
        ['together', 5],
        ['alternate', 40],
        ['bounce', 8],
    ]) {
        const begin = nodes.length;
        settings.chordStyle = style;
        playAlong(am, 0.1);
        const played = nodes.slice(begin);
        assert.equal(played.length, count);
        assert.ok(played.every((n) => n.buffer && n.stopAt > n.startAt));
        assert.equal(new Set(played.map((n) => n.startAt)).size, style === 'together' ? 1 : count);
    }
    for (const [style, strokes] of Object.entries({ whole: 1, half: 2, down: 4, alternate: 8, sixteenth: 16 })) {
        settings.mixStrum = style;
        const beforeMixed = nodes.length;
        playAlong({ ...am, mixed: true, d: 4 }, 0.1);
        const strums = nodes.slice(beforeMixed);
        assert.equal(strums.length, 5 * strokes);
        for (let i = 1; i < strokes; i++) {
            assert.ok(Math.abs(strums[i * 5].startAt - strums[0].startAt - (i * 4 * state.beat) / strokes) < 1e-6);
        }
    }
}
