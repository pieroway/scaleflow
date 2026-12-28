'use strict';
const assert = require('node:assert/strict');
const { createStorage } = require('../app/settings/storage.mjs');
const { remapSlurEndpoints } = require('../app/library/passages.mjs');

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
    const state = {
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
        refreshControls: noop,
        applyTheme: noop,
        refreshMusicPicker: noop,
        updateRangeControls: noop,
        setSettingsLevel: noop,
        updateSectionToggle: noop,
        readStorage: (key) =>
            JSON.stringify(key === 'passages' ? passages : { values: { savedSection: selected } }),
    };
    createStorage(state, state).restoreSession();
    return [fields.savedSection.value, fields.loadSection.disabled, fields.deleteSection.disabled];
}

assert.deepEqual(reload('A', ['A', 'B']), ['A', false, false]);
assert.deepEqual(reload('deleted', ['B']), ['', true, true]);
assert.deepEqual(reload('A', []), ['', true, true]);

// Saving a subset renumbers notes. A slur ending outside that subset must be dropped.

const notes = [{ slurEnd: 19 }, { slurEnd: null }, { slurEnd: 22 }];
remapSlurEndpoints(notes, new Map([[19, 1]]));
assert.deepEqual(notes, [{ slurEnd: 1 }, { slurEnd: null }, { slurEnd: null }]);
