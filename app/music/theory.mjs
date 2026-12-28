// Written pitches use a diatonic index d (C4 = 28), a semitone alteration a and written MIDI m.
// Guitar tuning is sounding MIDI. Convert octaves only at the fretboard and playback boundaries.

const letters = 'CDEFGAB',
    semi = [0, 2, 4, 5, 7, 9, 11],
    sh = 'FCGDAEB',
    fl = 'BEADGCF',
    sigs = {
        C: 0,
        G: 1,
        D: 2,
        A: 3,
        E: 4,
        B: 5,
        'F#': 6,
        'C#': 7,
        F: -1,
        Bb: -2,
        Eb: -3,
        Ab: -4,
        Db: -5,
        Gb: -6,
        Cb: -7,
        Chromatic: 0,
    };
const guitarNames = {
    acoustic: 'Acoustic guitar',
    classical: 'Classical guitar',
    electric: 'Electric guitar (clean)',
};
const pianoRoots = {
    major: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'],
    minor: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'],
};
const triads = Object.entries(pianoRoots).flatMap(([quality, roots]) =>
    roots.map((root, pc) => ({ symbol: root + (quality === 'minor' ? 'm' : ''), root, pc, quality }))
);
const pianoSet = (choice) => triads.filter((t) => choice === 'all' || choice === t.quality || choice === t.symbol);
const tuning = [64, 59, 55, 50, 45, 40]; // Sounding MIDI, string 1 through 6.
const fretOptions = Array.from({ length: 20 }, (_, i) => i);
// Shapes run from low E to high E. The second row assigns fingers 1–4.
const chordLibrary = {
    C: ['x32010', '032010'],
    G: ['320003', '210003'],
    D: ['xx0232', '000132'],
    A: ['x02220', '001230'],
    E: ['022100', '023100'],
    Am: ['x02210', '002310'],
    Em: ['022000', '023000'],
    Dm: ['xx0231', '000231'],
    C7: ['x32310', '032410'],
    G7: ['320001', '320001'],
    D7: ['xx0212', '000213'],
    A7: ['x02020', '002030'],
    E7: ['020100', '020100'],
    B7: ['x21202', '021304'],
    Am7: ['x02010', '002010'],
    Em7: ['020000', '020000'],
    Dm7: ['xx0211', '000211'],
};
const chordNames = Object.keys(chordLibrary);
const strumStyles = {
    together: 'All strings together',
    whole: 'Strum · whole notes',
    half: 'Strum · half notes',
    down: 'Strum · quarter notes',
    alternate: 'Strum · eighth notes',
    sixteenth: 'Strum · sixteenth notes',
};
const chordStyles = {
    ...strumStyles,
    folk: 'Strum · syncopated',
    rising: 'Arpeggio · low to high',
    falling: 'Arpeggio · high to low',
    bounce: 'Arpeggio · up and back',
};
// Strums follow the measure, picking starts on each new chord.
function chordSteps(e, style) {
    const strings = e.pitches;
    const pattern = {
        whole: 'D-------',
        half: 'D---',
        down: 'D-',
        alternate: 'DU',
        sixteenth: 'DU',
        folk: 'D-DU-UDU',
    }[style];
    const subdivisions = patternSlots(style);
    const steps = [];
    for (let slot = 0; slot < e.d * subdivisions; slot++) {
        const at = slot / subdivisions;
        if (pattern) {
            // Regular strums start with the chord. Syncopation follows the measure.
            const offset = style === 'folk' ? e.local * subdivisions : 0;
            let action = pattern[(offset + slot) % pattern.length];
            if (!slot && action === '-') action = 'D';
            const pitches = action === '-' ? [] : action === 'U' ? [...strings].reverse() : strings;
            steps.push({ at, action, pitches });
        } else {
            const last = strings.length - 1;
            const index =
                style === 'bounce'
                    ? last - Math.abs((slot % (2 * last)) - last)
                    : style === 'falling'
                      ? last - (slot % strings.length)
                      : slot % strings.length;
            const pitch = strings[index];
            steps.push({ at, action: String(pitch.string), pitches: [pitch] });
        }
    }
    return steps;
}
function patternSlots(style) {
    return style === 'sixteenth' ? 4 : 2;
}
// Each row adds to the previous level. Only use shapes in the open chord library.
const chordKeys = {
    C: [
        ['C', 'G', 'Am'],
        ['Em', 'Dm'],
        ['G7', 'Am7', 'Dm7', 'Em7'],
    ],
    G: [
        ['G', 'C', 'D'],
        ['Em', 'Am'],
        ['D7', 'Em7', 'Am7'],
    ],
    D: [['D', 'G', 'A'], ['Em'], ['A7', 'Em7']],
    Am: [
        ['Am', 'C', 'G'],
        ['Dm', 'Em'],
        ['Am7', 'Dm7', 'Em7', 'G7'],
    ],
    Em: [
        ['Em', 'G', 'D'],
        ['Am', 'C'],
        ['Em7', 'Am7', 'D7'],
    ],
};
const progressions = {
    pop: ['G', 'D', 'Em', 'C'],
    classic: ['G', 'Em', 'C', 'D'],
    three: ['D', 'G', 'A', 'D'],
    cadence: ['Dm7', 'G7', 'C', 'C'],
    minor: ['Am', 'Dm', 'Em', 'Am'],
    blues: ['A7', 'A7', 'A7', 'A7', 'D7', 'D7', 'A7', 'A7', 'E7', 'D7', 'A7', 'E7'],
};
const defaultChords = ['G', 'C', 'D', 'Em'];
const chordModes = ['all', 'key', 'custom', 'progression', ...chordNames];
const chordLength = (value, meter) => (value === 'beat' ? 1 : value === 'two' ? 2 : meter);
function chordSet(choice, key, level, progression, custom) {
    if (choice === 'key') return chordKeys[key].slice(0, Number(level)).flat();
    if (choice === 'progression') return progressions[progression];
    if (choice === 'custom') return custom.length ? custom : defaultChords;
    return choice === 'all' ? chordNames : [choice];
}
function chordPitches(symbol) {
    const [frets, fingers] = chordLibrary[symbol];
    const pitches = [];
    for (let i = 0; i < 6; i++) {
        if (frets[i] === 'x') continue;
        const string = 6 - i,
            fret = Number(frets[i]);
        pitches.push({ string, fret, finger: Number(fingers[i]), m: tuning[string - 1] + fret + 12 });
    }
    return pitches;
}
const minorKeys = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
function positionsFor(written, min, max) {
    const positions = [];
    for (const [index, open] of tuning.entries()) {
        const fret = written - 12 - open;
        if (fret >= min && fret <= max) positions.push({ string: index + 1, fret });
    }
    return positions;
}
const midi = (d) => (Math.floor(d / 7) + 1) * 12 + semi[d % 7],
    sym = (a) => (a === 1 ? '♯' : a === -1 ? '♭' : '♮');
function keyAcc(d, key) {
    const k = sigs[key],
        l = letters[d % 7];
    return k > 0 && sh.slice(0, k).includes(l) ? 1 : k < 0 && fl.slice(0, -k).includes(l) ? -1 : 0;
}

/** Pass a fresh accidental map per measure. With hidden signatures the baseline is natural. */
function accidentalFor(d, a, accidentals, key, ghostKey) {
    const before = accidentals.get(d) ?? (ghostKey ? 0 : keyAcc(d, key));
    accidentals.set(d, a);
    return a === before ? '' : sym(a);
}

function scaleRoot(key, scale) {
    return scale === 'minor' ? minorKeys[sigs[key] + 7] : key;
}
function inScale(d, key, scale) {
    if (!['major', 'minor'].includes(scale) || key === 'Chromatic') return true;
    const degree = (d - letters.indexOf(scaleRoot(key, scale)[0]) + 7) % 7;
    return (scale === 'minor' ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5]).includes(degree);
}

function fretCeiling(min, max, fingering) {
    return fingering === 'position' ? Math.min(max, min + 4) : max;
}

export {
    letters,
    semi,
    sh,
    fl,
    sigs,
    guitarNames,
    triads,
    pianoSet,
    fretOptions,
    chordLibrary,
    chordNames,
    strumStyles,
    chordStyles,
    chordSteps,
    patternSlots,
    chordKeys,
    progressions,
    defaultChords,
    chordModes,
    chordLength,
    chordSet,
    chordPitches,
    minorKeys,
    positionsFor,
    midi,
    sym,
    keyAcc,
    accidentalFor,
    scaleRoot,
    inScale,
    fretCeiling,
};
