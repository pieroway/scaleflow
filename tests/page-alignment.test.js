'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const settings = { systems: '2', spacing: 'equal' };
const widths = [170, 180, 380, 170, 170, 170];
const marks = [];
const state = {
    v: (id) => settings[id],
    c: (id) => id === 'zoom',
    systemsPerPage: () => 2,
    measuresPerSystem: () => 2,
    targetWidth: () => 700,
    prefixWidth: () => 84,
    showKeySignature: () => true,
    ghostKeyEnabled: () => false,
    barAt: (number) => ({ number }),
    needed: (bar) => widths[bar.number] || 170,
    loadedSection: null,
    paper: { clientWidth: 840, clientHeight: 900 },
    metrics: () => ({ B: 100, H: 180 }),
    drawStaves: () => '',
    layout: () => [],
    drawBar: () => '',
    repeatMark: (_, x, w) => {
        marks.push([x, w]);
        return '';
    },
};
const { packPage, renderPage } = vm.runInNewContext(
    part('function systemWidth(', 'function packedAt(') +
        part('function renderPage(', 'function renderVertical(') +
        '({packPage,renderPage})',
    state
);
for (const spacing of ['equal', 'proportional']) {
    settings.spacing = spacing;
    // The second system cannot fit two bars at the enlarged size.
    const page = packPage(0, 0);
    assert.deepEqual(
        Array.from(page.sets, (row) => row.length),
        [1, 1]
    );
    assert.equal(page.next, 2);
    assert.equal(packPage(page.next, 1).sets[0][0].number, 2);
    const later = packPage(3, 2);
    assert.deepEqual(
        Array.from(later.sets, (row) => row.length),
        [2, 2]
    );
    marks.length = 0;
    renderPage(2, later.sets);
    assert.deepEqual(marks.slice(0, 2), marks.slice(2));
    state.loadedSection = { bars: Array(6) };
    const last = packPage(3, 2);
    assert.equal(last.next, 6);
    marks.length = 0;
    renderPage(2, last.sets);
    assert.equal(marks.length, 3);
    assert.deepEqual(marks[0], marks[2]);
    state.loadedSection = null;
    settings.systems = 'fill';
    const fill = packPage(0, 0);
    assert.ok(fill.sets.every((row) => row.length === 1));
    settings.systems = '2';
}
settings.spacing = 'traditional';
widths[2] = 460;
assert.deepEqual(
    Array.from(packPage(0, 0).sets, (row) => row.length),
    [2, 1]
);
