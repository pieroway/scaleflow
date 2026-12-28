'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('    function ghostKeyEnabled(');
const end = app.indexOf('    function name(', start);
assert(start >= 0 && end > start);

let key = 'G',
    checked = true;
const { ghostKeyEnabled, writtenAccidental, showKeySignature } = vm.runInNewContext(
    `${app.slice(start, end)}; ({ ghostKeyEnabled, writtenAccidental, showKeySignature })`,
    {
        c: () => checked,
        v: () => key,
        keyAcc: (d) => (key === 'G' && d === 3 ? 1 : 0),
        sym: (accidental) => (accidental === 1 ? '♯' : accidental === -1 ? '♭' : '♮'),
    }
);

assert.equal(ghostKeyEnabled(), true);
assert.equal(showKeySignature(0, 0), true);
assert.equal(showKeySignature(0, 1), true);
assert.equal(showKeySignature(1, 0), true);

const firstMeasure = new Map();
assert.equal(writtenAccidental(3, 1, firstMeasure), '♯');
assert.equal(writtenAccidental(3, 1, firstMeasure), '');
assert.equal(writtenAccidental(3, 1, new Map()), '♯');

checked = false;
assert.equal(writtenAccidental(3, 1, new Map()), '');

checked = true;
key = 'C';
assert.equal(ghostKeyEnabled(), false);
assert.equal(showKeySignature(1, 0), true);
key = 'Chromatic';
assert.equal(ghostKeyEnabled(), false);

console.log('Ghost key accidental checks passed');
