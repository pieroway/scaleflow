'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const drawn = [];
const paper = { clientWidth: 1800, clientHeight: 180 };
const state = {
    paper,
    M: 4,
    pos: 160,
    enlargement: 1.2,
    prefixWidth: () => 90,
    measure: () => 40,
    barAt: (number) => ({ number }),
    scrollWidth: () => 100,
    layout: (_, x) => [{ x, e: { local: 0, d: 4 } }],
    reduced: () => false,
    ghostKeyEnabled: () => false,
    showKeySignature: () => true,
    drawStaves: () => '',
    line: () => '',
    text: () => '',
    drawBar: () => '',
    repeatMark: (bar) => {
        drawn.push(bar.number);
        return '';
    },
};
const render = vm.runInNewContext(
    app.slice(app.indexOf('function renderScroll()'), app.indexOf('function verticalRowHeight()')) +
        '; renderScroll',
    state
);
for (const H of [140, 300]) {
    for (const zoom of [false, true]) {
        state.metrics = () => ({ B: 100, H });
        state.c = (id) => id === 'zoom' && zoom;
        drawn.length = 0;
        const data = render();
        assert.ok((data.H * paper.clientWidth) / data.W <= paper.clientHeight + 0.001);
        const marker = 90 + (data.W - 90) * 0.35;
        assert.ok(marker + (drawn[0] - 40) * 100 <= 90);
        assert.ok(marker + (drawn.at(-1) - 39) * 100 >= data.W);
    }
}

// Exercise the actual scroll renderer, including interpolation over the last beat.
vm.runInNewContext(app.slice(app.indexOf('function staggerDiagrams('), app.indexOf('function slurPath(')), state);
const measures = [
    [{ local: 0, d: 4, accidental: true }],
    [
        { local: 0, d: 0.25 },
        { local: 0.25, d: 0.75 },
        { local: 1, d: 1 },
        { local: 2, d: 2 },
    ],
    [{ local: 0, d: 4, rest: true }],
    Array.from({ length: 4 }, (_, local) => ({ local, d: 1 })),
];
for (const mixed of [false, true]) {
    Object.assign(measures[1][3], { mixed, chord: mixed ? 'Am' : null });
    const starts = [],
        onsets = [];
    Object.assign(state, {
        pos: 3.5,
        measure: () => 0,
        mixedPractice: () => mixed,
        chordPractice: () => false,
        durs: [1, 0.5, 0.25],
        n: (id) => (id === 'mixCount' ? 1 : 100),
        v: (id) => (id === 'spacing' ? 'proportional' : 'rhythm'),
        barAt: (number) => ({ number, notes: measures[number % measures.length] }),
        repeatMark: (_, x) => {
            starts.push(x);
            return '';
        },
        drawBar: (items) => {
            onsets.push(items);
            return '';
        },
    });
    paper.clientWidth = 11000;
    const { W } = render();
    const marker = 90 + (W - 90) * 0.35;
    const beatWidth = (starts[1] - starts[0]) / 4;
    assert.ok(starts.length >= 4);
    onsets.forEach((items, bar) => {
        assert.ok(Math.abs(starts[bar] - starts[0] - bar * 4 * beatWidth) < 1e-6);
        for (const { x, e } of items) {
            assert.ok(Math.abs(x - marker - (bar * 4 + e.local - state.pos) * beatWidth) < 1e-6);
        }
    });
}

for (const mixed of [false, true]) {
    state.mixedPractice = () => mixed;
    state.c = (id) => id === 'mixDiagrams';
    let previous = 0;
    for (const shortest of [1, 0.5, 0.25]) {
        state.durs = [4, 2, shortest];
        state.n = (id) => (id === 'mixCount' ? 1 : 100);
        const width = state.scrollWidth(state.barAt(0));
        assert.ok(width > previous);
        if (shortest === 1) assert.ok(width <= 480);
        previous = width;
        state.n = (id) => (id === 'mixCount' ? 1 : 30);
        state.tabMode = () => 'tab';
        const compact = state.scrollWidth(state.barAt(0));
        assert.equal(compact, state.scrollWidth(state.barAt(1)));
        assert.equal(compact, (((((state.M * (mixed ? 64 : 32)) / shortest) * 2) / 3) * 2) / 3);
        const edge = { notes: [{ local: 0 }, { local: state.M - shortest }] };
        const [first, last] = state.layout(edge, 0, compact, true);
        const clearance = (first.tabSize * 1.35) / 2;
        assert.ok(first.x >= clearance && compact - last.x >= clearance);
        for (const percent of [80, 100, 160]) {
            state.n = (id) => (id === 'mixCount' ? 1 : percent);
            const adjusted = state.scrollWidth(state.barAt(1));
            assert.equal(adjusted, (width * percent) / 100);
            assert.ok((adjusted * shortest) / state.M >= (mixed ? 66 : 48));
            if (mixed) assert.ok(adjusted / state.M >= 96);
        }
    }
}
