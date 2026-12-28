import { presets } from '../library/passages.mjs?v=1.36.14';

export function bindSettings(api) {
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
        ranges,
        stopSounds,
        invalidatePages,
        updateSettingsSummaries,
        describe,
        reset,
        rhythms,
        sync,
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
        save();
    });
    $('scrollSpacing').addEventListener('input', () => {
        $('scrollSpacingval').textContent = v('scrollSpacing') + '%';
        api.draw(true);
        save();
    });
    function save() {
        updateSettingsSummaries();
        api.saveSettings();
    }
    $('reset').addEventListener('click', () => {
        if (session.exerciseDefaults) returnToExercises();
        else reset();
        closeDesktopSettings();
    });
    checks.forEach((el) => el.addEventListener('change', rhythms));
    $('meter').addEventListener('change', rhythms);
    $('restChance').addEventListener('change', rhythms);
    $('quarter').addEventListener('click', () => {
        checks.forEach((el) => (el.checked = Number(el.dataset.d) === 1));
        rhythms();
    });
    $('all').addEventListener('click', () => {
        checks.forEach((el) => (el.checked = !el.disabled));
        rhythms();
    });
    $('sync').addEventListener('input', () => sync(n('sync')));
    $('earlier').addEventListener('click', () => sync(n('sync') - 5));
    $('later').addEventListener('click', () => sync(n('sync') + 5));
    $('zero').addEventListener('click', () => sync(0));
    $('inst').addEventListener('change', () => {
        const p = presets[v('inst')];
        if (p) {
            $('clef').value = p[1];
            ranges(p[2], true);
            $('trans').value = String(p[3]);
            $('tone').value = v('source') === 'synth' ? 'pure' : p[4];
        } else {
            ranges('', false);
        }
        if (v('source') === 'sample') api.loadSamples();
        if (session.exerciseDefaults) {
            session.exerciseDefaults.values.range = v('range');
            openSong();
            return;
        }
        reset();
        save();
    });
    $('clef').addEventListener('change', () => {
        const expandPiano = grandStaff() && v('inst') === 'piano' && v('range') === '28,35';
        ranges(expandPiano ? '21,35' : v('range'));
        if (session.exerciseDefaults) {
            session.exerciseDefaults.values.range = v('range');
            openSong();
            return;
        }
        reset();
        save();
    });
    for (const id of ['minFret', 'maxFret'])
        $(id).addEventListener('change', () => {
            if (n('minFret') > n('maxFret')) $(id === 'minFret' ? 'maxFret' : 'minFret').value = v(id);
            reset();
            save();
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
        reset();
        save();
    }
    $('lowerRange').addEventListener('input', () => writtenRangeChanged('lower'));
    $('upperRange').addEventListener('input', () => writtenRangeChanged('upper'));
    for (const id of ['chordStyle', 'mixStrum'])
        $(id).addEventListener('change', () => {
            // Keep the generated chord sequence when trying a different picking pattern.
            stopSounds();
            invalidatePages();
            describe();
            if (session.running) {
                api.syncPosition();
                api.requeue();
            }
            api.draw(true);
            save();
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
            reset();
            save();
        });
    }
    $('guitarScale').addEventListener('change', () => {
        if (v('guitarScale') !== 'normal' && v('key') === 'Chromatic') $('key').value = 'C';
        reset();
        save();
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
                reset();
                save();
            }
        });
    $('countInMode').addEventListener('change', save);
    $('smartScroll').addEventListener('change', () => {
        session.smartFollow = null;
        save();
    });
    $('shuffleDuration').addEventListener('input', () => {
        $('shuffleDurationval').textContent = n('shuffleDuration').toFixed(1) + ' sec';
        save();
    });
    $('shufflePreview').addEventListener('click', () => {
        if (api.viewport.previewShuffle()) panel(false, true);
    });

    return { hasOption, applyTheme, save };
}
