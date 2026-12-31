import { sh, fl, sigs, pianoSet, chordNames, minorKeys, keyAcc, inScale } from '../music/theory.mjs?v=1.36.10';
import { presets } from '../library/passages.mjs?v=1.38.3';

export function createVisibility(api) {
    const {
        $,
        session,
        v,
        n,
        c,
        guitar,
        pianoChords,
        pianoMixed,
        selectedChords,
        chordPractice,
        mixedPractice,
        isPentatonic,
        fretCeiling,
        updateChordChoices,
        modeHint,
        countsHint,
        checks,
        updateSectionToggle,
        page,
        verticalMode,
        shuffleMode,
        horizontalScrollMode,
        rangeName,
    } = api;
    function instrumentLabel() {
        const instrument = presets[v('inst')]?.[0];
        const sample = api.sampleInstrument();
        if (v('source') === 'sample' && !api.unavailableSamples.has(sample)) {
            return (instrument || presets[sample][0]) + ' (sampled)';
        }
        if (guitar()) return instrument + ' (synthesized)';
        const tone = $('tone').selectedOptions[0].textContent;
        return instrument ? instrument + ' (synthesized, ' + tone + ')' : tone + ' (synthesized)';
    }
    function updateHeading() {
        const displayMode = page()
            ? 'Page'
            : verticalMode()
              ? shuffleMode()
                  ? 'Vertical Shuffle'
                  : 'Continuous'
              : 'Horizontal scroll';
        const audioMode = $('audio').selectedOptions[0].textContent;
        const exercise = pianoMixed()
            ? 'Mixed · ' +
              $('key').selectedOptions[0].textContent +
              ' · ' +
              $('pianoChoice').selectedOptions[0].textContent
            : pianoChords()
              ? $('pianoChoice').selectedOptions[0].textContent
              : mixedPractice()
                ? 'Mixed · ' + $('key').selectedOptions[0].textContent
                : chordPractice()
                  ? v('chordChoice') === 'key'
                      ? v('chordKey') + ' chords'
                      : 'Chords'
                  : $('key').selectedOptions[0].textContent + (isPentatonic() ? ' pentatonic' : '');
        $('heading').textContent =
            instrumentLabel() +
            ' · ' +
            (session.loadedSection?.library
                ? session.loadedSection.name + ' · ' + $('key').selectedOptions[0].textContent
                : exercise) +
            ' · ' +
            session.M +
            '/4 · ' +
            displayMode +
            ' · ' +
            audioMode;
        $('heading').title = $('heading').textContent;
    }
    function updateSettingsSummaries() {
        const label = (id) => $(id).selectedOptions[0]?.textContent || '';
        const summary = (name, ...parts) => {
            $('summary' + name).textContent = parts.filter(Boolean).join(' · ');
        };
        const mixed = mixedPractice(),
            chords = chordPractice() || pianoChords();
        summary(
            'Melody',
            label('key'),
            label('pattern'),
            guitar()
                ? 'Frets ' + v('minFret') + '–' + fretCeiling()
                : v('range')
                      .split(',')
                      .map((d) => rangeName(Number(d)))
                      .join('–')
        );
        summary(
            'Chords',
            label(guitar() ? 'chordChoice' : 'pianoChoice'),
            mixed
                ? v('mixCount') + (n('mixCount') === 1 ? ' chord' : ' chords') + ' · ' + label('mixFrequency')
                : label(guitar() ? 'chordDuration' : 'pianoDuration')
        );
        summary(
            'Rhythm',
            label('meter'),
            !chords &&
                checks
                    .filter((box) => box.checked)
                    .map((box) => box.parentElement.textContent.trim().split(' ').pop())
                    .join(', ')
        );
        summary(
            'Layout',
            label('mode'),
            horizontalScrollMode()
                ? !chords && label('spacing')
                : label('barsper') + (page() ? ' × ' + label('systems') : ' per system')
        );
        summary(
            'Notation',
            label('theme'),
            v('scoreLabels') !== 'none' && label('scoreLabels'),
            c('numbers') && 'Measure numbers'
        );
        summary(
            'Sound',
            label('audio'),
            v('audio') !== 'silent' && label('source'),
            v('audio') !== 'silent' && v('vol') + '%'
        );
    }
    /** Use after settings changes that affect several panels. This keeps the current exercise and playhead. */
    function refreshControls() {
        updateChordChoices();
        const piano = pianoChords(),
            chords = chordPractice() || piano,
            mixed = mixedPractice();
        updateSourceControls();
        updatePracticeControls(piano, chords, mixed);
        updateChordControls(piano, mixed);
        updateGuitarControls();
        updateKeyControls(chords);
        updateDisplayControls(chords);
        updateAudioControls();
        updateHeading();
        updateSectionToggle();
        updateSettingsSummaries();
    }

    function updateSourceControls() {
        const inLibrary = !!session.loadedSection?.library;
        $('musicSource').value = inLibrary ? 'library' : session.loadedSection ? 'saved' : 'generated';
        api.refreshMusicPicker();
        $('libraryFields').hidden = !inLibrary;
        $('settingsRhythm').hidden = inLibrary;
        $('reset').textContent = inLibrary ? 'Return to generated exercises' : '↻ Start New Session';
        $('pianoSettings').hidden = inLibrary || v('inst') !== 'piano';
        $('guitarSettings').hidden = inLibrary || !guitar();
    }

    function updatePracticeControls(piano, chords, mixed) {
        $('pianoChordSettings').hidden = !piano && !pianoMixed();
        $('settingsMelody').hidden = session.loadedSection?.library || chords;
        $('settingsChords').hidden = !chords && !mixed;
        $('pianoDuration').parentElement.hidden = !piano;
        $('guitarMixOptions').hidden = $('guitarOptions').hidden = !guitar();
        $('mixStrum').parentElement.hidden = $('mixDiagrams').parentElement.hidden = !mixed;
        $('melodyRange').hidden = guitar() || chords;
        $('clef').parentElement.hidden = guitar();
        $('notation').parentElement.hidden = !guitar() || chords;
        $('trans').parentElement.hidden = guitar() || piano || pianoMixed();
        $('noteRhythm').hidden = $('spacingSettings').hidden = $('beams').parentElement.hidden = chords;
        $('chordSettings').hidden = !guitar();
        $('chordTiming').hidden = !chords;
        $('hear').textContent = chords ? '♪ Hear next chord' : '♪ Hear next';
    }

    function updateChordControls(piano, mixed) {
        if (mixed) $('mixPreview').textContent = api.mixedPreview();
        if (piano || pianoMixed()) {
            const set = pianoSet(v('pianoChoice'));
            $('pianoOrder').parentElement.hidden = set.length === 1;
            $('pianoPreview').textContent = set.map((t) => t.symbol).join(' · ');
        }
        $('mixedSettings').hidden = !mixed;
        $('chordDuration').parentElement.hidden = !chordPractice();
        $('chordStyle').parentElement.hidden = mixed;
        if (chordPractice() || (guitar() && mixed)) updateGuitarChordControls(mixed);
    }

    function updateGuitarChordControls(mixed) {
        const choice = v('chordChoice');
        $('chordKey').parentElement.hidden = $('chordLevel').parentElement.hidden = choice !== 'key';
        $('progression').parentElement.hidden = choice !== 'progression';
        $('customChords').hidden = choice !== 'custom';
        $('chordOrder').parentElement.hidden = !['all', 'key', 'custom'].includes(choice);
        const style = v(mixed ? 'mixStrum' : 'chordStyle');
        updateStrumHint(style);
        const selected = selectedChords();
        for (const symbol of chordNames) {
            const box = $('useChord' + symbol);
            box.disabled = choice === 'custom' && selected.length === 1 && box.checked;
        }
        $('chordPreview').textContent =
            selected.join(' · ') +
            (!mixed && session.M === 3 && v('chordDuration') === 'two'
                ? ' — In 3/4, change on beats 1 and 3.'
                : '');
    }

    function updateStrumHint(style) {
        $('patternHelp').hidden = style === 'together';
        $('patternHelp').textContent =
            style === 'whole'
                ? 'Strum down once every four beats or when the chord changes.'
                : style === 'half'
                  ? 'Strum down every two beats or when the chord changes.'
                  : style === 'down'
                    ? 'Strum down once per beat.'
                    : style === 'alternate'
                      ? 'Strum down on each beat and up on the “&”.'
                      : style === 'sixteenth'
                        ? 'Count 1 e & a. Strum ↓ ↑ ↓ ↑ on each beat without changing the chord.'
                        : style === 'folk'
                          ? '↓ Downstroke · ↑ Upstroke · – Let ring. Count each beat and its “&”.'
                          : 'Pick the numbered strings on each beat and “&”. String 6 is low E. String 1 is high E.';
    }

    function updateGuitarControls() {
        $('guitarScale').parentElement.hidden = !guitar();
        $('fingeringHint').textContent = {
            position: 'Use the minimum fret and up to four frets above it, within your limits.',
            full: 'Cycle through all available strings for each pitch.',
            lowest: 'Use the lowest allowed fret for each pitch.',
        }[v('fingering')];
        if (guitar()) {
            const pool = session.generator?.pool ?? [];
            const [lo, hi] = v('range').split(',').map(Number);
            const outsideKey =
                !session.loadedSection &&
                v('key') !== 'Chromatic' &&
                pool.length &&
                pool.every(
                    (p) =>
                        !inScale(p.d, v('key'), isPentatonic() ? v('guitarScale') : null) ||
                        p.a !== keyAcc(p.d, v('key'))
                );
            $('guitarRange').textContent = outsideKey
                ? 'No notes in this key are available at this fret. Playing chromatically. Widen the fret range to use the key.'
                : 'Frets ' +
                  v('minFret') +
                  '–' +
                  fretCeiling() +
                  ' · Written range ' +
                  rangeName(lo) +
                  ' – ' +
                  rangeName(hi);
        }
    }

    function updateKeyControls(chords) {
        for (const option of $('key').options) {
            if (option.value === 'Chromatic') continue;
            const minor = guitar() && v('guitarScale') === 'minor';
            const root = minor ? minorKeys[sigs[option.value] + 7] : option.value;
            option.textContent = root.replace('#', '♯').replace('b', '♭') + (minor ? ' minor' : ' major');
        }
        const k = sigs[v('key')];
        $('sig').textContent =
            k === 0
                ? 'No sharps or flats'
                : [...(k > 0 ? sh : fl).slice(0, Math.abs(k))].map((l) => l + (k > 0 ? '♯' : '♭')).join(' · ');
        $('accidentals').disabled = v('key') === 'Chromatic';
        $('chance').disabled = !c('accidentals') || v('key') === 'Chromatic';
        $('ghostKey').disabled = v('key') === 'C' || v('key') === 'Chromatic';
        $('outsideKey').hidden = $('accidentals').disabled;
        $('chance').parentElement.hidden = $('chance').disabled;
        $('ghostKey').parentElement.hidden = chords || $('ghostKey').disabled;
    }

    function updateDisplayControls(chords) {
        modeHint.textContent = {
            page: 'Use the page arrows to revisit earlier music or move to the next page.',
            vertical:
                'The score follows your playing smoothly. While paused, double-click or double-tap a measure to start there.',
            shuffle:
                'The score moves upward in steps. Whole notes and whole-bar rests give it time to catch up. Double-click or double-tap a measure while paused to start there.',
            scroll: 'One continuous line of music moves past the PLAY marker. Close Settings and rotate to landscape if prompted.',
        }[v('mode')];
        countsHint.textContent = page()
            ? 'A system is one line of music. Choose how many bars fit on each line and how many lines fit on a page. Fill available height fits as many complete lines as space allows.'
            : 'Measures per system sets the number of bars on each line of music.';
        $('pageCounts').hidden = horizontalScrollMode();
        $('shuffleSettings').hidden = !shuffleMode();
        const horizontal = horizontalScrollMode();
        $('scrollSpacing').parentElement.hidden = !horizontal || v('spacing') !== 'proportional' || chords;
        $('scrollSpacingval').textContent = v('scrollSpacing') + '%';
        $('systems').disabled = !page();
        $('barsper').disabled = horizontal;
        $('systems').parentElement.hidden = !page();
        $('barsper').parentElement.hidden = horizontal;
        $('format').disabled = v('scoreLabels') !== 'names';
        $('smartScroll').disabled = !shuffleMode();
        $('shuffleDuration').disabled = !shuffleMode();
        $('shuffleDurationval').textContent = n('shuffleDuration').toFixed(1) + ' sec';
        $('shufflePreview').disabled = !shuffleMode() || session.running || !!session.countIn;
        $('format').parentElement.hidden = $('format').disabled;
    }

    function updateAudioControls() {
        $('guitarAudio').hidden = !guitar();
        $('soundSettings').hidden = v('audio') === 'silent';
        $('tone').parentElement.hidden = guitar() || v('source') !== 'synth';
        $('hear').disabled = v('audio') === 'silent';
        $('accent').disabled = !c('metro');
        $('pianoPedal').disabled = v('inst') !== 'piano';
        $('pianoPedal').parentElement.hidden = $('pianoPedal').disabled;
        $('pianoIntermediateHint').hidden = v('inst') !== 'piano' || session.settingsLevel !== 'Beginner';
        $('accent').parentElement.hidden = !c('metro');
    }
    return { updateHeading, updateSettingsSummaries, refreshControls };
}
