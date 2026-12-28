import {
    guitarNames,
    chordNames,
    chordSet,
    fretCeiling as maxPlayableFret,
    accidentalFor,
    letters,
    sym,
} from './music/theory.mjs?v=1.36.10';

export function createPractice(api) {
    const guitar = () => Object.hasOwn(guitarNames, api.v('inst'));
    const pianoChords = () => api.v('inst') === 'piano' && api.v('pianoPractice') === 'chords';
    const pianoMixed = () => api.v('inst') === 'piano' && api.v('pianoPractice') === 'mixed';
    function chordOptions() {
        return {
            chordKey: api.v('chordKey'),
            chordLevel: api.v('chordLevel'),
            progression: api.v('progression'),
            chordOrder: api.v('chordOrder'),
            chordDuration: api.v('chordDuration'),
            chordStyle: api.v('chordStyle'),
            customChords: chordNames.filter((symbol) => api.c('useChord' + symbol)),
        };
    }
    function selectedChords() {
        const options = chordOptions();
        return chordSet(
            api.v('chordChoice'),
            options.chordKey,
            options.chordLevel,
            options.progression,
            options.customChords
        );
    }
    const chordPractice = () => guitar() && api.v('guitarPractice') === 'chords';
    const mixedPractice = () => pianoMixed() || (guitar() && api.v('guitarPractice') === 'mixed');
    const isPentatonic = () =>
        guitar() &&
        !chordPractice() &&
        api.v('key') !== 'Chromatic' &&
        ['major', 'minor'].includes(api.v('guitarScale'));
    const fretCeiling = () => maxPlayableFret(api.n('minFret'), api.n('maxFret'), api.v('fingering'));
    const grandStaff = () => api.v('clef') === 'grand';
    const tabMode = () => (guitar() ? (chordPractice() ? 'chords' : api.v('notation')) : 'standard');
    const stringGap = 15;
    const tabTop = () => (tabMode() === 'both' ? 72 : -48);
    const staffGap = () => (grandStaff() ? 108 : tabMode() === 'standard' ? 0 : tabTop() + 5 * stringGap);
    const lowerStaff = (e) => grandStaff() && e.p.d < 28;
    const bottom = (e) => (api.v('clef') === 'bass' || (e && lowerStaff(e)) ? 18 : 30);
    function ghostKeyEnabled() {
        return api.c('ghostKey') && api.v('key') !== 'C' && api.v('key') !== 'Chromatic';
    }
    function writtenAccidental(d, a, accidentals) {
        return accidentalFor(d, a, accidentals, api.v('key'), ghostKeyEnabled());
    }
    function showKeySignature() {
        return api.v('inst') !== 'piano' || !pianoChords();
    }
    function name(p) {
        return (
            letters[p.d % 7] + (p.a ? sym(p.a) : '') + (api.v('format') === 'octave' ? Math.floor(p.d / 7) : '')
        );
    }
    return {
        guitar,
        pianoChords,
        pianoMixed,
        chordOptions,
        selectedChords,
        chordPractice,
        mixedPractice,
        isPentatonic,
        fretCeiling,
        grandStaff,
        tabMode,
        stringGap,
        tabTop,
        staffGap,
        lowerStaff,
        bottom,
        ghostKeyEnabled,
        writtenAccidental,
        showKeySignature,
        name,
    };
}
