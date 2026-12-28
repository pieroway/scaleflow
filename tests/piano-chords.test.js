'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const settings = {
    inst: 'piano',
    pianoPractice: 'chords',
    pianoChoice: 'all',
    pianoOrder: 'cycle',
    pianoDuration: 'beat',
    scoreLabels: 'names',
    key: 'C',
    clef: 'treble',
};
const state = {
    v: (id) => settings[id],
    n: (id) => Number(settings[id]),
    c: () => false,
    presets: { piano: true },
    active: 0,
    manual: new Map(),
    performance,
    M: 4,
    bars: new Map(),
    events: [],
    generated: 0,
};
const { makeBar, drawBar, layout, needed, midi, validSavedSection } = vm.runInNewContext(
    part('const letters =', 'const tr =') +
        part('const guitarNames =', 'const presets =') +
        part('const rand =', 'let ctx =') +
        part('function keyAcc(', 'function rangeName(') +
        part('function buildPool()', 'function barAt(') +
        part('const glyph =', 'const enlargement =') +
        part('function validSavedSection(', 'function refreshSavedSections(') +
        '({makeBar,drawBar,layout,needed,midi,validSavedSection})',
    state
);
for (const clef of ['treble', 'bass', 'grand']) {
    settings.clef = clef;
    Object.assign(state, { generated: 0, events: [] });
    for (let i = 0; i < 6; i++) {
        makeBar();
        const bar = state.bars.get(i);
        const svg = drawBar(layout(bar, 0, needed(bar)), 118, 245);
        assert.equal(svg.match(/<ellipse/g).length, 12);
        assert.doesNotMatch(svg, /NaN|undefined|chordDiagram/);
    }
    assert.equal(new Set(state.events.map((e) => e.chord)).size, 24);
    for (const [i, e] of state.events.entries()) {
        const [root, third, fifth] = e.pitches;
        assert.equal(root.m % 12, i % 12);
        assert.equal(third.m - root.m, i < 12 ? 4 : 3);
        assert.equal(fifth.m - root.m, 7);
        assert.equal(e.bass, clef === 'bass' || (clef === 'grand' && i % 12 >= 7));
        e.pitches.forEach((p, j) => {
            assert.equal(p.d, root.d + 2 * j);
            assert.equal(midi(p.d) + p.a, p.m);
            assert.ok(Math.abs(p.a) <= 1);
        });
    }
}
Object.assign(settings, { pianoChoice: 'minor', pianoOrder: 'random', pianoDuration: 'two' });
Object.assign(state, { generated: 0, events: [], M: 3 });
for (let i = 0; i < 12; i++) makeBar();
for (const start of [0, 12])
    assert.equal(new Set(state.events.slice(start, start + 12).map((e) => e.chord)).size, 12);
assert.notEqual(state.events[11].chord, state.events[12].chord);
const saved = {
    id: 'test',
    name: 'Piano',
    settings: { ...settings, instrument: 'piano', meter: 3, range: '21,35', trans: 0, tempo: 90, durations: [1] },
    bars: [state.bars.get(0)],
};
assert.ok(validSavedSection(saved));
// A two-beat chord on beat 3 of a 3/4 bar must stop at the barline.
const lastChord = saved.bars[0].notes[1];
assert.equal(lastChord.d, 1);
lastChord.d = 2;
assert.ok(!validSavedSection(saved));
lastChord.d = 1;
saved.bars[0].notes[1].chord = 'C7';
assert.ok(!validSavedSection(saved));

Object.assign(settings, {
    pianoPractice: 'mixed',
    pianoChoice: 'minor',
    pianoOrder: 'cycle',
    mixFrequency: '100',
    mixLength: '1',
    mixCount: '2',
    mixDiagrams: false,
    pattern: 'up',
    range: '28,35',
    clef: 'treble',
    spacing: 'proportional',
    scrollSpacing: 30,
});
for (const placement of ['start', 'end', 'random']) {
    settings.mixPlacement = placement;
    Object.assign(state, { M: 4, generated: 0, events: [], idx: 0, durs: [1], loop: null });
    state.buildPool();
    makeBar();
    makeBar();
    assert.deepEqual(
        state.events.filter((e) => e.chord).map((e) => e.chord),
        ['Cm', 'C♯m', 'Dm', 'E♭m']
    );
    assert.deepEqual(
        state.events.filter((e) => e.p).map((e) => e.p.m),
        [60, 62, 64, 65]
    );
    const bar = state.bars.get(0);
    if (placement === 'start') assert.equal(bar.notes[2].accidental, '♮');
    for (const scrolling of [false, true]) {
        const width = scrolling ? state.scrollWidth(bar) : needed(bar);
        const positions = layout(bar, 0, width, scrolling);
        const melody = layout({ notes: [0, 1, 2, 3].map((local) => ({ local, d: 1 })) }, 0, width, scrolling);
        assert.deepEqual(
            Array.from(positions, (item) => item.x),
            Array.from(melody, (item) => item.x)
        );
        const svg = drawBar(positions, 118, 166);
        assert.equal(svg.match(/chordStack/g).length, 2);
        assert.doesNotMatch(svg, /NaN|undefined|chordDiagram|tabNote/);
    }
    const section = { ...saved, settings: { ...saved.settings, ...settings, meter: 4 }, bars: [bar] };
    assert.ok(validSavedSection(section));
    section.settings.pianoChoice = 'major';
    assert.ok(!validSavedSection(section));
}
