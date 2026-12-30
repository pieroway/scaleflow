'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDisplay } = require('../app/display/scroll.mjs');
const { createPages } = require('../app/display/pages.mjs');

test('a repeat can occupy the last visible system without forcing lookahead', () => {
    const session = {
        repeatEnabled: true,
        loop: { first: 23, end: 26 },
        verticalStartSystem: 10,
        verticalRenderedRows: 6,
    };
    let offset = -100;
    const display = createDisplay(session, {
        paper: { clientHeight: 200, clientTop: 1, getBoundingClientRect: () => ({ top: 20 }) },
        svg: { getBoundingClientRect: () => ({ top: 21 + offset }) },
        measuresPerSystem: () => 2,
        verticalRowHeight: () => 100,
    });
    assert.equal(display.repeatVisible(), true);
    display.keepPlaybackVisible();
    for (offset of [-101, -99]) assert.equal(display.repeatVisible(), false);
    offset = -100;
    session.loop.end++;
    assert.equal(display.repeatVisible(), false);
});

test('horizontal repeat holds both bars through a wrap and releases them when repeat ends', () => {
    const session = { M: 4, pos: 0, repeatEnabled: true, loop: { first: 0, end: 2 } };
    const empty = () => '';
    const { renderScroll } = createPages(session, {
        prefixWidth: () => 50,
        metrics: () => ({ H: 100, B: 60 }),
        measure: () => Math.floor(session.pos / 4),
        barAt: (number) => ({ number }),
        scrollWidth: () => 100,
        layout: (bar, x) => [{ x: x + 10, e: { local: 0, d: 4 } }],
        repeatMark: (bar, x) => `bar${bar.number}=${x};`,
        c: empty,
        reduced: empty,
        ghostKeyEnabled: empty,
        showKeySignature: empty,
        drawStaves: empty,
        drawBar: empty,
        text: empty,
        line: empty,
    });
    const bars = () => renderScroll(550, 200).s.match(/bar[01]=[^;]+;/g);
    const initial = bars();
    assert.equal(initial.length, 2);
    for (session.pos of [2, 4, 7.5, 0]) assert.deepEqual(bars(), initial);
    session.repeatEnabled = false;
    session.pos = 2;
    assert.notDeepEqual(bars(), initial);
});
