'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createPages } = require('../app/display/pages.mjs');
const { createViewport } = require('../app/display/viewport.mjs');

test('a dense incoming guitar bar cannot change the scale of an existing system', () => {
    const api = {
        v: (id) => ({ mode: 'vertical', spacing: 'proportional' })[id],
        c: (id) => id === 'largeHighlight',
        paper: { clientWidth: 940 },
        targetWidth: () => 940,
        metrics: () => ({ H: 300, B: 130 }),
        needed: (bar) => bar.width,
        prefixWidth: () => 90,
        showKeySignature: () => true,
        ghostKeyEnabled: () => false,
        drawStaves: () => '',
        repeatMark: () => '',
        layout: (bar, x, w) => ({ number: bar.number, w }),
        drawBar: ({ number, w }) => number + ':' + w,
    };
    const { renderPage } = createPages({}, api);
    const system = [
        { number: 2, width: 350 },
        { number: 3, width: 350 },
    ];
    const render = (width) =>
        renderPage(0, [system, [{ number: 4, width: 300 }], [{ number: 5, width }]], true, {
            width: 900,
            height: 600,
        });
    const sparse = render(200);
    const dense = render(2400);
    assert.equal(dense.W, sparse.W);
    assert.equal(dense.redrawBars.get(2)(), sparse.redrawBars.get(2)());
    assert.ok((dense.H * 900) / dense.W <= 600);
});

test('continuous playback advances its window in batches without reversing the scroll', () => {
    const session = {
        M: 4,
        running: true,
        verticalRenderedRows: 24,
        verticalStartSystem: 0,
        verticalFollowStart: null,
    };
    const paper = { scrollTop: 0, clientHeight: 600 };
    const starts = [];
    const viewport = createViewport(session, {
        paper,
        svg: { getBoundingClientRect: () => ({ height: 4800 }) },
        verticalWindowStep: 8,
        measuresPerSystem: () => 2,
        verticalMode: () => true,
        shuffleMode: () => false,
        scrollHoldsEnabled: () => true,
        draw: () => starts.push(session.verticalStartSystem),
        requestAnimationFrame: (callback) => callback(),
    });
    for (session.pos = 0; session.pos < 400; session.pos += 0.5) {
        const previous = paper.scrollTop;
        viewport.followVerticalPlayback();
        assert.ok(paper.scrollTop >= previous && paper.scrollTop - previous <= 12.5);
    }
    assert.deepEqual(starts, [8, 16, 24, 32]);
});
