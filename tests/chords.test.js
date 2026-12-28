'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const part = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const settings = { inst: 'acoustic', guitarPractice: 'chords', chordChoice: 'all', scoreLabels: 'names' };
const state = {
    v: (id) => settings[id],
    c: () => false,
    active: 0,
    manual: new Map(),
    performance,
    events: [],
    generated: 0,
    bars: new Map(),
    M: 4,
    sigs: { C: 0 },
    presets: { acoustic: true },
};
const {
    chordLibrary,
    chordPitches,
    makeBar,
    layout,
    drawBar,
    validSavedSection,
    chordSet,
    chordQueue,
    progressions,
} = vm.runInNewContext(
    part('const guitarNames =', 'const presets =') +
        part('function makeBar()', 'function barAt(') +
        part('const glyph =', 'const enlargement =') +
        part('function validSavedSection(', 'function refreshSavedSections(') +
        '({chordLibrary, chordPitches, makeBar, layout, drawBar, validSavedSection, chordSet, chordQueue, progressions})',
    state
);

const roots = { C: 0, D: 2, E: 4, G: 7, A: 9, B: 11 };
assert.equal(Object.keys(chordLibrary).length, 17);
for (const symbol of Object.keys(chordLibrary)) {
    const pitches = chordPitches(symbol);
    const intervals = [0, symbol.includes('m') ? 3 : 4];
    if (symbol !== 'C7') intervals.push(7); // The open x32310 shape omits G.
    if (symbol.endsWith('7')) intervals.push(10);
    assert.deepEqual(new Set(pitches.map((p) => (p.m - roots[symbol[0]]) % 12)), new Set(intervals), symbol);
    for (const p of pitches) {
        assert.equal(p.m - 12, [0, 64, 59, 55, 50, 45, 40][p.string] + p.fret);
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
assert.deepEqual(
    Array.from(am.pitches, (p) => p.m - 12),
    [45, 52, 57, 60, 64]
);
const saved = {
    id: '1',
    name: 'Drill',
    settings: {
        ...settings,
        instrument: settings.inst,
        clef: 'treble',
        meter: 3,
        tempo: 90,
        trans: -12,
        key: 'C',
        range: '23,39',
        minFret: 0,
        maxFret: 4,
        durations: [1],
        notation: 'both',
    },
    bars: [{ number: 0, notes: [{ i: 0, local: 0, chord: 'Am', d: 3 }] }],
};
assert.ok(validSavedSection(saved));
const secondBar = { number: 1, notes: [{ i: 1, local: 0, chord: 'Am', d: 3 }] };
assert.ok(validSavedSection({ ...saved, bars: [...saved.bars, secondBar] }));
secondBar.notes[0].i = 0;
assert.ok(!validSavedSection({ ...saved, bars: [...saved.bars, secondBar] }));
saved.bars[0].notes[0].chord = 'unknown';
assert.ok(!validSavedSection(saved));

for (const [key, root] of Object.entries({ C: 0, G: 7, D: 2, Am: 0, Em: 7 })) {
    let previous = [];
    for (const level of [1, 2, 3]) {
        const set = chordSet('key', key, level);
        assert.ok(set.length > previous.length && previous.every((chord) => set.includes(chord)));
        if (level === 1) assert.equal(set.length, 3);
        for (const symbol of set)
            for (const pitch of chordPitches(symbol)) {
                assert.ok([0, 2, 4, 5, 7, 9, 11].includes((pitch.m - root) % 12), key + ' ' + symbol);
            }
        previous = set;
    }
}
function generate(options, meter, count) {
    Object.assign(settings, options);
    Object.assign(state, { M: meter, generated: 0, events: [], bars: new Map() });
    chordQueue.length = 0;
    for (let i = 0; i < count; i++) makeBar();
    return state.events;
}
for (const progression of Object.keys(progressions)) {
    const sequence = generate(
        { chordChoice: 'progression', progression, chordDuration: 'beat', chordOrder: 'random' },
        4,
        6
    );
    sequence.forEach((note, i) => {
        assert.equal(note.chord, progressions[progression][i % progressions[progression].length]);
        assert.equal(note.b, i);
    });
}
const customChords = ['G', 'C', 'D', 'Em'];
state.c = (id) => customChords.some((symbol) => id === 'useChord' + symbol);
state.rand = () => 0;
const shuffled = generate({ chordChoice: 'custom', chordDuration: 'two', chordOrder: 'random' }, 3, 12);
for (let i = 0; i < shuffled.length; i += 4) {
    assert.deepEqual(new Set(shuffled.slice(i, i + 4).map((e) => e.chord)), new Set(customChords));
}
shuffled.forEach((event, i) => {
    if (i) assert.notEqual(event.chord, shuffled[i - 1].chord);
    assert.equal(event.local, i % 2 ? 2 : 0);
    assert.equal(event.d, i % 2 ? 1 : 2);
});
const items = layout(state.bars.get(0), 0, 332);
assert.deepEqual(
    Array.from(items, (item) => item.x),
    [83, 249]
);
const scrollingWidth = state.scrollWidth(state.bars.get(0));
const diagrams = [0, 1].flatMap((i) =>
    Array.from(layout(state.bars.get(i), i * scrollingWidth, scrollingWidth, true), (item) => item.x)
);
assert.deepEqual(diagrams, [83, 415, 581, 913]);
assert.equal(drawBar(items, 90, 190).match(/chordDiagram/g).length, 2);
Object.assign(saved.settings, { chordChoice: 'custom', chordDuration: 'two', customChords });
saved.bars = [state.bars.get(0)];
assert.ok(validSavedSection(saved));
saved.bars[0].notes[1].local = 1;
assert.ok(!validSavedSection(saved));
saved.bars[0].notes[1].local = 2;
saved.settings.chordStyle = 'unknown';
assert.ok(!validSavedSection(saved));
saved.settings.chordStyle = 'alternate';
assert.ok(validSavedSection(saved));
settings.chordStyle = 'alternate';
assert.equal(drawBar(items, 90, 192).match(/class="patternStep"/g).length, 6);
const { chordSteps } = state;
for (const [style, actions] of Object.entries({
    whole: 'D-------',
    half: 'D---D---',
    down: 'D-D-D-D-',
    alternate: 'DUDUDUDU',
    sixteenth: 'DU'.repeat(8),
})) {
    const steps = chordSteps({ ...am, d: 4 }, style);
    assert.equal(steps.map((step) => step.action).join(''), actions);
    assert.ok(steps.every((step) => (step.pitches.length === 0) === (step.action === '-')));
}
assert.equal(
    chordSteps({ ...am, local: 1, d: 3 }, 'half')
        .map((step) => step.action)
        .join(''),
    'D---D-'
);
settings.chordStyle = 'sixteenth';
const fastPattern = drawBar(items, 90, 192);
assert.equal(fastPattern.match(/class="patternStep"/g).length, 12);
assert.match(fastPattern, />e<\/text>/);
assert.match(fastPattern, />a<\/text>/);
assert.equal(
    chordSteps({ ...am, d: 4 }, 'sixteenth')
        .map((step) => step.action)
        .join(''),
    'DU'.repeat(8)
);
assert.equal(
    chordSteps(am, 'folk')
        .map((step) => step.action)
        .join(''),
    'D-DU-U'
);
assert.equal(chordSteps({ ...am, local: 2, d: 1 }, 'folk')[0].action, 'D');
assert.equal(
    chordSteps(am, 'bounce')
        .map((step) => step.action)
        .join(''),
    '543212'
);
