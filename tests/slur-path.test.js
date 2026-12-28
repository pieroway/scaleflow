'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('    function slurPath(');
const end = app.indexOf('    function drawBar(', start);
assert(start >= 0 && end > start);
const slurPath = vm.runInNewContext(`${app.slice(start, end)}; slurPath`, {
    pitchY: (e) => e.y,
    bottom: () => 30,
});

function check(points, down, tenuto = false) {
    const group = points.map(([x, y], i) => ({
        x,
        e: { i, y, p: { d: down ? 35 : 30 }, tenuto: tenuto && i === 1 },
    }));
    const path = slurPath(group, 0, new Map());
    const numbers = [...path.match(/d='([^']+)'/)[1].matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    const [x0, y0, , cy, , , x1, y1] = numbers;
    assert(path.startsWith('<path d=') && numbers.length === 8);
    const side = down ? -1 : 1;
    for (let i = 1; i < group.length - 1; i++) {
        for (const edge of [-8, 0, 8]) {
            const t = (group[i].x + edge - x0) / (x1 - x0);
            const y = (1 - t) ** 3 * y0 + 3 * t * (1 - t) * cy + t ** 3 * y1;
            assert(side * (y - group[i].e.y) >= (tenuto ? 20 : 14) - 0.001, `${path} at ${i}, ${edge}`);
        }
    }
}

check(
    [
        [20, 70],
        [60, 40],
        [100, 65],
    ],
    true
);
check(
    [
        [20, 40],
        [60, 75],
        [100, 45],
    ],
    false
);
check(
    [
        [20, 70],
        [45, 45],
        [100, 60],
    ],
    true,
    true
);
check(
    [
        [20, 60],
        [100, 50],
    ],
    true
);
console.log('Slur clearance checks passed');
