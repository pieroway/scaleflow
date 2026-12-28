import {
    guitarNames,
    pianoSet,
    chordModes,
    sigs,
    fretOptions,
    defaultChords,
    chordKeys,
    progressions,
    chordStyles,
    chordNames,
    chordSet,
    chordLength,
    midi,
    positionsFor,
    strumStyles,
} from '../music/theory.mjs?v=1.36.10';

const presets = {
    piano: ['Piano', 'treble', '28,35', 0, 'pure'],
    flute: ['Flute', 'treble', '28,35', 0, 'flute'],
    piccolo: ['Piccolo', 'treble', '28,42', 12, 'flute'],
    trombone: ['Tenor trombone', 'bass', '16,30', 0, 'brass'],
    basstrombone: ['Bass trombone', 'bass', '13,28', 0, 'brass'],
    euphonium: ['Euphonium', 'bass', '16,30', 0, 'brass'],
    tuba: ['Tuba', 'bass', '10,24', 0, 'brass'],
    bassoon: ['Bassoon', 'bass', '13,32', 0, 'pure'],
    oboe: ['Oboe', 'treble', '26,40', 0, 'pure'],
    trumpet: ['B♭ trumpet', 'treble', '30,44', -2, 'brass'],
    clarinet: ['B♭ clarinet', 'treble', '26,44', -2, 'pure'],
    alto: ['E♭ alto sax', 'treble', '28,45', -9, 'pure'],
    tenor: ['B♭ tenor sax', 'treble', '28,45', -14, 'pure'],
    horn: ['F French horn', 'treble', '26,40', -7, 'brass'],
};
for (const [id, label] of Object.entries(guitarNames)) presets[id] = [label, 'treble', '23,40', -12, 'pure'];
/** Validate against the saved settings before replacing the active score, which may use another instrument. */
function validSavedSection(item) {
    const s = item && item.settings;
    if (!validPassageHeader(item, s)) return false;
    const isGuitar = Object.hasOwn(guitarNames, s.instrument);
    if (!['notes', 'mixed', 'chords'].includes(s.pianoPractice ?? 'notes')) return false;
    const isPianoMix = s.pianoPractice === 'mixed';
    if (s.pianoPractice === 'chords') {
        if (
            s.instrument !== 'piano' ||
            !['cycle', 'random'].includes(s.pianoOrder) ||
            !['bar', 'two', 'beat'].includes(s.pianoDuration)
        )
            return false;
        const allowed = pianoSet(s.pianoChoice).map((t) => t.symbol);
        return validChordBars(item.bars, s.meter, s.pianoDuration, allowed);
    }
    if (!['notes', 'chords', 'mixed'].includes(s.guitarPractice ?? 'notes')) return false;
    if (isGuitar && !validGuitarSetup(s)) return false;
    let allowed;
    if (isPianoMix) {
        if (s.instrument !== 'piano' || !['cycle', 'random'].includes(s.pianoOrder)) return false;
        allowed = pianoSet(s.pianoChoice).map((t) => t.symbol);
        if (!allowed.length) return false;
    }
    if (s.guitarPractice === 'chords' || s.guitarPractice === 'mixed') {
        if (!isGuitar || !chordModes.includes(s.chordChoice)) return false;
        allowed = savedGuitarChords(s);
        if (!allowed) return false;
    }
    if (s.guitarPractice === 'chords')
        return validChordBars(item.bars, s.meter, s.chordDuration || 'bar', allowed);
    const validPosition = (p) => validSavedPitch(p, s, isGuitar, isPianoMix);
    if (isPianoMix || s.guitarPractice === 'mixed') return validMixedBars(item, allowed, validPosition);
    return validMelodyBars(item, validPosition);
}

function validPassageHeader(item, s) {
    if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.name !== 'string' ||
        !Array.isArray(item.bars) ||
        !item.bars.length ||
        !s ||
        ![2, 3, 4].includes(s.meter) ||
        !Object.prototype.hasOwnProperty.call(sigs, s.key) ||
        !['treble', 'bass', 'grand'].includes(s.clef) ||
        !(s.instrument === 'custom' || presets[s.instrument]) ||
        !Number.isFinite(s.trans) ||
        !Number.isFinite(s.tempo) ||
        s.tempo < 40 ||
        s.tempo > 180 ||
        !/^\d+,\d+$/.test(s.range) ||
        !Array.isArray(s.durations) ||
        !s.durations.some((d) => [4, 2, 1, 0.5, 0.25].includes(d) && d <= s.meter)
    )
        return false;
    return true;
}

function validGuitarSetup(s) {
    return !(
        s.clef !== 'treble' ||
        s.trans !== -12 ||
        !['standard', 'both', 'tab'].includes(s.notation) ||
        !['position', 'full', 'lowest'].includes(s.fingering ?? 'full') ||
        !['normal', 'major', 'minor'].includes(s.guitarScale ?? 'normal') ||
        !fretOptions.includes(s.minFret) ||
        !fretOptions.includes(s.maxFret) ||
        s.minFret > s.maxFret
    );
}

/** A null result means the chord settings are invalid. Never substitute the current practice selection. */
function savedGuitarChords(s) {
    const {
        chordKey = 'G',
        chordLevel = '1',
        progression = 'pop',
        customChords = defaultChords,
        chordOrder = 'cycle',
        chordDuration = 'bar',
    } = s;
    if (
        !Object.hasOwn(chordKeys, chordKey) ||
        !['1', '2', '3'].includes(chordLevel) ||
        !Object.hasOwn(progressions, progression) ||
        !['cycle', 'random'].includes(chordOrder) ||
        !Object.hasOwn(chordStyles, s.chordStyle ?? 'together') ||
        !['bar', 'two', 'beat'].includes(chordDuration) ||
        !Array.isArray(customChords) ||
        !customChords.length ||
        !customChords.every((symbol) => chordNames.includes(symbol))
    )
        return null;
    return chordSet(s.chordChoice, chordKey, chordLevel, progression, customChords);
}

/** The last chord may be shorter than its grid interval, e.g. two-beat chords in 3/4 time. */
function validChordBars(bars, meter, setting, allowed) {
    const duration = chordLength(setting, meter),
        count = Math.ceil(meter / duration);
    return bars.every((bar, index) => {
        return (
            bar?.number === index &&
            Array.isArray(bar.notes) &&
            bar.notes.length === count &&
            bar.notes.every(
                (note, i) =>
                    note?.i === index * count + i &&
                    note.local === i * duration &&
                    note.d === Math.min(duration, meter - note.local) &&
                    !note.rest &&
                    allowed.includes(note.chord)
            )
        );
    });
}

function validSavedPitch(p, s, isGuitar, isPianoMix) {
    if (!isGuitar)
        return !isPianoMix || (Number.isInteger(p.d) && [-1, 0, 1].includes(p.a) && p.m === midi(p.d) + p.a);
    return (
        p.m === midi(p.d) + p.a &&
        positionsFor(p.m, s.minFret, s.maxFret).some((pos) => pos.string === p.string && pos.fret === p.fret)
    );
}

function validMixedBars(item, allowed, validPosition) {
    const s = item.settings;
    const isPianoMix = s.pianoPractice === 'mixed';
    if (
        !['10', '25', '50', '75', '100'].includes(s.mixFrequency) ||
        !['1', '2', '3', '4'].includes(s.mixCount ?? '1') ||
        Number(s.mixCount ?? 1) > s.meter ||
        (!isPianoMix &&
            (!Object.hasOwn(strumStyles, s.mixStrum ?? 'together') || typeof s.mixDiagrams !== 'boolean')) ||
        !['start', 'end', 'random'].includes(s.mixPlacement) ||
        !['rhythm', '1', '2', 'bar'].includes(s.mixLength)
    )
        return false;
    let next = 0;
    return item.bars.every((bar, index) => {
        if (bar?.number !== index || !Array.isArray(bar.notes)) return false;
        let local = 0;
        for (const note of bar.notes) {
            if (note?.i !== next++ || note.local !== local || ![0.25, 0.5, 1, 2, 3, 4].includes(note.d))
                return false;
            local += note.d;
            if (note.chord) {
                if (!allowed.includes(note.chord) || note.rest || note.tieFrom || note.tieTo) return false;
            } else if (note.rest) {
                if (note.d !== s.meter) return false;
            } else if (!note.p || !validPosition(note.p) || note.pitches || note.mixed) return false;
        }
        return local === s.meter;
    });
}

function validMelodyBars(item, validPosition) {
    const s = item.settings;
    return item.bars.every(
        (bar, index) =>
            bar &&
            bar.number === index &&
            Array.isArray(bar.notes) &&
            bar.notes.length > 0 &&
            bar.notes.every(
                (note) =>
                    note &&
                    !note.chord &&
                    !note.pitches &&
                    Number.isFinite(note.i) &&
                    Number.isFinite(note.d) &&
                    Number.isFinite(note.local) &&
                    note.local >= 0 &&
                    note.local < s.meter &&
                    (note.rest === true ||
                        (note.p &&
                            Number.isFinite(note.p.d) &&
                            Number.isFinite(note.p.m) &&
                            Number.isFinite(note.p.a) &&
                            validPosition(note.p)))
            )
    );
}
function remapSlurEndpoints(notes, indices) {
    for (const note of notes) {
        note.slurEnd = indices.get(note.slurEnd) ?? null;
    }
}
export { presets, validSavedSection, remapSlurEndpoints };
