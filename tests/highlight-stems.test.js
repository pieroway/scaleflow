'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const state = {
    tabMode: () => 'standard',
    active: 0,
    manual: new Map(),
    performance,
    bottom: () => 30,
    lowerStaff: () => false,
    mobileSettings: () => false,
    name: () => '',
    v: () => 'none',
    c: (id) => id === 'beams' || id === 'largeHighlight',
};
const drawBar = vm.runInNewContext(
    app.slice(app.indexOf('const glyph ='), app.indexOf('function metrics()')) + '; drawBar',
    state
);

for (const down of [false, true]) {
    for (const [d, tied] of [
        [2, false],
        [1, false],
        [2, true],
        [1, true],
        [0.5, true],
        [0.5, false],
        [0.25, false],
    ]) {
        const items = [40, 80].map((x, i) => ({
            x,
            e: {
                i,
                d,
                tieTo: tied && !i,
                tieFrom: tied && !!i,
                local: i * d,
                p: { d: down ? 36 : 32 },
                slurEnd: null,
            },
        }));
        for (const active of [0, 1]) {
            state.active = active;
            const svg = drawBar(items, 100, 140);
            const xs = items.map(({ x }) => x + (down ? -6 : 6));
            const stems = [
                ...svg.matchAll(/M([\d.]+) [\d.]+L[\d.]+ [\d.]+' stroke='currentColor' stroke-width='(1[.]6|2)'/g),
            ];
            assert.deepEqual(
                stems.map((m) => Number(m[1])),
                xs
            );
            assert.equal(Number(stems[active][2]), 1.6);
            const heads = [...svg.matchAll(/<ellipse [^>]*cx='([\d.]+)'/g)];
            assert.ok(Math.abs(Number(heads[active][1]) + (down ? -8.54 : 8.54) - xs[active]) < 1e-6);
            assert.equal(Number(heads[1 - active][1]), items[1 - active].x);
            if (d < 1) {
                const beams = [...svg.matchAll(/M([\d.]+) [\d.]+L([\d.]+) [\d.]+' stroke='#20242a'/g)];
                assert.equal(beams.length, d === 0.25 ? 2 : 1);
                for (const beam of beams) assert.deepEqual(beam.slice(1).map(Number), xs);
            }
        }
    }
}

state.mobileSettings = () => true;
for (const down of [false, true]) {
    for (const d of [4, 2, 1, 0.5, 0.25]) {
        const item = { x: 40, e: { i: 0, d, local: 0, p: { d: down ? 36 : 32 }, slurEnd: null } };
        state.active = -1;
        const normal = drawBar([item], 100, 140);
        state.active = 0;
        const large = drawBar([item], 100, 140);
        assert.ok(large.includes(d === 4 ? "rx='10.625'" : "rx='8.75'"));
        assert.ok(large.includes("ry='5.875'"));
        if (d === 4) continue;
        const stem = (svg) => Number(svg.match(/<path d='M([\d.]+)/)[1]);
        const stemPath = (svg) => svg.match(/<path d='M[^>]+\/>/)[0];
        assert.equal(stemPath(large), stemPath(normal));
        const center = Number(large.match(/cx='([\d.]+)'/)[1]);
        assert.ok(Math.abs(Math.abs(center - stem(large)) - 8.54) < 1e-6);
    }
}
