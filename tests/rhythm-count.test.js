'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('    function rhythmCount(');
const end = app.indexOf('    function head(', start);
assert(start >= 0 && end > start);
const count = vm.runInNewContext(app.slice(start, end) + '; rhythmCount');

assert.deepEqual(
    [0, 0.25, 0.5, 0.75, 1].map((local) => count({ local, d: 0.25 })),
    ['1', 'e', '&amp;', 'a', '2']
);
assert.equal(count({ local: 2.5, d: 0.5 }), '&amp;');
assert.equal(count({ local: 1, d: 2 }), '2\u20133');
assert.equal(count({ local: 0, d: 4 }), '1\u20132\u20133\u20134');
for (const d of [2, 3, 4]) {
    assert.equal(count({ local: 0, d, rest: true }), '1 2 3 4'.slice(0, 2 * d - 1));
}
