import { presets } from '../library/passages.mjs?v=1.36.14';

export function createSettingsEvents(api) {
    const {
        $,
        session,
        v,
        n,
        guitar,
        grandStaff,
        checks,
        panel,
        closeDesktopSettings,
        rangeName,
        positionRangeBubble,
        updateRangeControls,
        stopSounds,
        invalidatePages,
        updateSettingsSummaries,
        refreshControls,
        resetExercise,
        applyRhythmSettings,
        setAudioSync,
        openSong,
        returnToExercises,
    } = api;
    const hasOption = (id, value) => [...$(id).options].some((option) => option.value === String(value));
    function applyTheme() {
        const theme = v('theme');
        document.documentElement.dataset.theme = theme;
        document.querySelector('meta[name="theme-color"]').content = theme === 'grayscale' ? '#ededed' : '#153d49';
    }
    $('theme').addEventListener('change', () => {
        applyTheme();
        savePreferences();
    });
    $('scrollSpacing').addEventListener('input', () => {
        $('scrollSpacingval').textContent = v('scrollSpacing') + '%';
        api.draw(true);
        savePreferences();
    });
    function savePreferences() {
        updateSettingsSummaries();
        api.saveSettings();
    }
    $('reset').addEventListener('click', () => {
        if (session.exerciseDefaults) returnToExercises();
        else resetExercise();
        closeDesktopSettings();
    });
    checks.forEach((el) => el.addEventListener('change', applyRhythmSettings));
    $('meter').addEventListener('change', applyRhythmSettings);
    $('restChance').addEventListener('change', applyRhythmSettings);
    $('quarter').addEventListener('click', () => {
        checks.forEach((el) => (el.checked = Number(el.dataset.d) === 1));
        applyRhythmSettings();
    });
    $('all').addEventListener('click', () => {
        checks.forEach((el) => (el.checked = !el.disabled));
        applyRhythmSettings();
    });
    $('sync').addEventListener('input', () => setAudioSync(n('sync')));
    $('earlier').addEventListener('click', () => setAudioSync(n('sync') - 5));
    $('later').addEventListener('click', () => setAudioSync(n('sync') + 5));
    $('zero').addEventListener('click', () => setAudioSync(0));
    $('inst').addEventListener('change', () => {
        const p = presets[v('inst')];
        if (p) {
            $('clef').value = p[1];
            updateRangeControls(p[2], true);
            $('trans').value = String(p[3]);
            $('tone').value = v('source') === 'synth' ? 'pure' : p[4];
        } else {
            updateRangeControls('', false);
        }
        if (v('source') === 'sample') api.loadSamples();
        if (session.exerciseDefaults) {
            session.exerciseDefaults.values.range = v('range');
            openSong();
            return;
        }
        resetExercise();
        savePreferences();
    });
    $('clef').addEventListener('change', () => {
        const expandPiano = grandStaff() && v('inst') === 'piano' && v('range') === '28,35';
        updateRangeControls(expandPiano ? '21,35' : v('range'));
        if (session.exerciseDefaults) {
            session.exerciseDefaults.values.range = v('range');
            openSong();
            return;
        }
        resetExercise();
        savePreferences();
    });
    for (const id of ['minFret', 'maxFret'])
        $(id).addEventListener('change', () => {
            if (n('minFret') > n('maxFret')) $(id === 'minFret' ? 'maxFret' : 'minFret').value = v(id);
            resetExercise();
            savePreferences();
        });
    function writtenRangeChanged(changed) {
        let lo = Number($('lowerRange').value),
            hi = Number($('upperRange').value);
        if (lo > hi) {
            if (changed === 'lower') hi = lo;
            else lo = hi;
        }
        $('lowerRange').value = String(lo);
        $('upperRange').value = String(hi);
        $('lowerRangeval').textContent = rangeName(lo);
        $('upperRangeval').textContent = rangeName(hi);
        positionRangeBubble('lowerRange');
        positionRangeBubble('upperRange');
        $('range').value = lo + ',' + hi;
        resetExercise();
        savePreferences();
    }
    $('lowerRange').addEventListener('input', () => writtenRangeChanged('lower'));
    $('upperRange').addEventListener('input', () => writtenRangeChanged('upper'));
    for (const id of ['chordStyle', 'mixStrum'])
        $(id).addEventListener('change', () => {
            // Keep the generated chord sequence when trying a different picking pattern.
            stopSounds();
            invalidatePages();
            refreshControls();
            if (session.running) {
                api.syncPosition();
                api.requeue();
            }
            api.draw(true);
            savePreferences();
        });
    for (const id of [
        'pianoPractice',
        'pianoChoice',
        'pianoOrder',
        'pianoDuration',
        'mixFrequency',
        'mixCount',
        'mixPlacement',
        'mixLength',
        'chordKey',
        'chordLevel',
        'chordOrder',
        'chordDuration',
        'progression',
        'customChords',
    ]) {
        $(id).addEventListener('change', () => {
            resetExercise();
            savePreferences();
        });
    }
    $('guitarScale').addEventListener('change', () => {
        if (v('guitarScale') !== 'normal' && v('key') === 'Chromatic') $('key').value = 'C';
        resetExercise();
        savePreferences();
    });
    $('key').addEventListener('change', () => {
        if (guitar() && v('key') === 'Chromatic') $('guitarScale').value = 'normal';
    });
    $('chance').addEventListener('input', () => {
        $('chanceval').textContent = v('chance') + '%';
    });
    for (const id of [
        'guitarPractice',
        'chordChoice',
        'fingering',
        'key',
        'pattern',
        'accidentals',
        'chance',
        'ties',
        'slurs',
        'tenuto',
        'ghostKey',
    ])
        $(id).addEventListener('change', () => {
            if (session.exerciseDefaults) openSong();
            else {
                resetExercise();
                savePreferences();
            }
        });
    $('countInMode').addEventListener('change', savePreferences);
    $('smartScroll').addEventListener('change', () => {
        session.smartFollow = null;
        savePreferences();
    });
    $('shuffleDuration').addEventListener('input', () => {
        $('shuffleDurationval').textContent = n('shuffleDuration').toFixed(1) + ' sec';
        savePreferences();
    });
    $('shufflePreview').addEventListener('click', () => {
        if (api.viewport.previewShuffle()) panel(false, true);
    });

    return { hasOption, applyTheme, savePreferences };
}
