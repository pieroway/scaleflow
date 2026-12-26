'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const state = {
    active: 0, manual: new Map(), performance, bottom: () => 30, lowerStaff: () => false,
    name: () => '', v: () => 'none', c: id => id === 'beams' || id === 'largeHighlight'
};
const drawBar = vm.runInNewContext(
    app.slice(app.indexOf('const glyph ='), app.indexOf('function metrics()')) + '; drawBar', state);

for (const down of [false, true]) {
    for (const d of [2, 1, .5, .25]) {
        const items = [40, 80].map((x, i) => ({
            x, e: { i, d, local: i * d, p: { d: down ? 36 : 32 }, slurEnd: null }
        }));
        for (const active of [0, 1]) {
            state.active = active;
            const svg = drawBar(items, 100, 140);
            const xs = items.map(({ x }, i) => x + (down ? -1 : 1) * (active === i ? 10.25 : 6));
            const stems = [...svg.matchAll(/M([\d.]+) [\d.]+L[\d.]+ [\d.]+' stroke='currentColor' stroke-width='1.6'/g)];
            assert.deepEqual(stems.map(m => Number(m[1])), xs);
            if (d < 1) {
                const beams = [...svg.matchAll(/M([\d.]+) [\d.]+L([\d.]+) [\d.]+' stroke='#20242a'/g)];
                assert.equal(beams.length, d === .25 ? 2 : 1);
                for (const beam of beams) assert.deepEqual(beam.slice(1).map(Number), xs);
            }
        }
    }
}
