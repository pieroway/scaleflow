'use strict';
const assert = require('node:assert/strict');
const { createPractice } = require('../app/music/practice.mjs');

let key = 'G',
    checked = true;
const { ghostKeyEnabled, writtenAccidental, showKeySignature } = createPractice({
    c: () => checked,
    v: () => key,
});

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
