'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));
const settings = { inst: 'acoustic', pattern: 'up', chance: 100 };
const state = {
    v: id => settings[id], n: id => Number(settings[id]), c: id => id === 'accidentals',
    $: () => ({}), M: 4, durs: [1], bars: new Map(), generated: 0, events: [], pool: [], idx: 0
};
const { positionFor, buildPool, makeBar, sigs, midi } = vm.runInNewContext(
    part('const letters =', 'const tr =') + part('const guitarNames =', 'const presets =') +
    part('const rand =', 'const grandStaff =') + part('function keyAcc(', 'function name(') +
    part('function buildPool()', 'function barAt(') +
    '({positionFor, buildPool, makeBar, sigs, midi})', state);
const open = [64, 59, 55, 50, 45, 40];
assert.equal(positionFor(76, 0, 19).string, 1);
assert.equal(positionFor(76, 5, 19).string, 2);
assert.equal(positionFor(51, 0, 19), null);
for (const key of Object.keys(sigs)) {
    for (let minFret = 0; minFret <= 19; minFret++) {
        for (const maxFret of [minFret, Math.min(19, minFret + 4), 19]) {
            Object.assign(settings, { key, minFret, maxFret });
            buildPool();
            assert.ok(state.pool.length);
            for (const p of state.pool) assert.ok(positionFor(midi(p.d) + p.a, minFret, maxFret));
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
