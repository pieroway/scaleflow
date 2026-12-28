'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const section = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));
const settings = { clef: 'grand', key: 'G', range: '21,35', scoreLabels: 'names' };
const { drawStaves, pitchY, metrics, drawBar, prefixWidth } = vm.runInNewContext(
    section('const grandStaff =', 'let ctx =') +
        section('const glyph =', 'const enlargement =') +
        '({ drawStaves, pitchY, metrics, drawBar, prefixWidth })',
    { guitar: () => false, v: (id) => settings[id], sigs: { G: 1, D: 2 }, M: 4, active: 0 }
);
const y = (d) => pitchY({ p: { d } }, 100);
const staff = () => drawStaves(500, 100, true, true, false);
assert.match(staff(), /\uE050/);
assert.match(staff(), /\uE062/);
assert.equal(staff().split("font-size='60'").length - 1, 2);
assert.equal(staff().split('\uE262').length - 1, 2);
assert.equal(y(30), 100); // E4 on the bottom treble line
assert.equal(y(28), 112); // C4 on the ledger line below treble
assert.equal(y(27), 154); // B3 just above bass
assert.equal(y(18), 208); // G2 on the bottom bass line
assert.ok(metrics().H > y(18));
settings.key = 'D';
assert.match(staff(), /M16 52L16 208/);
assert.equal(staff().split('translate(6 ').length - 1, 2);
assert.match(staff(), /^<g transform="translate\(10 0\)">/);
assert.equal(prefixWidth(false), 129);
assert.equal(prefixWidth(), 147);
for (const x of [76, 85, 108]) {
    assert.equal(staff().split(`<text x='${x}'`).length - 1, x === 108 ? 4 : 2);
}
settings.key = 'G';
const rest = drawBar([{ e: { rest: true, i: 0 }, x: 160 }], 100, 240);
assert.equal(rest.match(/<rect/g).length, 2);
settings.clef = 'bass';
assert.match(staff(), /font-size='72'/);
assert.equal(prefixWidth(), 96);
assert.equal(y(18), 100);
assert.doesNotMatch(staff(), /\uE050/);
settings.clef = 'treble';
assert.match(staff(), /font-size='72'/);
assert.equal(y(28), 112);
assert.doesNotMatch(staff(), /\uE062/);
