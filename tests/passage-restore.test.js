'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const startup =
    part('function refreshSavedSections(', 'function writeSavedSections(') +
    part('function restore()', "$('reset').addEventListener") +
    part("ranges('28,35', true);", "$('tone').disabled");

function reload(selected, ids) {
    const noop = () => {};
    const fields = {
        savedSection: {
            tagName: 'SELECT',
            options: [],
            value: '',
            replaceChildren(option) {
                this.options = [option];
                this.value = '';
            },
            add(option) {
                this.options.push(option);
            },
        },
        musicSource: { querySelector: () => ({}) },
        loadSection: {},
        deleteSection: {},
        saveSection: {},
        mode: {},
        barsper: {},
        systems: {},
        syncSettings: {},
    };
    const passages = ids.map((id) => ({ id, name: id, bars: [{}] }));
    vm.runInNewContext(startup, {
        $: (id) => fields[id],
        Option: function (text, value) {
            this.value = value;
        },
        savedSectionsKey: 'passages',
        validSavedSection: () => true,
        savedSections: [],
        savedSectionsReady: true,
        loop: null,
        loadedSection: null,
        settingsLevels: [],
        sectionHeaders: [],
        hasOption: () => false,
        describe: noop,
        applyTheme: noop,
        refreshMusicPicker: noop,
        ranges: noop,
        setSettingsLevel: noop,
        updateSectionToggle: noop,
        localStorage: {
            getItem: (key) =>
                JSON.stringify(key === 'passages' ? passages : { values: { savedSection: selected } }),
        },
    });
    return [fields.savedSection.value, fields.loadSection.disabled, fields.deleteSection.disabled];
}

assert.deepEqual(reload('A', ['A', 'B']), ['A', false, false]);
assert.deepEqual(reload('deleted', ['B']), ['', true, true]);
assert.deepEqual(reload('A', []), ['', true, true]);

// Saving a subset renumbers notes. A slur ending outside that subset must be dropped.
const { remapSlurEndpoints } = vm.runInNewContext(
    part('function remapSlurEndpoints(', 'function captureSelectedSection(') + '({ remapSlurEndpoints })'
);
const notes = [{ slurEnd: 19 }, { slurEnd: null }, { slurEnd: 22 }];
remapSlurEndpoints(notes, new Map([[19, 1]]));
assert.deepEqual(notes, [{ slurEnd: 1 }, { slurEnd: null }, { slurEnd: null }]);
