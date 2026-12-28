'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (a,b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
function select(value, choices) {
    return {
        value,
        options: choices.map(value => ({value})),
        get selectedOptions() { return this.options.filter(o => o.value === this.value); }
    };
}
const fields = {
    mixCount: select('2', ['1','2','3','4']),
    mixLength: select('1', ['rhythm','1','2','bar']),
    mixFrequency: {value:'50'}, mixPlacement: {value:'end'}, mixAdjustment: {}
};
const state = {
    M:4, durs:[1], mixedPractice:() => true,
    $: id => fields[id], v: id => fields[id].value, n: id => Number(fields[id].value)
};
vm.runInNewContext(part('function mixedPreview()', 'function updateSettingsSummaries()') +
    part('function syncMixedOptions()', 'function reset()'), state);
assert.match(state.mixedPreview(), /every other measure.*beats 3 and 4/);
fields.mixPlacement.value = 'start';
assert.match(state.mixedPreview(), /beats 1 and 2/);
fields.mixPlacement.value = 'random';
assert.match(state.mixedPreview(), /random positions/);
fields.mixLength.value = 'rhythm';
assert.match(state.mixedPreview(), /following the selected rhythm/);
fields.mixLength.value = '2';
state.M = 3;
state.syncMixedOptions();
assert.equal(fields.mixLength.value, '1');
assert.match(fields.mixAdjustment.textContent, /one beat/);
fields.mixCount.value = '4';
state.syncMixedOptions();
assert.equal(fields.mixCount.value, '3');
assert.match(fields.mixAdjustment.textContent, /3 chords/);
state.syncMixedOptions();
assert.equal(fields.mixAdjustment.textContent, '');
