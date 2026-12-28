import { createMixControls } from './controls.mjs?v=1.36.16';
import { validSavedSection } from '../library/passages.mjs?v=1.36.14';
import { createStorage } from './storage.mjs?v=1.36.16';

export function createPreferences(api) {
    const {
        $,
        session,
        v,
        n,
        mixedPractice,
        setSettingsLevel,
        checks,
        sectionHeaders,
        isExpanded,
        updateSectionToggle,
        setSection,
        page,
        verticalMode,
        updateRangeControls,
        refreshControls,
        savedSectionsKey,
        savedSectionMessage,
        refreshMusicPicker,
        hasOption,
        applyTheme,
    } = api;
    const { mixedPreview, syncMixedOptions } = createMixControls(session, { n, v, mixedPractice, $ });
    const { saveSettings, refreshSavedSections, findSavedSection, selectSavedSection, restoreSession } =
        createStorage(session, {
            $,
            refreshMusicPicker,
            Option,
            savedSectionsKey,
            validSavedSection,
            savedSectionMessage,
            setSettingsLevel,
            hasOption,
            updateRangeControls,
            checks,
            sectionHeaders,
            setSection,
            updateSectionToggle,
            page,
            verticalMode,
            v,
            isExpanded,
            controls: () => document.querySelectorAll('input[id]:not(#showHints),select[id]:not(#musicPicker)'),
            writeStorage: (key, value) => localStorage.setItem(key, value),
            readStorage: (key) => localStorage.getItem(key),
            applyTheme,
            refreshControls,
        });
    return {
        mixedPreview,
        syncMixedOptions,
        saveSettings,
        refreshSavedSections,
        findSavedSection,
        selectSavedSection,
        restoreSession,
    };
}
