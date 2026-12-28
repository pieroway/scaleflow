'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createRanges } = require('../app/settings/ranges.mjs');

test('written ranges retain separate limits for presets, custom instruments and grand staff', () => {
    const fields = { lowerRange: {}, upperRange: {}, range: {}, lowerRangeval: {}, upperRangeval: {} };
    const settings = { inst: 'custom', clef: 'treble' };
    const { updateRangeControls } = createRanges({
        $: (id) => fields[id],
        v: (id) => settings[id],
        guitar: () => false,
        grandStaff: () => settings.clef === 'grand',
    });
    function limits(preset) {
        updateRangeControls('0,99', preset);
        return fields.range.value;
    }
    assert.equal(limits(true), '26,49');
    assert.equal(limits(false), '21,49');
    settings.clef = 'bass';
    assert.equal(limits(true), '7,35');
    assert.equal(limits(false), '7,42');
    settings.clef = 'grand';
    assert.equal(limits(false), '5,56');
    settings.clef = 'treble';
    settings.inst = 'piano';
    assert.equal(limits(true), '5,56');
});
