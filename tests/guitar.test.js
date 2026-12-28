'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));
const settings = { inst: 'acoustic', pattern: 'up', chance: 100, fingering: 'full', guitarScale: 'normal' };
const state = {
    v: (id) => settings[id],
    n: (id) => Number(settings[id]),
    c: (id) => id === 'accidentals',
    $: () => ({}),
    M: 4,
    durs: [1],
    bars: new Map(),
    generated: 0,
    events: [],
    pool: [],
    idx: 0,
};
const { positionsFor, buildPool, makeBar, sigs, midi } = vm.runInNewContext(
    part('const letters =', 'const tr =') +
        part('const guitarNames =', 'const presets =') +
        part('const rand =', 'const grandStaff =') +
        part('function keyAcc(', 'function name(') +
        part('function buildPool()', 'function barAt(') +
        '({positionsFor, buildPool, makeBar, sigs, midi})',
    state
);
const open = [64, 59, 55, 50, 45, 40];
Object.assign(state, { active: 0, manual: new Map(), performance });
const { drawStaves, drawBar, layout, barline, validSavedSection } = vm.runInNewContext(
    part('const grandStaff =', 'let ctx =') +
        part('function name(', 'function rangeName(') +
        part('const glyph =', 'function metrics()') +
        part('function validSavedSection(', 'function refreshSavedSections(') +
        '({drawStaves, drawBar, layout, barline, validSavedSection})',
    Object.assign(state, { loop: null, presets: { acoustic: true } })
);
Object.assign(settings, { clef: 'treble', key: 'C', scoreLabels: 'none' });
const note = { i: 0, d: 1, local: 0, slurEnd: null, p: { d: 30, a: 0, m: 64, string: 6, fret: 12 } };
for (const notation of ['both', 'standard', 'tab']) {
    settings.notation = notation;
    const staff = drawStaves(500, 100, true, true, false);
    const bar = drawBar([{ e: note, x: 120 }], 100, 290);
    assert.equal(staff.includes('tabStaff'), notation !== 'standard');
    assert.equal(staff.startsWith('<g transform="translate(10 0)">'), notation !== 'standard');
    if (notation !== 'standard') assert.match(staff, /L490 /);
    if (notation === 'both') {
        assert.match(staff, /M2 52L2 247/);
        assert.match(staff, /M10 52L10 247/);
        assert.match(barline(250, 100), /M250 52L250 100.*M250 172L250 247/);
    }
    assert.equal(bar.includes('string 6, fret 12'), notation !== 'standard');
    assert.equal(bar.includes('<ellipse'), notation !== 'tab');
    assert.equal(bar.match(/data-note=/g).length, notation === 'both' ? 2 : 1);
    assert.equal(bar.match(/ red/g).length, notation === 'both' ? 2 : 1);
}
const section = {
    id: '1',
    name: 'Test',
    bars: [{ number: 0, notes: [note] }],
    settings: {
        ...settings,
        instrument: 'acoustic',
        minFret: 12,
        maxFret: 14,
        trans: -12,
        range: '30,43',
        meter: 4,
        tempo: 100,
        durations: [1],
    },
};
assert.ok(validSavedSection(section));
section.settings.minFret = 0;
assert.ok(validSavedSection(section)); // E3 can also be played on the fourth or fifth string.
note.p.string = 4;
assert.ok(!validSavedSection(section));
note.p.string = 6;
section.settings.minFret = 12;
section.settings.maxFret = 11;
assert.ok(!validSavedSection(section));
assert.equal(positionsFor(76, 0, 19)[0].string, 1);
assert.equal(positionsFor(76, 5, 19)[0].string, 2);
assert.equal(positionsFor(51, 0, 19).length, 0);
// Each pitch has at most six possible string positions.
const originalCheck = state.c;
state.c = () => false;
for (const [key, pitches, positions, maxFret] of [
    ['C', 21, 42, 10],
    ['Chromatic', 35, 66, 10],
    ['Chromatic', 44, 120, 19],
]) {
    Object.assign(settings, { key, minFret: 0, maxFret });
    Object.assign(state, { idx: 0, events: [] });
    buildPool();
    assert.equal(state.pool.length, pitches);
    while (state.events.length < pitches * 6) makeBar();
    const seen = new Set(state.events.map(({ p }) => p.string + ':' + p.fret));
    assert.equal(seen.size, positions);
    for (let string = 1; string <= 6; string++) assert.ok(seen.has(string + ':' + maxFret));
}
function exercise(options, count) {
    Object.assign(settings, options);
    Object.assign(state, { idx: 0, events: [] });
    buildPool();
    while (state.events.length < count) makeBar();
    return state.events.slice(0, count).map((e) => e.p);
}
const box = exercise({ key: 'C', guitarScale: 'minor', fingering: 'position', minFret: 5, maxFret: 8 }, 12);
assert.deepEqual(
    box.map((p) => p.string),
    [6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1]
);
assert.deepEqual(
    box.map((p) => p.fret),
    [5, 8, 5, 7, 5, 7, 5, 7, 5, 8, 5, 8]
);
settings.notation = 'both';
const centers = [];
for (let i = 0; i < 3; i++) {
    const items = layout({ number: i, notes: state.events.slice(i * 4, i * 4 + 4) }, 90 + i * 200, 200);
    const svg = drawBar(items, 100, 270);
    const heads = [...svg.matchAll(/<ellipse [^>]*cx='([\d.]+)'/g)].map((m) => Number(m[1]));
    const frets = [...svg.matchAll(/<text x='([\d.]+)' [^>]*font-size='18'/g)].map((m) => Number(m[1]));
    assert.deepEqual(heads, frets);
    centers.push(...heads);
}
assert.deepEqual(
    centers,
    Array.from({ length: 12 }, (_, i) => 115 + 50 * i)
);
const major = exercise({ key: 'G', guitarScale: 'major', maxFret: 19 }, 30);
assert.ok(major.every((p) => [7, 9, 11, 2, 4].includes(p.m % 12) && p.fret >= 5 && p.fret <= 9));
const low = exercise({ fingering: 'lowest', key: 'Chromatic', guitarScale: 'normal', minFret: 0 }, 44);
assert.ok(low.every((p) => p.fret === positionsFor(p.m, 0, 19)[0].fret));
// Three measures of fifth-position A minor pentatonic, then open Am.
Object.assign(state, { generated: 0, bars: new Map() });
const mixed = exercise(
    {
        guitarPractice: 'mixed',
        chordChoice: 'Am',
        key: 'C',
        guitarScale: 'minor',
        minFret: 5,
        maxFret: 8,
        fingering: 'position',
        mixPlacement: 'end',
        mixFrequency: '25',
        mixLength: 'bar',
        mixDiagrams: false,
    },
    13
);
assert.deepEqual(mixed.slice(0, 12), box);
const ending = state.events[12];
assert.equal(ending.chord, 'Am');
assert.equal(ending.b, 12);
assert.equal(ending.d, 4);
assert.deepEqual(
    Array.from(ending.pitches, (p) => p.fret),
    [0, 2, 2, 1, 0]
);
assert.deepEqual(
    Array.from(ending.pitches, (p) => midi(p.d) + p.a),
    [57, 64, 69, 72, 76]
);
const stack = drawBar(layout(state.bars.get(3), 0, 220), 160, 350);
assert.equal(stack.match(/<ellipse/g).length, 5);
assert.equal(stack.match(/font-size="16"|font-size='16'/g).length, 5);
assert.match(stack, />Am<\/text>/);
const mixedSection = {
    ...section,
    settings: { ...section.settings, ...settings },
    bars: [...state.bars.values()],
};
assert.ok(validSavedSection(mixedSection));
mixedSection.settings.chordChoice = 'D';
assert.ok(!validSavedSection(mixedSection));

// Check measure boundaries, chord-only progression order, and all notation views.
Object.assign(settings, {
    mixFrequency: '100',
    chordChoice: 'progression',
    progression: 'pop',
    spacing: 'proportional',
    scrollSpacing: 30,
});
state.c = (id) => ['ties', 'slurs', 'beams', 'mixDiagrams'].includes(id);
state.durs = [1, 0.5, 0.25];
for (const meter of [2, 3, 4])
    for (const placement of ['start', 'random', 'end']) {
        for (const duration of ['rhythm', '1', '2', 'bar']) {
            Object.assign(settings, { mixPlacement: placement, mixLength: duration });
            Object.assign(state, { M: meter, generated: 0, events: [], idx: 0 });
            buildPool();
            for (const expected of ['G', 'D', 'Em', 'C']) {
                makeBar();
                const bar = state.bars.get(state.generated - 1);
                assert.equal(
                    bar.notes.reduce((sum, e) => sum + e.d, 0),
                    meter
                );
                const chords = bar.notes.filter((e) => e.mixed);
                assert.equal(chords.length, 1);
                assert.equal(chords[0].chord, expected);
                if (placement === 'start') assert.equal(chords[0].local, 0);
                if (placement === 'end') assert.equal(chords[0].local + chords[0].d, meter);
                for (const notation of ['standard', 'both', 'tab']) {
                    settings.notation = notation;
                    const svg = drawBar(layout(bar, 0, 900), 220, 410);
                    assert.match(svg, /chordDiagram/);
                    assert.doesNotMatch(svg, /NaN|undefined/);
                    assert.doesNotMatch(svg, /patternStep/);
                    for (const style of ['whole', 'half', 'down', 'alternate', 'sixteenth']) {
                        settings.mixStrum = style;
                        const strokes = drawBar(layout(bar, 0, 900), 320, 510);
                        const slots = chords[0].d * (style === 'sixteenth' ? 4 : 2);
                        assert.equal(strokes.match(/class="patternStep"/g).length, slots);
                        assert.match(strokes, /scale\(1 1\)/);
                        const up = strokes.match(/scale\(1 -1\)/g) || [];
                        assert.equal(up.length, ['alternate', 'sixteenth'].includes(style) ? slots / 2 : 0);
                    }
                    settings.mixStrum = 'together';
                    const width = state.scrollWidth(bar);
                    const scrolling = layout(bar, 0, width, true);
                    const rendered = drawBar(scrolling, 220, 410);
                    for (const { e, x, diagramX } of scrolling) {
                        assert.ok(Math.abs(x - scrolling[0].x - (width * e.local) / meter) < 1e-6);
                        if (e.mixed) {
                            assert.ok(x >= 14 && x <= width - 14);
                            assert.ok(diagramX >= 34 && diagramX <= width - 34);
                            assert.ok(rendered.includes('translate(' + diagramX + ' '));
                            assert.ok(rendered.includes('scale(0.8)'));
                            const symbol = rendered.match(/class="note chordSymbol[^"]*"[^>]*>(.*?)<\/g>/)[1];
                            assert.match(symbol, new RegExp(`<text x=['"]${x}['"][^>]*>${e.chord}</text>`));
                            assert.equal(rendered.split('>' + e.chord + '</text>').length, 2);
                        }
                        if (notation !== 'standard') {
                            for (const p of e.pitches || [e.p]) {
                                assert.match(rendered, new RegExp(`<text x=['"]${x}['"][^>]*>${p.fret}</text>`));
                            }
                        }
                    }
                }
            }
        }
    }
for (const meter of [2, 3, 4])
    for (let count = 2; count <= meter; count++) {
        for (const placement of ['start', 'random', 'end'])
            for (const length of ['1', '2', 'rhythm']) {
                if (Number(length) * count > meter) continue;
                Object.assign(settings, {
                    mixPlacement: placement,
                    mixLength: length,
                    mixCount: String(count),
                    notation: 'both',
                });
                Object.assign(state, { M: meter, generated: 0, events: [], idx: 0, durs: [2, 1, 0.5, 0.25] });
                buildPool();
                let index = 0;
                for (let i = 0; i < 4; i++) {
                    makeBar();
                    const bar = state.bars.get(i);
                    const chords = bar.notes.filter((e) => e.mixed);
                    assert.equal(chords.length, count);
                    let beat = 0;
                    for (const e of bar.notes) {
                        assert.equal(e.local, beat);
                        beat += e.d;
                        if (e.mixed) {
                            assert.ok(e.d >= 1 && Number.isInteger(e.local));
                            assert.equal(e.chord, ['G', 'D', 'Em', 'C'][index++ % 4]);
                            if (length !== 'rhythm') assert.equal(e.d, Number(length));
                        }
                    }
                    assert.equal(beat, meter);
                    if (placement === 'start') assert.ok(bar.notes.slice(0, count).every((e) => e.mixed));
                    if (placement === 'end') assert.ok(bar.notes.slice(-count).every((e) => e.mixed));
                    const items = layout(bar, 0, state.scrollWidth(bar), true);
                    const diagrams = items.filter((item) => item.e.mixed);
                    assert.ok(
                        diagrams.every((item, j) =>
                            diagrams
                                .slice(0, j)
                                .every((prev) => item.upper !== prev.upper || item.diagramX - prev.diagramX >= 96)
                        )
                    );
                    assert.equal(drawBar(items, 220, 410).match(/chordDiagram/g).length, count);
                    assert.equal(drawBar(items, 220, 410).match(/chordSymbol/g).length, count);
                }
            }
    }
Object.assign(settings, { mixLength: 'rhythm', mixCount: '2', mixPlacement: 'end' });
Object.assign(state, { M: 4, generated: 0, events: [], idx: 0, durs: [0.25] });
buildPool();
makeBar();
assert.deepEqual(
    Array.from(state.events, (e) => e.d),
    [...Array(8).fill(0.25), 1, 1]
);
assert.deepEqual(
    Array.from(state.events.slice(-2), (e) => e.chord),
    ['G', 'D']
);
Object.assign(settings, { guitarPractice: 'notes', guitarScale: 'normal' });
Object.assign(state, { M: 4, durs: [1] });
settings.fingering = 'full';
state.c = originalCheck;
for (const key of Object.keys(sigs)) {
    for (let minFret = 0; minFret <= 19; minFret++) {
        for (const maxFret of [minFret, Math.min(19, minFret + 4), 19]) {
            Object.assign(settings, { key, minFret, maxFret });
            buildPool();
            assert.ok(state.pool.length);
            for (const p of state.pool) assert.ok(positionsFor(midi(p.d) + p.a, minFret, maxFret).length);
            state.events = [];
            state.idx = 0;
            makeBar();
            for (const { p } of state.events) {
                assert.ok(p.fret >= minFret && p.fret <= maxFret);
                assert.equal(open[p.string - 1] + p.fret, p.m - 12);
            }
        }
    }
}
