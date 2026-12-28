import { chordNames, defaultChords, positionsFor, midi, keyAcc } from '../music/theory.mjs?v=1.36.10';
import { createChordBuilder } from '../music/generation.mjs?v=1.36.10';
import { presets, validSavedSection, remapSlurEndpoints } from './passages.mjs?v=1.36.14';
import { songBook, songMelody } from './songs.mjs?v=1.36.14';

export function createCollection(api) {
    const {
        $,
        session,
        v,
        n,
        c,
        rememberExercise,
        restoreExercise,
        guitar,
        pianoChords,
        pianoMixed,
        chordOptions,
        chordPractice,
        mixedPractice,
        ghostKeyEnabled,
        writtenAccidental,
        checks,
        panel,
        updateRangeControls,
        exerciseSettings,
        barAt,
        beginScore,
        applyRhythmSettings,
        selectPassageLoop,
    } = api;
    const savedSectionsKey = 'scaleflow.sections.v1';
    function savedSectionMessage(message) {
        $('savedSectionStatus').textContent = message;
    }
    function refreshMusicPicker() {
        const picker = $('musicPicker');
        $('musicPickerLabel').hidden = !session.loadedSection;
        if (!session.loadedSection) return;
        const library = !!session.loadedSection.library;
        $('musicPickerTitle').textContent = library ? 'Song' : 'Saved passage';
        const options = library
            ? songBook.map((song) => new Option(song.title, song.id))
            : session.savedSections.map((entry) => new Option(entry.name, entry.id));
        const selected = library ? v('songId') : session.loadedSection.id;
        // A deleted passage can still be playing. Keep its score until the
        // player chooses another one, without offering it for reloading.
        if (!library && !api.findSavedSection(selected)) {
            const current = new Option(session.loadedSection.name + ' (deleted)', selected);
            current.disabled = true;
            options.unshift(current);
        }
        picker.replaceChildren(...options);
        picker.value = selected;
        picker.title = session.loadedSection.name;
    }
    function writeSavedSections() {
        try {
            localStorage.setItem(savedSectionsKey, JSON.stringify(session.savedSections));
            return true;
        } catch (error) {
            savedSectionMessage(`Could not save sections in this browser: ${error.message}`);
            return false;
        }
    }
    function captureSelectedSection(name) {
        const remap = new Map(),
            pendingSlurs = [],
            result = [];
        let nextIndex = 0;
        for (let measure = session.loop.first; measure < session.loop.end; measure++) {
            const notes = barAt(measure).notes.map((note) => {
                const saved = {
                    i: nextIndex++,
                    rest: !!note.rest,
                    d: note.d,
                    local: note.local,
                    tieFrom: !!note.tieFrom,
                    tieTo: !!note.tieTo,
                    legato: !!note.legato,
                    tenuto: !!note.tenuto,
                    accidental: note.accidental || '',
                    slurEnd: note.slurEnd,
                };
                if (note.p) saved.p = { ...note.p };
                if (note.chord) saved.chord = note.chord;
                remap.set(note.i, saved.i);
                pendingSlurs.push(saved);
                return saved;
            });
            result.push({ number: measure - session.loop.first, notes });
        }
        remapSlurEndpoints(pendingSlurs, remap);
        return {
            id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
            name,
            savedAt: new Date().toISOString(),
            settings: {
                meter: session.M,
                key: v('key'),
                clef: v('clef'),
                instrument: v('inst'),
                pianoPractice: v('inst') === 'piano' ? v('pianoPractice') : 'notes',
                pianoChoice: v('pianoChoice'),
                pianoOrder: v('pianoOrder'),
                pianoDuration: v('pianoDuration'),
                trans: n('trans'),
                range: v('range'),
                tempo: n('tempo'),
                notation: v('notation'),
                minFret: n('minFret'),
                maxFret: n('maxFret'),
                fingering: v('fingering'),
                guitarScale: v('guitarScale'),
                guitarPractice: guitar() ? v('guitarPractice') : 'notes',
                chordChoice: v('chordChoice'),
                mixFrequency: v('mixFrequency'),
                mixCount: v('mixCount'),
                mixPlacement: v('mixPlacement'),
                mixLength: v('mixLength'),
                mixStrum: v('mixStrum'),
                mixDiagrams: c('mixDiagrams'),
                ...chordOptions(),
                durations: checks.filter((el) => el.checked && !el.disabled).map((el) => Number(el.dataset.d)),
            },
            bars: result,
        };
    }
    function saveSelectedSection() {
        const name = $('savedSectionName').value.trim();
        if (!session.savedSectionsReady) {
            savedSectionMessage('Saved sections are unavailable in this browser.');
            return;
        }
        if (!session.loop) {
            savedSectionMessage('Select one or more bars with Repeat before saving.');
            return;
        }
        if (!name) {
            savedSectionMessage('Enter a name for this section before saving.');
            $('savedSectionName').focus();
            return;
        }
        const section = captureSelectedSection(name);
        if (!validSavedSection(section)) {
            savedSectionMessage('This selection could not be saved as a valid section.');
            return;
        }
        session.savedSections.push(section);
        if (!writeSavedSections()) {
            session.savedSections.pop();
            return;
        }
        api.refreshSavedSections(section.id);
        $('savedSectionName').value = '';
        api.savePreferences();
        const count = section.bars.length,
            label = count === 1 ? 'bar' : 'bars';
        savedSectionMessage(`Saved “${name}” (${count} ${label}) in this browser.`);
    }
    function openSong(originalKey = false) {
        const song = songBook.find((item) => item.id === n('songId'));
        rememberExercise(checks);
        if (originalKey) $('songKey').value = song.key;
        const key = v('songKey'),
            clef = guitar() ? 'treble' : v('clef');
        const melody = songMelody(song, key, clef, (d) => {
            const a = keyAcc(d, key),
                m = midi(d) + a;
            const position = guitar() ? positionsFor(m, 0, 19).sort((a, b) => a.fret - b.fret)[0] : null;
            return { d, a, m, ...position };
        });
        $('songInfo').textContent =
            'Melody · ' + melody.bars.length + ' measures · ' + song.meter + '/4 · Adapted from page ' + song.id;
        loadSavedSection({
            id: 'song-' + song.id,
            name: song.title,
            library: true,
            bars: melody.bars,
            settings: {
                instrument: v('inst'),
                clef,
                key,
                meter: song.meter,
                trans: guitar() ? -12 : n('trans'),
                range: melody.range,
                durations: melody.durations,
                tempo: n('tempo'),
                notation: v('notation'),
                minFret: 0,
                maxFret: 19,
                fingering: 'lowest',
            },
        });
    }
    function returnToExercises() {
        restoreExercise(checks, updateRangeControls, presets);
        applyRhythmSettings();
    }
    $('musicPicker').addEventListener('change', () => {
        if (session.loadedSection?.library) {
            $('songId').value = v('musicPicker');
            openSong(true);
        } else {
            const entry = api.findSavedSection(v('musicPicker'));
            if (entry) loadSavedSection(entry);
        }
    });
    $('musicSource').addEventListener('change', () => {
        if (v('musicSource') === 'library') openSong(true);
        else if (v('musicSource') === 'generated') returnToExercises();
        else if (session.savedSections.length) {
            const selected = api.findSavedSection(v('savedSection'));
            loadSavedSection(selected ?? session.savedSections.at(-1));
            panel(false, true);
        } else {
            $('musicSource').value = session.exerciseDefaults
                ? 'library'
                : session.loadedSection
                  ? 'saved'
                  : 'generated';
        }
    });
    $('songId').addEventListener('change', () => openSong(true));
    $('songKey').addEventListener('change', () => openSong());
    /** Both library songs and saved passages enter here. Only user passages replace the saved selection. */
    function loadSavedSection(entry) {
        if (!validSavedSection(entry)) {
            savedSectionMessage('This saved section is invalid and cannot be loaded.');
            return;
        }
        if (!entry.library) session.exerciseDefaults = null;
        beginScore(entry);
        applyPassageSettings(entry.settings);
        restorePassageBars(entry.bars);
        selectPassageLoop(entry.bars.length);
        api.refreshScore();
        if (v('source') === 'sample') api.loadSamples();
        if (!entry.library) api.selectSavedSection(entry.id);
        api.savePreferences();
        if (entry.library) return;
        savedSectionMessage(
            `Loaded “${entry.name}” as a standalone score. It will repeat until Repeat is turned off.`
        );
        $('sectionsDialog').close();
    }

    function applyPassageSettings(s) {
        $('inst').value = s.instrument;
        if (s.instrument === 'piano') {
            $('pianoPractice').value = s.pianoPractice || 'notes';
            if (pianoChords() || pianoMixed())
                for (const id of ['pianoChoice', 'pianoOrder', 'pianoDuration']) $(id).value = s[id];
        }
        if (guitar()) applyGuitarSettings(s);
        if (mixedPractice()) {
            $('mixCount').value = s.mixCount ?? '1';
            for (const id of ['mixFrequency', 'mixPlacement', 'mixLength']) $(id).value = s[id];
        }
        $('clef').value = s.clef;
        $('key').value = s.key;
        $('meter').value = String(s.meter);
        $('trans').value = String(s.trans);
        applyPassageRhythm(s);
        if (presets[s.instrument]) $('tone').value = v('source') === 'synth' ? 'pure' : presets[s.instrument][4];
        updateRangeControls(s.range, !!presets[s.instrument]);
        api.syncMixedOptions();
    }

    function applyGuitarSettings(s) {
        $('notation').value = s.notation;
        $('guitarPractice').value = s.guitarPractice || 'notes';
        $('chordChoice').value = s.chordChoice || 'all';
        if (mixedPractice()) {
            $('mixStrum').value = s.mixStrum ?? 'together';
            $('mixDiagrams').checked = s.mixDiagrams;
        }
        if (chordPractice() || mixedPractice()) {
            $('chordStyle').value = s.chordStyle ?? 'together';
            for (const [id, fallback] of Object.entries({
                chordKey: 'G',
                chordLevel: '1',
                progression: 'pop',
                chordOrder: 'cycle',
                chordDuration: 'bar',
            })) {
                $(id).value = s[id] ?? fallback;
            }
            for (const symbol of chordNames)
                $('useChord' + symbol).checked = (s.customChords ?? defaultChords).includes(symbol);
        }
        $('fingering').value = s.fingering || 'full';
        $('guitarScale').value = s.guitarScale || 'normal';
        $('minFret').value = s.minFret;
        $('maxFret').value = s.maxFret;
        $('range').value = s.range;
    }

    function applyPassageRhythm(s) {
        $('tempo').value = String(s.tempo);
        $('bpm').textContent = s.tempo + ' BPM';
        session.M = s.meter;
        session.beat = 60 / s.tempo;
        $('rhythmmsg').textContent = session.M + ' beats / bar';
        checks.forEach((el) => {
            const duration = Number(el.dataset.d);
            el.disabled = duration > session.M;
            el.checked = !el.disabled && s.durations.includes(duration);
        });
        session.durs = checks.filter((el) => el.checked).map((el) => Number(el.dataset.d));
    }

    /** Apply the saved settings first. Chord voicings and accidentals depend on the active instrument and key. */
    function restorePassageBars(savedBars) {
        const createChord = createChordBuilder(exerciseSettings(), session.events);
        const remap = new Map(),
            pendingSlurs = [];
        for (const bar of savedBars) {
            const measureAccidentals = new Map();
            const notes = bar.notes.map((note) => {
                if (note.chord) {
                    const chord = createChord(note.chord, bar.number, note.local, note.d, measureAccidentals);
                    session.events.push(chord);
                    return chord;
                }
                const event = {
                    ...note,
                    i: session.events.length,
                    b: bar.number * session.M + note.local,
                    measure: bar.number,
                    local: note.local,
                    p: note.p ? { ...note.p } : undefined,
                    accidental:
                        (mixedPractice() || ghostKeyEnabled()) && note.p
                            ? writtenAccidental(note.p.d, note.p.a, measureAccidentals)
                            : note.accidental,
                };
                remap.set(note.i, event.i);
                session.events.push(event);
                pendingSlurs.push(event);
                return event;
            });
            session.bars.set(bar.number, { number: bar.number, notes });
        }
        remapSlurEndpoints(pendingSlurs, remap);
    }

    $('sectionsOpen').addEventListener('click', () => {
        api.pause();
        $('sectionsDialog').showModal();
    });
    $('saveSection').addEventListener('click', saveSelectedSection);
    $('savedSection').addEventListener('change', () => {
        api.selectSavedSection(v('savedSection'));
        api.savePreferences();
    });
    $('loadSection').addEventListener('click', () => {
        const entry = api.findSavedSection(v('savedSection'));
        if (entry) loadSavedSection(entry);
    });
    $('deleteSection').addEventListener('click', () => {
        const id = v('savedSection');
        const entry = api.findSavedSection(id);
        if (!entry || !session.savedSectionsReady) return;
        session.savedSections = session.savedSections.filter((section) => section.id !== id);
        if (!writeSavedSections()) {
            session.savedSections.push(entry);
            api.refreshSavedSections();
            return;
        }
        api.refreshSavedSections();
        savedSectionMessage(`Deleted “${entry.name}”.`);
    });
    return { savedSectionsKey, savedSectionMessage, refreshMusicPicker, openSong, returnToExercises };
}
