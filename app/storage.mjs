export function createStorage(session, api) {
    function refreshSavedSections(selected = api.$('savedSection').value) {
        api.refreshMusicPicker();
        const source = api.$('musicSource').querySelector('option[value="saved"]');
        source.disabled = !session.savedSections.length;
        source.textContent =
            session.savedSections.length || (session.loadedSection && !session.loadedSection.library)
                ? 'Saved passages'
                : 'Saved passages (none saved)';
        const selectEl = api.$('savedSection');
        selectEl.replaceChildren(
            new api.Option(session.savedSections.length ? 'Choose a saved passage' : 'No saved passages', '')
        );
        for (const section of session.savedSections) {
            const count = section.bars.length,
                label = count === 1 ? 'bar' : 'bars';
            const option = new api.Option(`${section.name} (${count} ${label})`, section.id);
            selectEl.add(option);
        }
        selectSavedSection(selected);
    }
    function findSavedSection(id) {
        return session.savedSections.find((section) => section.id === id);
    }
    function selectSavedSection(id) {
        const selected = findSavedSection(id)?.id ?? '';
        api.$('savedSection').value = selected;
        api.$('loadSection').disabled = api.$('deleteSection').disabled = !session.savedSectionsReady || !selected;
    }
    function readSavedSections(selected) {
        try {
            const raw = api.readStorage(api.savedSectionsKey);
            const entries = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(entries) || !entries.every(api.validSavedSection))
                throw Error('Saved section data is invalid.');
            session.savedSections = entries;
            session.savedSectionsReady = true;
            refreshSavedSections(selected);
            return true;
        } catch (error) {
            session.savedSections = [];
            session.savedSectionsReady = false;
            refreshSavedSections();
            api.savedSectionMessage(`Saved sections are unavailable: ${error.message}`);
            return false;
        }
    }
    function restore() {
        try {
            const s = JSON.parse(api.readStorage('scaleflow.settings.v1') || 'null');
            if (!s) return;
            const values = s.values || {},
                displayModes = s.displayModes || {};
            for (const level of api.settingsLevels) {
                if (typeof s.hintsByLevel?.[level] === 'boolean') api.hintsByLevel[level] = s.hintsByLevel[level];
            }
            api.setSettingsLevel(s.settingsLevel ?? 'Expert');
            if (values.mode === 'smart') {
                values.mode = 'shuffle';
                values.smartScroll = true;
            }
            if (!values.scoreLabels && values.names === true) values.scoreLabels = 'names';
            const savedPage = displayModes.page || {};
            const pageBars = api.hasOption('barsper', savedPage.barsper)
                ? String(savedPage.barsper)
                : values.mode !== 'scroll' && api.hasOption('barsper', values.barsper)
                  ? String(values.barsper)
                  : '2';
            const pageSystems = api.hasOption('systems', savedPage.systems)
                ? String(savedPage.systems)
                : api.hasOption('systems', values.systems)
                  ? String(values.systems)
                  : '3';
            session.pageDisplaySettings = { barsper: pageBars, systems: pageSystems };
            for (const [id, val] of Object.entries(values)) {
                const el = api.$(id);
                if (!el || ['range', 'mode', 'barsper', 'systems', 'showHints', 'savedSection'].includes(id))
                    continue;
                if (el.type === 'checkbox') el.checked = !!val;
                else if (el.tagName === 'SELECT') {
                    if ([...el.options].some((o) => o.value === String(val))) el.value = val;
                } else el.value = val;
            }
            api.$('mode').value =
                values.mode === 'scroll'
                    ? 'scroll'
                    : values.mode === 'shuffle'
                      ? 'shuffle'
                      : values.mode === 'vertical'
                        ? 'vertical'
                        : 'page';
            api.$('barsper').value = session.pageDisplaySettings.barsper;
            api.$('systems').value = session.pageDisplaySettings.systems;
            api.ranges(values.range);
            if (Array.isArray(s.durations)) api.checks.forEach((el, i) => (el.checked = !!s.durations[i]));
            for (const header of api.sectionHeaders)
                api.setSection(header, s.expandedSections?.[header.id] !== false);
            api.$('syncSettings').open = s.syncOpen !== false;
            api.updateSectionToggle();
            // Passage options are populated separately after settings restoration.
            return values.savedSection;
        } catch (error) {
            console.error('Unable to restore settings', error);
        }
    }
    // Populate the saved choices before any settings change can overwrite their stored ID.
    function restoreSession() {
        api.ranges('28,35', true);
        api.setSettingsLevel('Beginner');
        const savedPassageId = restore();
        api.applyTheme();
        api.describe();
        readSavedSections(savedPassageId);
    }
    return { refreshSavedSections, findSavedSection, selectSavedSection, restoreSession };
}
