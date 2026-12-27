'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const part = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const settings = { inst: 'acoustic', guitarPractice: 'chords', chordChoice: 'all', scoreLabels: 'names' };
const state = {
    v: id => settings[id], c: () => false, active: 0, manual: new Map(), performance,
    events: [], generated: 0, bars: new Map(), M: 4, sigs: { C: 0 }, presets: { acoustic: true }
};
const { chordLibrary, chordPitches, makeBar, layout, drawBar, validSavedSection } = vm.runInNewContext(
    part('const guitarNames =', 'const presets =') + part('function makeBar()', 'function barAt(') +
    part('const glyph =', 'const enlargement =') + part('function validSavedSection(', 'function refreshSavedSections(') +
    '({chordLibrary, chordPitches, makeBar, layout, drawBar, validSavedSection})', state);

const roots = { C: 0, D: 2, E: 4, G: 7, A: 9, B: 11 };
assert.equal(Object.keys(chordLibrary).length, 17);
for (const symbol of Object.keys(chordLibrary)) {
    const pitches = chordPitches(symbol);
    const intervals = [0, symbol.includes('m') ? 3 : 4];
    if (symbol !== 'C7') intervals.push(7); // The open x32310 shape omits G.
    if (symbol.endsWith('7')) intervals.push(10);
    assert.deepEqual(new Set(pitches.map(p => (p.m - roots[symbol[0]]) % 12)), new Set(intervals), symbol);
    for (const p of pitches) {
        assert.equal(p.m - 12, [0,64,59,55,50,45,40][p.string] + p.fret);
        assert.ok(p.fret ? p.finger >= 1 && p.finger <= 4 : p.finger === 0);
    }
    makeBar();
    const event = state.events.at(-1);
    assert.equal(event.chord, symbol);
    assert.equal(event.b, event.i * state.M);
    const diagram = drawBar(layout(state.bars.get(event.i), 10, 180), 90, 192);
    assert.ok(diagram.includes('data-note="' + event.i + '"'));
    assert.ok(diagram.includes('>' + symbol + '</text>'));
    assert.equal(diagram.includes(' red'), event.i === 0);
}
makeBar();
assert.equal(state.events.at(-1).chord, 'C');
settings.chordChoice = 'Am';
state.M = 3;
makeBar();
const am = state.events.at(-1);
assert.equal(am.d, 3);
assert.deepEqual(Array.from(am.pitches, p => p.m - 12), [45,52,57,60,64]);
const saved = { id: '1', name: 'Drill', settings: {
    ...settings, instrument: settings.inst, clef: 'treble', meter: 3, tempo: 90, trans: -12,
    key: 'C', range: '23,39', minFret: 0, maxFret: 4, durations: [1], notation: 'both'
}, bars: [{ number: 0, notes: [{ i: 0, local: 0, chord: 'Am', d: 3 }] }] };
assert.ok(validSavedSection(saved));
saved.bars[0].notes[0].chord = 'unknown';
assert.ok(!validSavedSection(saved));
