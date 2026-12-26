'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const drawn = [];
const paper = { clientWidth: 1800, clientHeight: 180 };
const state = {
    paper, M: 4, pos: 160, enlargement: 1.2,
    prefixWidth: () => 90, measure: () => 40, barAt: number => ({ number }),
    scrollWidth: () => 100, layout: (_, x) => [{ x, e: { local: 0, d: 4 } }],
    reduced: () => false, ghostKeyEnabled: () => false, showKeySignature: () => true,
    drawStaves: () => '', line: () => '', text: () => '', drawBar: () => '',
    repeatMark: bar => { drawn.push(bar.number); return ''; }
};
const render = vm.runInNewContext(
    app.slice(app.indexOf('function renderScroll()'), app.indexOf('function verticalRowHeight()')) +
    '; renderScroll', state);
for (const H of [140, 300]) {
    for (const zoom of [false, true]) {
        state.metrics = () => ({ B: 100, H });
        state.c = id => id === 'zoom' && zoom;
        drawn.length = 0;
        const data = render();
        assert.ok(data.H * paper.clientWidth / data.W <= paper.clientHeight + 0.001);
        const marker = 90 + (data.W - 90) * .35;
        assert.ok(marker + (drawn[0] - 40) * 100 <= 90);
        assert.ok(marker + (drawn.at(-1) - 39) * 100 >= data.W);
    }
}
