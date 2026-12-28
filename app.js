'use strict';
/*
 * ScaleFlow keeps one active score. Generated exercises grow on demand, while songs
 * and saved passages supply a fixed set of bars. Both use the same event objects
 * for notation, highlighting and audio, so edits to one view can affect the others.
 *
 * Score positions are measured in beats. Playback converts them to audio seconds,
 * and layout converts them to screen coordinates. A display change must preserve
 * the musical position even when the number of bars per system changes.
 */
(() => {
    const $ = (id) => document.getElementById(id),
        app = $('app'),
        drawer = $('drawer'),
        paper = $('paper'),
        stage = $('stage'),
        svg = $('score');
    const appVersion = app.dataset.version;
    $('guideVersion').textContent = 'version ' + appVersion;
    if (navigator.standalone) app.classList.add('ios-standalone');
    const v = (id) => $(id).value,
        n = (id) => Number(v(id)),
        c = (id) => $(id).checked;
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
    const tr = [
            [28, 35],
            [28, 42],
            [35, 42],
            [42, 49],
            [28, 49],
            [26, 40],
            [30, 40],
            [30, 44],
            [26, 44],
            [28, 45],
        ],
        br = [
            [14, 21],
            [16, 23],
            [16, 30],
            [18, 25],
            [18, 32],
            [21, 28],
            [21, 35],
            [13, 28],
            [13, 32],
            [14, 28],
            [10, 24],
            [7, 21],
        ];
    const guitarNames = {
        acoustic: 'Acoustic guitar',
        classical: 'Classical guitar',
        electric: 'Electric guitar (clean)',
    };
    const guitar = () => Object.hasOwn(guitarNames, v('inst'));
    const pianoChords = () => v('inst') === 'piano' && v('pianoPractice') === 'chords';
    const pianoMixed = () => v('inst') === 'piano' && v('pianoPractice') === 'mixed';
    const pianoRoots = {
        major: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'],
        minor: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'],
    };
    const triads = Object.entries(pianoRoots).flatMap(([quality, roots]) =>
        roots.map((root, pc) => ({ symbol: root + (quality === 'minor' ? 'm' : ''), root, pc, quality }))
    );
    const pianoSet = (choice) =>
        triads.filter((t) => choice === 'all' || choice === t.quality || choice === t.symbol);
    function pianoEvent(symbol, measure, local, d, accidentals) {
        const { root, pc, quality } = triads.find((t) => t.symbol === symbol);
        const bass = v('clef') === 'bass' || (v('clef') === 'grand' && pc >= 7);
        const octave = bass ? (pc >= 7 ? 2 : 3) : 4;
        const first = octave * 7 + letters.indexOf(root[0]);
        // Spell the third and fifth by letter, including flats in minor triads.
        const pitches = [0, quality === 'minor' ? 3 : 4, 7].map((interval, i) => {
            const d = first + i * 2,
                m = (octave + 1) * 12 + pc + interval;
            const a = m - midi(d);
            if (pianoMixed()) return { d, m, a, accidental: writtenAccidental(d, a, accidentals) };
            const before = accidentals.get(d) ?? 0;
            accidentals.set(d, a);
            return { d, m, a, accidental: before === a ? '' : sym(a) };
        });
        return {
            i: events.length,
            chord: symbol,
            piano: true,
            mixed: pianoMixed(),
            bass,
            pitches,
            d,
            b: measure * M + local,
            local,
            measure,
            slurEnd: null,
        };
    }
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
    function chordOptions() {
        return {
            chordKey: v('chordKey'),
            chordLevel: v('chordLevel'),
            progression: v('progression'),
            chordOrder: v('chordOrder'),
            chordDuration: v('chordDuration'),
            chordStyle: v('chordStyle'),
            customChords: chordNames.filter((symbol) => c('useChord' + symbol)),
        };
    }
    function selectedChords() {
        const options = chordOptions();
        return chordSet(
            v('chordChoice'),
            options.chordKey,
            options.chordLevel,
            options.progression,
            options.customChords
        );
    }
    const chordQueue = [];
    function nextChord(index = events.length, previous = events.at(-1)?.chord) {
        const piano = pianoChords() || pianoMixed();
        const choice = v(piano ? 'pianoChoice' : 'chordChoice');
        const set = piano ? pianoSet(choice).map((t) => t.symbol) : selectedChords();
        if (choice === 'progression' || v(piano ? 'pianoOrder' : 'chordOrder') !== 'random' || set.length === 1)
            return set[index % set.length];
        if (!chordQueue.length) {
            chordQueue.push(...set);
            for (let i = chordQueue.length - 1; i > 0; i--) {
                const j = rand(i + 1);
                [chordQueue[i], chordQueue[j]] = [chordQueue[j], chordQueue[i]];
            }
            const last = chordQueue.length - 1;
            if (chordQueue[last] === previous)
                [chordQueue[0], chordQueue[last]] = [chordQueue[last], chordQueue[0]];
        }
        return chordQueue.pop();
    }
    const chordPractice = () => guitar() && v('guitarPractice') === 'chords';
    const mixedPractice = () => pianoMixed() || (guitar() && v('guitarPractice') === 'mixed');
    let mixedChordIndex = 0,
        lastMixedChord = null,
        melodyStarted = false;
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
    function chordEvent(chord, measure, local, d) {
        return {
            i: events.length,
            chord,
            pitches: chordPitches(chord),
            d,
            b: measure * M + local,
            local,
            measure,
            slurEnd: null,
        };
    }
    function mixedChord(symbol, measure, local, d, accidentals) {
        const e = chordEvent(symbol, measure, local, d);
        e.mixed = true;
        for (const p of e.pitches) {
            // Open chord shapes use sharps except for the minor seventh of C7.
            const pc = p.m % 12;
            p.a = semi.includes(pc) ? 0 : symbol === 'C7' ? -1 : 1;
            p.d = (Math.floor(p.m / 12) - 1) * 7 + semi.indexOf(pc - p.a);
            p.accidental = writtenAccidental(p.d, p.a, accidentals);
        }
        return e;
    }
    const minorKeys = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
    const isPentatonic = () =>
        guitar() && !chordPractice() && v('key') !== 'Chromatic' && ['major', 'minor'].includes(v('guitarScale'));
    const scaleRoot = () => (v('guitarScale') === 'minor' ? minorKeys[sigs[v('key')] + 7] : v('key'));
    const fretCeiling = () =>
        v('fingering') === 'position' ? Math.min(n('maxFret'), n('minFret') + 4) : n('maxFret');
    function inScale(d) {
        if (!isPentatonic()) return true;
        const degree = (d - letters.indexOf(scaleRoot()[0]) + 7) % 7;
        return (v('guitarScale') === 'minor' ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5]).includes(degree);
    }
    const positionCursor = new Map();
    function positionsFor(written, min, max) {
        const positions = [];
        for (const [index, open] of tuning.entries()) {
            const fret = written - 12 - open;
            if (fret >= min && fret <= max) positions.push({ string: index + 1, fret });
        }
        return positions;
    }
    function nextPosition(written) {
        const positions = positionsFor(written, n('minFret'), fretCeiling());
        if (v('fingering') !== 'full') return positions[0];
        // Vary the first pass, then cover every position before repeating one.
        const index = positionCursor.get(written) ?? rand(positions.length);
        positionCursor.set(written, (index + 1) % positions.length);
        return positions[index];
    }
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
    const opts = (arr, selected) =>
        arr
            .map((q) => {
                const [a, b] = Array.isArray(q) ? q : [q, q];
                return `<option value='${a}'${String(a) === String(selected) ? ' selected' : ''}>${b}</option>`;
            })
            .join('');
    const select = (id, label, arr, def) =>
        `<div><label for='${id}'>${label}</label><select id='${id}'>${opts(arr, def)}</select></div>`;
    const check = (id, label, on = false) =>
        `<label class='check'><input type='checkbox' id='${id}'${on ? ' checked' : ''}> ${label}</label>`;
    const slider = (id, label, min, max, step, val, txt) =>
        `<div><div class='sliderLabel'><label for='${id}'>${label}</label><strong id='${id}val'>${txt}</strong></div><input type='range' id='${id}' min='${min}' max='${max}' step='${step}' value='${val}'></div>`;
    const button = (id, label) => `<button type='button' id='${id}'>${label}</button>`,
        grid = (...children) => `<div class='grid2'>${children.join('')}</div>`;
    const zoomControl = `<div class="zoomControl">
        <label class="check"><input type="checkbox" id="zoom" aria-describedby="fitHint"> Larger notation</label>
        <button type="button" id="zoomHelp" aria-label="About larger notation" aria-describedby="fitHint" aria-controls="fitHint" aria-expanded="false">?</button>
    </div>`;
    const zoomHint =
        '<div id="fitHint" role="tooltip" hidden>Enlarges the music when space allows. In Page mode, fewer measures per system or fewer systems per page may appear so the whole page fits. Your saved counts stay the same.</div>';
    const settingsLevels = ['Beginner', 'Intermediate', 'Expert'];
    const hintsByLevel = { Beginner: true, Intermediate: false, Expert: false };
    let settingsLevel = 'Beginner';
    const setup =
        '<div class="settingSection fields setupFields">' +
        '<div><div id="levelLabel">Settings level</div><div id="settingsLevels" role="group" aria-labelledby="levelLabel">' +
        settingsLevels.map((level) => `<button type="button" data-level="${level}">${level}</button>`).join('') +
        '</div></div>' +
        select(
            'inst',
            'Instrument',
            [...Object.entries(presets).map(([k, p]) => [k, p[0]]), ['custom', 'Custom']],
            'piano'
        ) +
        select(
            'musicSource',
            'Music source',
            [
                ['generated', 'Generated exercises'],
                ['library', 'Song library'],
                ['saved', 'Saved passages'],
            ],
            'generated'
        ) +
        '<div class="fieldGroup" id="libraryFields" hidden>' +
        select(
            'songId',
            'Song',
            songBook.map((song) => [song.id, song.title]),
            songBook[0].id
        ) +
        select(
            'songKey',
            'Written key',
            [
                ['C', 'C major'],
                ['D', 'D major'],
                ['Eb', 'E♭ major'],
                ['F', 'F major'],
                ['G', 'G major'],
                ['A', 'A major'],
                ['Bb', 'B♭ major'],
            ],
            songBook[0].key
        ) +
        '<p id="songInfo"></p><p><a href="https://www.gutenberg.org/ebooks/61009" target="_blank" rel="noopener">Our Old Nursery Rhymes</a> · Alfred Moffat, 1911 · Public domain</p></div>' +
        '<div id="pianoSettings" hidden>' +
        select(
            'pianoPractice',
            'Practice mode',
            [
                ['notes', 'Single notes'],
                ['mixed', 'Mixed notes and chords'],
                ['chords', 'Chords'],
            ],
            'notes'
        ) +
        '</div>' +
        '<div id="guitarSettings" hidden>' +
        select(
            'guitarPractice',
            'Practice mode',
            [
                ['notes', 'Single notes'],
                ['mixed', 'Mixed notes and chords'],
                ['chords', 'Chords'],
            ],
            'notes'
        ) +
        '</div>' +
        select(
            'clef',
            'Clef',
            [
                ['treble', '𝄞 Treble'],
                ['bass', '𝄢 Bass'],
                ['grand', 'Grand staff (treble and bass)'],
            ],
            'treble'
        ) +
        select(
            'notation',
            'Guitar notation',
            [
                ['both', 'TAB with standard notation'],
                ['standard', 'Standard'],
                ['tab', 'TAB only'],
            ],
            'both'
        ) +
        '</div>';
    const groups = [
        [
            'Melody',
            select(
                'guitarScale',
                'Guitar scale',
                [
                    ['normal', 'Key as selected'],
                    ['major', 'Major pentatonic'],
                    ['minor', 'Minor pentatonic'],
                ],
                'normal'
            ) +
                select(
                    'key',
                    'Key',
                    Object.keys(sigs).map((k) => [
                        k,
                        k === 'Chromatic' ? k : k.replace('#', '♯').replace('b', '♭') + ' major',
                    ]),
                    'C'
                ) +
                '<p id="sig"></p>' +
                select(
                    'pattern',
                    'Practice pattern',
                    [
                        ['walk', 'Random ascending / descending steps'],
                        ['scale', 'Continuous up and down'],
                        ['random', 'Random notes and intervals'],
                        ['up', 'Ascending scales'],
                        ['down', 'Descending scales'],
                    ],
                    'walk'
                ) +
                '<div id="melodyRange" class="fieldGroup"><h4>Note range</h4>' +
                `<input type='hidden' id='range' value='28,35'><div><div class='sliderLabel'><label for='lowerRange'>Lower note</label><strong id='lowerRangeval'>C4</strong></div><div class='rangeBubble'><output id='lowerRangebubble'>C4</output><input type='range' id='lowerRange' min='26' max='49' step='1' value='28'></div></div><div><div class='sliderLabel'><label for='upperRange'>Upper note</label><strong id='upperRangeval'>C5</strong></div><div class='rangeBubble'><output id='upperRangebubble'>C5</output><input type='range' id='upperRange' min='26' max='49' step='1' value='35'></div></div>` +
                '</div>' +
                '<div id="guitarOptions" class="fieldGroup"><h4>Fret range</h4>' +
                grid(
                    select('minFret', 'Minimum fret', fretOptions, 0),
                    select('maxFret', 'Maximum fret', fretOptions, 4)
                ) +
                select(
                    'fingering',
                    'Fingering',
                    [
                        ['position', 'Position-based'],
                        ['full', 'Full fretboard'],
                        ['lowest', 'Lowest fret'],
                    ],
                    'full'
                ) +
                '<p class="settingHint" id="fingeringHint"></p><p id="guitarRange"></p></div>' +
                '<div id="outsideKey" class="fieldGroup"><h4>Accidentals</h4>' +
                check('accidentals', 'Include accidentals outside the key') +
                slider('chance', 'Accidental frequency', 5, 40, 5, 15, '15%') +
                '</div>',
        ],
        [
            'Chords',
            '<h4>Choose chords</h4><div id="pianoChordSettings" class="fieldGroup">' +
                select(
                    'pianoChoice',
                    'Chord exercise',
                    [
                        ['all', 'All 24 triads'],
                        ['major', 'Major triads'],
                        ['minor', 'Minor triads'],
                        ...triads.map((t) => [t.symbol, t.root + ' ' + t.quality]),
                    ],
                    'all'
                ) +
                select(
                    'pianoOrder',
                    'Order',
                    [
                        ['cycle', 'In order'],
                        ['random', 'Shuffle without repeats'],
                    ],
                    'cycle'
                ) +
                '<p id="pianoPreview"></p></div>' +
                '<div id="chordSettings" class="fieldGroup">' +
                select(
                    'chordChoice',
                    'Chord exercise',
                    [
                        ['all', 'All 17 chords'],
                        ['key', 'By key'],
                        ['custom', 'Choose chords'],
                        ['progression', 'Progression'],
                        ...chordNames,
                    ],
                    'all'
                ) +
                select(
                    'chordKey',
                    'Chord key',
                    [
                        ['G', 'G major'],
                        ['C', 'C major'],
                        ['D', 'D major'],
                        ['Am', 'A minor'],
                        ['Em', 'E minor'],
                    ],
                    'G'
                ) +
                select(
                    'chordLevel',
                    'Difficulty',
                    [
                        [1, 'Beginner · three chords'],
                        [2, 'Intermediate · major and minor'],
                        [3, 'Advanced · add sevenths'],
                    ],
                    1
                ) +
                select(
                    'progression',
                    'Progression',
                    [
                        ['pop', 'G – D – Em – C'],
                        ['classic', 'G – Em – C – D'],
                        ['three', 'D – G – A – D'],
                        ['cadence', 'Dm7 – G7 – C – C'],
                        ['minor', 'Am – Dm – Em – Am'],
                        ['blues', '12-bar blues in A'],
                    ],
                    'pop'
                ) +
                '<fieldset id="customChords"><legend>Choose at least one chord</legend>' +
                chordNames
                    .map((symbol) => check('useChord' + symbol, symbol, defaultChords.includes(symbol)))
                    .join('') +
                '</fieldset>' +
                select(
                    'chordOrder',
                    'Order',
                    [
                        ['cycle', 'In order'],
                        ['random', 'Shuffle without repeats'],
                    ],
                    'cycle'
                ) +
                '<p id="chordPreview"></p></div>' +
                '<h4 id="whenToChange" tabindex="-1">When to change</h4>' +
                select(
                    'pianoDuration',
                    'Change chords',
                    [
                        ['bar', 'Every measure'],
                        ['two', 'Every two beats'],
                        ['beat', 'Every beat'],
                    ],
                    'bar'
                ) +
                select(
                    'chordDuration',
                    'Change chords',
                    [
                        ['bar', 'Every measure'],
                        ['two', 'Every two beats'],
                        ['beat', 'Every beat'],
                    ],
                    'bar'
                ) +
                '<div id="mixedSettings" class="fieldGroup">' +
                select(
                    'mixFrequency',
                    'Measures with chords',
                    [
                        [10, '10%'],
                        [25, '25%'],
                        [50, '50%'],
                        [75, '75%'],
                        [100, 'Every measure'],
                    ],
                    50
                ) +
                select(
                    'mixCount',
                    'Chords per selected measure',
                    [
                        [1, '1'],
                        [2, '2'],
                        [3, '3'],
                        [4, '4'],
                    ],
                    1
                ) +
                select(
                    'mixPlacement',
                    'Placement',
                    [
                        ['end', 'End of measure'],
                        ['start', 'Start of measure'],
                        ['random', 'Random'],
                    ],
                    'end'
                ) +
                select(
                    'mixLength',
                    'Duration',
                    [
                        ['rhythm', 'Follow rhythm'],
                        ['1', 'One beat'],
                        ['2', 'Two beats'],
                        ['bar', 'Whole measure'],
                    ],
                    'rhythm'
                ) +
                '<p class="settingHint" id="mixedLevelHint">Choose Intermediate to set how often chords appear.</p><p id="mixAdjustment" role="status"></p><p id="mixPreview" aria-live="polite"></p></div>' +
                '<div id="guitarMixOptions" class="fieldGroup"><h4>How to play</h4>' +
                select('chordStyle', 'Playing pattern', Object.entries(chordStyles), 'together') +
                select('mixStrum', 'Chord playback', Object.entries(strumStyles), 'together') +
                check('mixDiagrams', 'Show chord diagrams') +
                '<p class="settingHint" id="patternHelp"></p></div>',
        ],
        [
            'Rhythm',
            select(
                'meter',
                'Time signature',
                [
                    [4, '4/4'],
                    [3, '3/4'],
                    [2, '2/4'],
                ],
                4
            ) +
                '<p id="rhythmmsg"></p>' +
                button('chordTiming', 'Chords → When to change') +
                '<div id="noteRhythm" class="fieldGroup"><h4>Note lengths</h4>' +
                grid(
                    ...[
                        [4, '𝅝 Whole', 1],
                        [2, '𝅗𝅥 Half', 1],
                        [1, '♩ Quarter', 1],
                        [0.5, '♪ Eighth', 0],
                        [0.25, '𝅘𝅥𝅯 Sixteenth', 0],
                    ].map(
                        ([d, l, on]) =>
                            `<label class='check'><input type='checkbox' data-d='${d}'${on ? ' checked' : ''}> ${l}</label>`
                    )
                ) +
                grid(button('quarter', 'Quarter only'), button('all', 'Select all')) +
                select(
                    'restChance',
                    'Whole-bar rests',
                    [
                        [0, 'Off'],
                        [10, '10% of measures'],
                        [20, '20% of measures'],
                        [25, '25% of measures'],
                        [50, '50% of measures'],
                    ],
                    0
                ) +
                '<div id="articulation" class="fieldGroup"><h4>Articulation</h4>' +
                grid(
                    check('ties', 'Ties', true),
                    check('slurs', 'Legato slurs'),
                    check('tenuto', 'Tenuto marks')
                ) +
                '</div></div>',
        ],
        [
            'Layout',
            select(
                'mode',
                'Display mode',
                [
                    ['page', 'Page mode'],
                    ['vertical', 'Continuous'],
                    ['shuffle', 'Vertical Shuffle'],
                    ['scroll', 'Horizontal scroll mode'],
                ],
                'page'
            ) +
                '<div id="pageCounts">' +
                grid(
                    select('barsper', 'Measures / system', [2, 3, 4], 2),
                    select('systems', 'Systems / page', [2, 3, 4, 5, ['fill', 'Fill available height']], 3)
                ) +
                '</div>' +
                zoomControl +
                zoomHint +
                '<div id="spacingSettings" class="fieldGroup"><h4>Spacing</h4>' +
                select(
                    'spacing',
                    'Measure spacing',
                    [
                        ['traditional', 'Traditional'],
                        ['equal', 'Equal measures'],
                        ['proportional', 'Proportional'],
                    ],
                    'proportional'
                ) +
                slider('scrollSpacing', 'Horizontal spacing', 30, 160, 5, 100, '100%') +
                '</div>' +
                '<div id="shuffleSettings" class="fieldGroup"><h4>Scrolling</h4>' +
                check('smartScroll', 'Intelligent scroll') +
                slider('shuffleDuration', 'Vertical Shuffle time', 2, 15, 0.5, 5, '5.0 sec') +
                button('shufflePreview', '▶ Preview shuffle') +
                '</div>',
        ],
        [
            'Notation',
            select(
                'theme',
                'Theme',
                [
                    ['classic', 'Classic'],
                    ['grayscale', 'Grayscale'],
                ],
                'classic'
            ) +
                '<h4 id="scoreHeading">On the score</h4>' +
                grid(check('bars', 'Barlines', true), check('numbers', 'Measure numbers', true)) +
                check('beams', 'Beam short notes', true) +
                check('ghostKey', 'Ghost key signature') +
                check('largeHighlight', 'Enlarge highlighted notes') +
                '<h4 id="labelsHeading">Labels</h4>' +
                select(
                    'scoreLabels',
                    'Below the staff',
                    [
                        ['none', 'Off'],
                        ['names', 'Note names'],
                        ['counts', 'Rhythm counts'],
                    ],
                    'none'
                ) +
                select(
                    'format',
                    'Name format',
                    [
                        ['octave', 'C4, F♯4, A♭4'],
                        ['pitch', 'C, F♯, A♭'],
                    ],
                    'octave'
                ),
        ],
        [
            'Sound',
            '<h4>Playback</h4>' +
                select(
                    'audio',
                    'Audio mode',
                    [
                        ['along', 'Play along'],
                        ['demand', 'On demand'],
                        ['silent', 'Silent'],
                    ],
                    'along'
                ) +
                slider('vol', 'Volume', 0, 100, 1, 75, '75%') +
                '<div id="soundSettings" class="fieldGroup">' +
                button('hear', '♪ Hear next') +
                '<h4 id="instrumentHeading">Instrument sound</h4>' +
                select(
                    'source',
                    'Sound source',
                    [
                        ['synth', 'Synthesized'],
                        ['sample', 'Sampled instrument'],
                    ],
                    'sample'
                ) +
                select(
                    'tone',
                    'Synthesized sound',
                    [
                        ['flute', 'Flute-like'],
                        ['brass', 'Trombone-like'],
                        ['piano', 'Piano-like'],
                        ['pure', 'Pure tone'],
                    ],
                    'pure'
                ) +
                select(
                    'pianoPedal',
                    'Damper pedal',
                    [
                        ['sustain', 'Down (sustain)'],
                        ['cutoff', 'Up (cut off at note end)'],
                    ],
                    'sustain'
                ) +
                select(
                    'trans',
                    'Reference pitch',
                    [
                        [0, 'Concert pitch / as written'],
                        [-2, 'B♭ instrument (−2)'],
                        [-9, 'E♭ alto sax (−9)'],
                        [-14, 'B♭ tenor sax (−14)'],
                        [-7, 'F horn (−7)'],
                        [12, 'Piccolo (+12)'],
                        [-12, 'Octave lower'],
                    ],
                    0
                ) +
                '<p class="settingHint" id="guitarAudio">Sampled guitars use steel strings, nylon strings or clean electric guitar. Synthesized guitars use a plucked tone.</p></div>' +
                '<h4>Keeping time</h4>' +
                select(
                    'countInMode',
                    'Count-in',
                    [
                        ['sound', 'Sound only'],
                        ['visual', 'Visible countdown only'],
                        ['both', 'Sound and visible countdown'],
                    ],
                    'both'
                ) +
                grid(check('metro', 'Metronome'), check('accent', 'Accent first beat', true)) +
                '<details id="syncSettings" open><summary>Audio sync<span class="chevron" aria-hidden="true"></span></summary><div class="fields"><p class="settingHint">Adjust timing if Bluetooth audio lags behind the highlighted note.</p>' +
                slider('sync', 'Timing adjustment', -300, 300, 5, -125, '−125 ms') +
                grid(button('earlier', '−5 ms'), button('later', '+5 ms')) +
                button('zero', 'Zero') +
                '</div></details>',
        ],
    ];
    $('fields').innerHTML =
        setup +
        groups
            .map(
                ([title, html]) => `
        <section class="settingSection" id="settings${title}">
            <h3><button type="button" class="sectionHeader" id="section${title}" aria-expanded="true" aria-controls="group${title}">
                <span>${title}<small id="summary${title}"></small></span><span class="chevron" aria-hidden="true"></span>
            </button></h3>
            <div id="group${title}" class="fields" role="region" aria-labelledby="section${title}">${html}</div>
        </section>`
            )
            .join('') +
        '<div class="fields sessionFields"><button type="button" id="moreSettings"></button><p>A new session replaces the exercise and clears repeat selections.</p>' +
        button('reset', '↻ Start New Session') +
        '</div>';
    // Keep hints inside the same containers as their controls so instrument,
    // practice mode and settings level visibility also apply to the hints.
    function addSettingHint(container, message, level) {
        const hint = document.createElement('p');
        hint.className = 'settingHint';
        if (level) hint.dataset.minimum = level;
        hint.textContent = message;
        container.append(hint);
        return hint;
    }
    const controlHints = {
        inst: 'Choosing an instrument sets its clef, written range, reference pitch and sound. Choose Custom to set them yourself.',
        musicSource:
            'Generate an exercise, play a built-in melody or open a passage you saved. Songs repeat until you turn Repeat off.',
        songKey: 'Change the written key to transpose the melody. Changing songs restores the printed key.',
        pianoPractice:
            'Single notes follows a melody. Chords uses three-note shapes. Mixed alternates between the two.',
        guitarPractice:
            'Standard tuning runs from low E to high E (E A D G B E). The guitar sounds one octave below the written notes.',
        clef: 'On the grand staff, a melody moves between the two staves. Middle C and higher notes use treble, lower notes use bass.',
        notation:
            'TAB numbers tell you which fret to play. The top line is the high E string. A zero means play the open string.',
        key: 'The key sets the sharps or flats in your scale. Chromatic includes every half step in your range.',
        pattern: 'Practice scales for stepwise motion or try random notes and intervals for larger jumps.',
        guitarScale:
            'Pentatonic scales use five notes per octave. Try a minor pentatonic scale for a blues sound.',
        pianoChoice: 'Play all three notes together. The root is the lowest note of each triad.',
        chordChoice:
            'Choose from 17 open shapes. Read diagrams from low E on the left to high E on the right. Tap a diagram to hear it.',
        mixFrequency: 'At 50%, chords appear every other measure. At 25%, they appear every fourth measure.',
        mixPlacement: 'Start and End group the chords together. Random can put melody notes between chords.',
        mixLength:
            'Each chord lasts at least one beat. Follow rhythm uses the selected note lengths. Only durations that fit are available.',
        meter: 'The top number tells you how many beats to count per measure. In 3/4, count 1, 2, 3 and start again. Changing the rhythm generates new music.',
        restChance:
            'Keep counting through the silent measure. Vertical modes may add extra rests to give the score time to scroll.',
        spacing:
            'Traditional gives busy bars more room. Equal measures keeps bars the same width. Proportional uses space to show how long notes last.',
        scrollSpacing: 'Move left to fit more music on screen or right to spread the beats farther apart.',
        shuffleDuration:
            'Longer times move the score more slowly. Preview closes Settings so you can watch the movement without starting playback.',
        theme: 'Classic and Grayscale both highlight the current note in red.',
        scoreLabels:
            'Use Note names for pitches or Rhythm counts for beats. Count eighths as 1 & 2 & and sixteenths as 1 e & a. A dash joins beats held on one note.',
        audio: 'Play along sounds each note as you reach it. On demand lets you tap a note or use Hear next. Silent turns off reference notes.',
        vol: 'Set volume to zero to mute everything, including the count-in and metronome.',
        source: 'Sampled instruments use recordings. Synthesized instruments create tones electronically.',
        pianoPedal:
            'Down lets sampled piano notes ring beyond their written lengths. Up fades them at the end of each note.',
        trans: 'Reference pitch changes the sound without changing the written notes. A written C on a B♭ clarinet sounds like concert B♭.',
        countInMode:
            'Start and Resume give you one measure to count before playing. Choose clicks, a visible countdown or both.',
        sync: 'If the sound is late, move left. If it comes early, move right. Use the buttons for small adjustments. Zero removes the correction.',
    };
    for (const [id, message] of Object.entries(controlHints)) {
        addSettingHint($(id).parentElement, message);
    }
    addSettingHint(
        $('settingsLevels').parentElement,
        'Higher levels show more controls. Switching levels keeps your music and all hidden settings.'
    );
    addSettingHint($('melodyRange'), 'Set the lowest and highest written notes you can play comfortably.');
    addSettingHint(
        $('outsideKey'),
        'Accidentals add notes outside the key. Increase their frequency for more practice.'
    );
    addSettingHint(
        $('chordSettings'),
        '× means skip a string. ○ means play it open. Fingers 1 to 4 are index, middle, ring and little finger.'
    );
    addSettingHint(
        $('mixedSettings'),
        'Note and fret limits apply to the melody. Each new chord starts a fresh attack.'
    );
    const lengthsHint = addSettingHint(
        $('noteRhythm'),
        'A quarter note lasts one beat, a half note two and a whole note four. Two eighths or four sixteenths fit in one beat.'
    );
    $('noteRhythm').querySelector('.grid2').after(lengthsHint);
    addSettingHint(
        $('articulation'),
        'A tie joins two notes of the same pitch. Hold through both without playing the second one again.'
    );
    addSettingHint(
        $('articulation'),
        'A slur connects different pitches smoothly. A tenuto mark asks you to hold a note for its full value with gentle emphasis.',
        'Expert'
    );
    const modeHint = addSettingHint($('mode').parentElement, '');
    const countsHint = addSettingHint($('pageCounts'), '');
    $('smartScroll').parentElement.after(
        addSettingHint(
            $('shuffleSettings'),
            'Intelligent scroll uses sustained chords as well as whole notes and rests to move with the tempo.'
        )
    );
    $('beams').parentElement.after(
        addSettingHint(
            $('groupNotation'),
            'Beams group short notes by beat so you can see where each beat begins.',
            'Intermediate'
        )
    );
    $('ghostKey').parentElement.after(
        addSettingHint(
            $('groupNotation'),
            'Ghost key signature fades the key and writes its sharps or flats beside the notes.',
            'Expert'
        )
    );
    $('hear').after(
        addSettingHint(
            $('soundSettings'),
            'Hear next plays the upcoming note or chord without advancing the music.'
        )
    );
    $('metro')
        .closest('.grid2')
        .after(
            addSettingHint($('groupSound'), 'The metronome keeps clicking during playback, even through rests.')
        );
    addSettingHint(
        $('reset').parentElement,
        'Use Repeat to practice a difficult passage. A new session returns to measure 1 and keeps your settings and named passages.'
    );
    $('showHints').addEventListener('change', () => {
        hintsByLevel[settingsLevel] = $('showHints').checked;
        save();
    });

    // Level filtering is independent of instrument and exercise visibility.
    // Keep controls mounted so hidden values still apply to practice and saved music.
    function markSettingsLevel(level, controls, groups) {
        for (const id of controls) $(id).parentElement.dataset.minimum = level;
        for (const id of groups) $(id).dataset.minimum = level;
    }
    markSettingsLevel(
        'Intermediate',
        [
            'clef',
            'notation',
            'guitarScale',
            'pianoOrder',
            'chordOrder',
            'chordKey',
            'chordLevel',
            'progression',
            'mixFrequency',
            'mixCount',
            'quarter',
            'restChance',
            'bars',
            'beams',
            'format',
            'source',
            'countInMode',
            'accent',
        ],
        [
            'guitarOptions',
            'outsideKey',
            'guitarMixOptions',
            'articulation',
            'pageCounts',
            'scoreHeading',
            'labelsHeading',
            'instrumentHeading',
            'guitarAudio',
        ]
    );
    markSettingsLevel(
        'Expert',
        [
            'fingering',
            'chance',
            'mixPlacement',
            'mixLength',
            'slurs',
            'tenuto',
            'ghostKey',
            'largeHighlight',
            'tone',
            'pianoPedal',
            'trans',
        ],
        ['fingeringHint', 'customChords', 'spacingSettings', 'shuffleSettings', 'syncSettings']
    );
    document.querySelector('[data-d="0.25"]').parentElement.dataset.minimum = 'Intermediate';

    function updateChordChoices() {
        for (const option of $('chordChoice').options) {
            const advanced =
                option.value === 'custom'
                    ? settingsLevel !== 'Expert'
                    : ['key', 'progression'].includes(option.value) && settingsLevel === 'Beginner';
            option.hidden = advanced && !option.selected;
        }
    }
    function setSettingsLevel(level) {
        settingsLevel = settingsLevels.includes(level) ? level : 'Beginner';
        $('fields').dataset.level = settingsLevel;
        $('showHints').checked = hintsByLevel[settingsLevel];
        for (const button of $('settingsLevels').children) {
            button.setAttribute('aria-pressed', String(button.dataset.level === settingsLevel));
        }
        const next = settingsLevels[settingsLevels.indexOf(settingsLevel) + 1];
        $('moreSettings').hidden = !next;
        if (next) $('moreSettings').textContent = 'Show more settings → ' + next;
        updateChordChoices();
    }
    $('settingsLevels').addEventListener('click', (event) => {
        if (!event.target.dataset.level) return;
        setSettingsLevel(event.target.dataset.level);
        save();
    });
    $('moreSettings').addEventListener('click', () => {
        setSettingsLevel(settingsLevels[settingsLevels.indexOf(settingsLevel) + 1]);
        $('fields').scrollTop = 0;
        $('settingsLevels').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
        save();
    });
    const zoomHelp = $('zoomHelp'),
        fitHint = $('fitHint');
    let hintPinned = false;
    function showZoomHint(show) {
        if (!show) hintPinned = false;
        fitHint.hidden = !show;
        zoomHelp.setAttribute('aria-expanded', String(show));
    }
    const zoomControlEl = zoomHelp.parentElement;
    zoomControlEl.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') showZoomHint(true);
    });
    zoomControlEl.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && !hintPinned && !zoomControlEl.matches(':focus-within'))
            showZoomHint(false);
    });
    zoomControlEl.addEventListener('focusin', (e) => {
        if (e.target.matches(':focus-visible')) showZoomHint(true);
    });
    zoomControlEl.addEventListener('focusout', (e) => {
        if (!zoomControlEl.contains(e.relatedTarget)) showZoomHint(false);
    });
    zoomHelp.addEventListener('click', () => {
        hintPinned = !hintPinned;
        showZoomHint(hintPinned);
        if (!fitHint.hidden) fitHint.scrollIntoView({ block: 'nearest' });
    });
    document.addEventListener('pointerdown', (e) => {
        if (!fitHint.hidden && !zoomControlEl.contains(e.target) && !fitHint.contains(e.target))
            showZoomHint(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !fitHint.hidden) {
            e.stopImmediatePropagation();
            showZoomHint(false);
        }
    });
    const checks = [...document.querySelectorAll('[data-d]')],
        reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sectionHeaders = [...document.querySelectorAll('.sectionHeader')];
    const visibleHeaders = () => sectionHeaders.filter((el) => !el.closest('section').hidden);
    const isExpanded = (el) => el.getAttribute('aria-expanded') === 'true';
    function updateSectionToggle() {
        const anyOpen = visibleHeaders().some(isExpanded);
        const label = anyOpen ? 'Collapse all sections' : 'Expand all sections';
        $('sectionToggle').setAttribute('aria-label', label);
        $('sectionToggle').title = label;
        $('sectionToggle').classList.toggle('anyOpen', anyOpen);
    }
    function setSection(header, open) {
        header.setAttribute('aria-expanded', String(open));
        $(header.getAttribute('aria-controls')).hidden = !open;
    }
    sectionHeaders.forEach((header) =>
        header.addEventListener('click', () => {
            setSection(header, !isExpanded(header));
            updateSectionToggle();
            save();
        })
    );
    $('sectionToggle').addEventListener('click', () => {
        const headers = visibleHeaders(),
            open = !headers.some(isExpanded);
        headers.forEach((header) => setSection(header, open));
        if (open) $('syncSettings').open = true;
        else $('fields').scrollTop = 0;
        updateSectionToggle();
        save();
    });
    $('syncSettings').addEventListener('toggle', () => save());
    $('chordTiming').addEventListener('click', () => {
        setSection($('sectionChords'), true);
        updateSectionToggle();
        $('whenToChange').focus();
        $('whenToChange').scrollIntoView({ block: 'center' });
        save();
    });
    let panelOpen = false,
        side = false,
        drag = null;
    const orientationDialog = $('orientationDialog');
    orientationDialog.addEventListener('cancel', (e) => e.preventDefault());
    $('exitHorizontal').addEventListener('click', () => {
        orientationDialog.close();
        $('mode').value = 'page';
        $('mode').dispatchEvent(new Event('change', { bubbles: true }));
    });
    function updateOrientationPrompt() {
        if (v('mode') === 'scroll' && !side && !panelOpen) {
            if (!orientationDialog.open) {
                pause();
                orientationDialog.showModal();
            }
        } else if (orientationDialog.open) orientationDialog.close();
    }
    function orient() {
        const next = matchMedia('(orientation: landscape)').matches;
        if (drag && (next !== side || !drag.target.offsetWidth)) endDrag(null, true);
        if (next !== side) {
            const controls = next ? $('start').parentElement : app.querySelector('.brand');
            controls.append($('help'), $('settings'));
        }
        side = next;
        app.classList.toggle('side', side);
        app.classList.toggle(
            'portrait-mobile',
            !side && (window.innerWidth <= 767 || app.classList.contains('ios-standalone'))
        );
        app.style.setProperty('--top', $('practice').offsetTop + 'px');
        app.style.setProperty(
            '--drawerMax',
            Math.max(140, (app.clientHeight - $('practice').offsetTop) * 0.76) + 'px'
        );
        updateOrientationPrompt();
    }
    function panel(open, returnFocus = false) {
        if (!open) showZoomHint(false);
        panelOpen = open;
        app.classList.toggle('open', open);
        drawer.inert = !open;
        drawer.setAttribute('aria-hidden', String(!open));
        $('edge').inert = open;
        $('edge').setAttribute('aria-expanded', String(open));
        $('settings').setAttribute('aria-expanded', String(open));
        $('settings').textContent = open ? '⚙ Close' : '⚙ Settings';
        if (!open && returnFocus)
            ($('settings').offsetWidth ? $('settings') : $('edge')).focus({ preventScroll: true });
        if (!open) updateOrientationPrompt();
    }
    function mobileSettings() {
        return grip.offsetWidth > 0;
    }
    function closeDesktopSettings(returnFocus = false) {
        if (!mobileSettings()) panel(false, returnFocus);
    }
    const grip = $('grip');
    function beginDrag(e) {
        if (!panelOpen || !grip.offsetWidth || drag || !e.isPrimary || e.button !== 0) return;
        drag = {
            id: e.pointerId,
            target: grip,
            start: e.clientY,
            last: e.clientY,
            lastTime: performance.now(),
            velocity: 0,
            dim: Math.max(1, drawer.offsetHeight),
        };
        app.classList.add('dragging');
        grip.setPointerCapture(e.pointerId);
    }
    function moveDrag(e) {
        if (drag?.id !== e.pointerId) return;
        const now = performance.now();
        if (now > drag.lastTime) drag.velocity = (e.clientY - drag.last) / (now - drag.lastTime);
        drag.last = e.clientY;
        drag.lastTime = now;
        const shift = Math.max(0, Math.min(drag.dim, e.clientY - drag.start));
        app.style.setProperty('--travel', shift + 'px');
        app.style.setProperty('--shade', String(1 - shift / drag.dim));
    }
    function endDrag(e, cancel = false) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const delta = (e ? e.clientY : drag.last) - drag.start;
        const flick = performance.now() - drag.lastTime < 120 && drag.velocity > 0.45;
        const close = !cancel && (delta > Math.min(85, drag.dim * 0.26) || (delta > 12 && flick));
        drag = null;
        app.classList.remove('dragging');
        if (close) panel(false);
        app.style.removeProperty('--travel');
        app.style.removeProperty('--shade');
    }
    grip.addEventListener('pointerdown', beginDrag);
    grip.addEventListener('pointermove', moveDrag);
    grip.addEventListener('pointerup', endDrag);
    grip.addEventListener('pointercancel', (e) => endDrag(e, true));
    grip.addEventListener('lostpointercapture', (e) => endDrag(e, true));
    $('edge').addEventListener('click', () => panel(true));
    $('settings').addEventListener('click', () => panel(!panelOpen));
    $('close').addEventListener('click', () => closeDesktopSettings(true));
    $('shade').addEventListener('click', () => closeDesktopSettings());
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && panelOpen && !mobileSettings()) {
            e.preventDefault();
            panel(false, true);
        }
    });
    const rand = (k) => Math.floor(Math.random() * k),
        midi = (d) => (Math.floor(d / 7) + 1) * 12 + semi[d % 7],
        sym = (a) => (a === 1 ? '♯' : a === -1 ? '♭' : '♮');
    const grandStaff = () => v('clef') === 'grand';
    const tabMode = () => (guitar() ? (chordPractice() ? 'chords' : v('notation')) : 'standard');
    const stringGap = 15;
    const tabTop = () => (tabMode() === 'both' ? 72 : -48);
    const staffGap = () => (grandStaff() ? 108 : tabMode() === 'standard' ? 0 : tabTop() + 5 * stringGap);
    const lowerStaff = (e) => grandStaff() && e.p.d < 28;
    const bottom = (e) => (v('clef') === 'bass' || (e && lowerStaff(e)) ? 18 : 30);
    let ctx = null,
        ac = false,
        running = false,
        starting = false,
        started = false,
        anchor = 0,
        pos = -1,
        beat = 1,
        raf = 0,
        timer = 0,
        voices = new Set(),
        version = 0,
        lastFrame = 0,
        sampleManifest = null,
        sampleBank = new Map();
    let pool = [],
        idx = 0,
        dir = 1,
        steps = 0,
        limit = 4,
        durs = [4, 1, 0.5, 0.25],
        M = 4,
        events = [],
        bars = new Map(),
        generated = 0,
        active = -1,
        nextAudio = 0,
        nextBeat = 0,
        manual = new Map(),
        seen = -1,
        signature = '';
    let loop = null,
        scrollLoop = null,
        audioShift = 0,
        loadedSection = null;
    let pageDisplaySettings = { barsper: '2', systems: '3' };
    // Anchor saved passages to the music, since resizing can change page numbers.
    const pageLoops = new Map();
    function repeatForPage() {
        if (!page()) return scrollLoop;
        const index = section();
        const first = adaptivePage() ? packedAt(index).first : index * size();
        const end = adaptivePage() ? packedAt(index).next : first + size();
        let match = null;
        for (const passage of pageLoops.values()) {
            if (passage.first >= first && passage.first < end) match = passage;
        }
        return match;
    }
    const loopStart = () => (loop ? loop.first * M : 0);
    const loopLength = () => (loop.end - loop.first) * M;
    const clock = () => (ac && ctx ? ctx.currentTime : performance.now() / 1000),
        offset = () => n('sync') / 1000;
    const page = () => v('mode') === 'page',
        verticalMode = () => ['vertical', 'shuffle'].includes(v('mode')),
        shuffleMode = () => v('mode') === 'shuffle',
        horizontalScrollMode = () => v('mode') === 'scroll',
        continuous = () => !page(),
        size = () => measuresPerSystem() * systemsPerPage(),
        measure = () => Math.max(loop?.first ?? 0, Math.floor(pos / M)),
        section = () => (page() ? (adaptivePage() ? currentPage().index : Math.floor(measure() / size())) : 0);
    function keyAcc(d, key = v('key')) {
        const k = sigs[key],
            l = letters[d % 7];
        return k > 0 && sh.slice(0, k).includes(l) ? 1 : k < 0 && fl.slice(0, -k).includes(l) ? -1 : 0;
    }
    function ghostKeyEnabled() {
        return c('ghostKey') && v('key') !== 'C' && v('key') !== 'Chromatic';
    }
    function writtenAccidental(d, a, accidentals) {
        const before = accidentals.has(d) ? accidentals.get(d) : ghostKeyEnabled() ? 0 : keyAcc(d);
        accidentals.set(d, a);
        return a === before ? '' : sym(a);
    }
    function showKeySignature() {
        return v('inst') !== 'piano' || !pianoChords();
    }
    function name(p) {
        return letters[p.d % 7] + (p.a ? sym(p.a) : '') + (v('format') === 'octave' ? Math.floor(p.d / 7) : '');
    }
    function rangeName(d) {
        return letters[d % 7] + Math.floor(d / 7);
    }
    const customRange = () => (v('clef') === 'bass' ? [7, 42] : [21, 49]);
    function positionRangeBubble(id) {
        const input = $(id),
            bubble = $(id + 'bubble');
        if (!input || !bubble) return;
        const min = Number(input.min),
            max = Number(input.max),
            value = Number(input.value);
        const fraction = max === min ? 0 : (value - min) / (max - min);
        bubble.textContent = rangeName(value);
        bubble.style.left = `calc(9px + ${fraction} * (100% - 18px))`;
    }
    function ranges(wanted, preset = false) {
        if (guitar()) {
            $('clef').value = 'treble';
            $('trans').value = '-12';
            return;
        }
        const available = v('clef') === 'bass' ? br : tr;
        const min = Math.min(...available.map((p) => p[0])),
            max = Math.max(...available.map((p) => p[1]));
        let lo = wanted ? Number(wanted.split(',')[0]) : Number($('range').value.split(',')[0]);
        let hi = wanted ? Number(wanted.split(',')[1]) : Number($('range').value.split(',')[1]);
        let [limitMin, limitMax] =
            v('inst') === 'piano' || grandStaff() ? [5, 56] : preset ? [min, max] : customRange();
        lo = Math.max(limitMin, Math.min(limitMax, Number.isFinite(lo) ? lo : limitMin));
        hi = Math.max(lo, Math.min(limitMax, Number.isFinite(hi) ? hi : lo));
        $('lowerRange').min = String(limitMin);
        $('lowerRange').max = String(limitMax);
        $('lowerRange').value = String(lo);
        $('upperRange').min = String(limitMin);
        $('upperRange').max = String(limitMax);
        $('upperRange').value = String(hi);
        $('lowerRangeval').textContent = rangeName(lo);
        $('upperRangeval').textContent = rangeName(hi);
        positionRangeBubble('lowerRange');
        positionRangeBubble('upperRange');
        $('range').value = lo + ',' + hi;
    }
    function buildPool() {
        positionCursor.clear();
        mixedChordIndex = 0;
        lastMixedChord = null;
        melodyStarted = false;
        chordQueue.length = 0;
        pool = [];
        // Include written B6 (high E, fret 19) and its C-flat spelling.
        const [lo, hi] = guitar() ? [22, 49] : v('range').split(',').map(Number);
        const min = n('minFret'),
            max = fretCeiling();
        function add(d, a) {
            if (!guitar() || positionsFor(midi(d) + a, min, max).length) pool.push({ d, a });
        }
        for (let d = lo; d <= hi; d++) {
            if (inScale(d)) add(d, keyAcc(d));
            if (v('key') === 'Chromatic' && d < hi && [0, 1, 3, 4, 5].includes(d % 7)) add(d, 1);
        }
        if (guitar()) {
            // A single fret can have no pitches in the selected key.
            if (!pool.length)
                for (let d = lo; d <= hi; d++) {
                    add(d, 0);
                    if ([0, 1, 3, 4, 5].includes(d % 7)) add(d, 1);
                }
            $('range').value = pool[0].d + ',' + pool.at(-1).d;
        }
    }
    function nextPitch() {
        const k = pool.length;
        if (k < 2) return pool[0];
        if (v('pattern') === 'random') {
            let j = rand(k - 1);
            if (j >= idx) j++;
            idx = j;
        } else if (v('pattern') === 'up') idx = (idx + 1) % k;
        else if (v('pattern') === 'down') idx = (idx + k - 1) % k;
        else {
            if (idx === k - 1) {
                dir = -1;
                steps = 0;
            } else if (idx === 0) {
                dir = 1;
                steps = 0;
            } else if (v('pattern') === 'walk' && steps >= limit) {
                dir = -dir;
                steps = 0;
                limit = 2 + rand(6);
            }
            idx += dir;
            steps++;
        }
        return pool[idx];
    }
    function chooseDuration(b, end) {
        const allowed = durs.filter((d) => d <= end - b && (d >= 1 ? b % 1 === 0 : b % d === 0));
        return allowed.length ? allowed[rand(allowed.length)] : [2, 1, 0.5, 0.25].find((d) => d <= end - b);
    }
    function mixedPlan(number) {
        const rate = n('mixFrequency');
        if (Math.floor(((number + 1) * rate) / 100) === Math.floor((number * rate) / 100)) return null;
        const placement = v('mixPlacement');
        const count = n('mixCount') || 1;
        function pickSlots(length) {
            const available = Array.from({ length }, (_, i) => i);
            if (placement === 'start') return available.slice(0, count);
            if (placement === 'end') return available.slice(-count);
            return Array.from({ length: count }, () => available.splice(rand(available.length), 1)[0]).sort(
                (a, b) => a - b
            );
        }
        const slots = [];
        if (v('mixLength') === 'rhythm') {
            // Reserve whole beats for changes. Subdivide unselected beats for the melody.
            const shortest = Math.max(1, Math.min(...durs));
            const groups = [];
            for (let b = 0; b < M;) {
                const reserve = Math.max(0, count - groups.length - 1) * shortest;
                const d = Math.max(1, chooseDuration(b, M - reserve));
                groups.push({ b, d });
                b += d;
            }
            const chosen = pickSlots(groups.length);
            for (const [i, group] of groups.entries()) {
                if (chosen.includes(i)) slots.push({ ...group, chord: true });
                else
                    for (let b = group.b; b < group.b + group.d;) {
                        const d = chooseDuration(b, group.b + group.d);
                        slots.push({ b, d });
                        b += d;
                    }
            }
        } else {
            const length = v('mixLength') === 'bar' ? M : n('mixLength');
            // Choose distinct beats, then expand each chord to its requested length.
            const starts = pickSlots(M - count * (length - 1)).map((start, i) => start + i * (length - 1));
            for (let b = 0; b < M;) {
                const chord = starts.includes(b);
                const d = chord ? length : chooseDuration(b, starts.find((start) => start > b) ?? M);
                slots.push({ b, d, chord });
                b += d;
            }
        }
        return slots;
    }
    function scrollHoldsEnabled() {
        return (
            (v('mode') === 'vertical' || v('mode') === 'shuffle') &&
            !chordPractice() &&
            !pianoChords() &&
            ((M === 4 && durs.includes(4)) || n('restChance') > 0)
        );
    }
    function needsScrollHold(number) {
        if (!number || !scrollHoldsEnabled()) return false;
        const perSystem = measuresPerSystem();
        // Taller views can wait longer for a natural hold. Estimate row height
        // from the layout because bars are generated before the SVG is drawn.
        const row = (metrics().H * (paper.clientWidth || 360)) / targetWidth();
        const systems = 1 + Math.floor(paper.clientHeight / row / 4);
        const gap = Math.max(2, perSystem * systems);
        if (number < gap - 1) return false;
        for (let i = number - 1; i > number - gap; i--) {
            const first = bars.get(i)?.notes[0];
            if (first?.rest || first?.d === 4) return false;
        }
        return true;
    }
    /** Generate one measure on demand. Use barAt() for reads so revisiting a bar never advances the pattern. */
    function makeBar() {
        const number = generated++;
        const notes = chordPractice() || pianoChords() ? makeChordNotes(number) : makeMelodyNotes(number);
        bars.set(number, { number, notes });
    }

    function makeChordNotes(number) {
        const piano = pianoChords(),
            acc = new Map();
        const notes = [],
            duration = chordLength(v(piano ? 'pianoDuration' : 'chordDuration'), M);
        for (let local = 0; local < M; local += duration) {
            const event = (piano ? pianoEvent : chordEvent)(
                nextChord(),
                number,
                local,
                Math.min(duration, M - local),
                acc
            );
            events.push(event);
            notes.push(event);
        }
        return notes;
    }

    function makeMelodyNotes(number) {
        const notes = [],
            acc = new Map();
        const plan = mixedPractice() ? mixedPlan(number) : null;
        // Start with a pitch. A rest occupies the whole measure without advancing the pitch pattern.
        const hold = !plan && needsScrollHold(number);
        const restChance = n('restChance');
        const requireRest = hold && !(M === 4 && durs.includes(4));
        if (!plan && number > 0 && restChance && (requireRest || Math.random() < restChance / 100)) {
            const rest = { i: events.length, rest: true, d: M, b: number * M, local: 0, measure: number };
            events.push(rest);
            return [rest];
        }
        let b = 0;
        while (b < M) {
            const slot = plan?.find((item) => item.b === b);
            if (slot?.chord) {
                lastMixedChord = nextChord(mixedChordIndex++, lastMixedChord);
                const chord = (pianoMixed() ? pianoEvent : mixedChord)(lastMixedChord, number, b, slot.d, acc);
                notes.push(chord);
                events.push(chord);
                b += slot.d;
                continue;
            }
            const d = hold ? M : (slot?.d ?? chooseDuration(b, M));
            appendMelodyNote(number, b, d, notes, acc);
            b += d;
        }
        if (c('slurs')) addSlurs(notes);
        return notes;
    }

    function melodyPitch(p, tie) {
        let a = p.a;
        if (!tie && v('key') !== 'Chromatic' && c('accidentals') && Math.random() < n('chance') / 100)
            a = a ? 0 : Math.random() < 0.5 ? 1 : -1;
        if (guitar() && a !== p.a && !positionsFor(midi(p.d) + a, n('minFret'), fretCeiling()).length) a = p.a;
        return { d: p.d, a, m: midi(p.d) + a };
    }

    /** Repeated sixteenths can extend the preceding event. Callers still advance by the requested duration. */
    function appendMelodyNote(number, b, d, notes, acc) {
        const i = events.length;
        const prev = notes.at(-1);
        const tie = !!(
            c('ties') &&
            prev?.p &&
            !prev.tieFrom &&
            prev.d !== 0.25 &&
            d !== 0.25 &&
            Math.random() < 0.18
        );
        const p = tie ? prev.p : i === 0 || (mixedPractice() && !melodyStarted) ? pool[idx] : nextPitch();
        melodyStarted = true;
        const pitch = melodyPitch(p, tie);
        if (prev?.p && prev.d === 0.25 && d === 0.25 && prev.p.m === pitch.m) {
            prev.d = 0.5;
            prev.tieTo = false;
            acc.set(pitch.d, pitch.a);
            return;
        }
        if (guitar()) Object.assign(pitch, tie ? prev.p : nextPosition(pitch.m));
        const e = {
            i,
            p: pitch,
            d,
            b: number * M + b,
            local: b,
            measure: number,
            accidental: writtenAccidental(pitch.d, pitch.a, acc),
            tieFrom: tie,
            tieTo: false,
            slurEnd: null,
            legato: false,
            tenuto: !tie && c('tenuto') && Math.random() < 0.25,
        };
        if (tie) {
            prev.tieTo = true;
            prev.tenuto = false;
        }
        notes.push(e);
        events.push(e);
    }

    function addSlurs(notes) {
        for (let j = 0; j < notes.length - 1; j++) {
            if (Math.random() > 0.32) continue;
            let k = j + 1;
            while (
                k < Math.min(notes.length, j + 3) &&
                notes[j].p &&
                notes[k].p &&
                bottom(notes[k]) === bottom(notes[j]) &&
                !notes[k].tieFrom &&
                !notes[k].tieTo &&
                !notes[k - 1].tieFrom &&
                !notes[k - 1].tieTo &&
                notes[k].p.m !== notes[k - 1].p.m
            )
                k++;
            if (k - j >= 2) {
                notes[j].slurEnd = notes[k - 1].i;
                for (let q = j; q < k - 1; q++) notes[q].legato = true;
                j = k - 1;
            }
        }
    }
    function barAt(m) {
        if (loadedSection)
            return bars.get(
                ((m % loadedSection.bars.length) + loadedSection.bars.length) % loadedSection.bars.length
            );
        while (generated <= m) makeBar();
        return bars.get(m);
    }
    function get(i) {
        if (i < 0) return null;
        if (loadedSection) return events[i] || null;
        while (events.length <= i) makeBar();
        return events[i];
    }
    function updateActive() {
        if (loop && pos >= loop.end * M) {
            // Shift the clock by complete cycles, preserving sub-beat timing and queued audio.
            const elapsed = Math.floor((pos - loopStart()) / loopLength()) * loopLength();
            pos -= elapsed;
            anchor += elapsed * beat;
            audioShift -= elapsed;
            nextBeat -= elapsed;
            if (shuffleMode() && c('smartScroll')) {
                cancelVerticalShuffleAnimation();
                smartFollow = null;
                verticalShuffleTarget = null;
                const first = Math.floor(loop.first / measuresPerSystem());
                if (first < verticalStartSystem) {
                    verticalStartSystem = first;
                    draw(true);
                }
                setVerticalScrollTop(Math.min(paper.scrollTop, first * verticalRowHeight()));
            }
            active = -1;
        }
        if (loop && active < 0) {
            if (pos < loopStart()) return;
            active = loop.firstNote - 1;
        }
        let guard = 0;
        while (guard++ < 5000) {
            const next = get(active + 1);
            if (!next || next.b > pos + 0.000001) break;
            active++;
        }
    }
    async function enableAudio() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) throw Error();
            if (!ctx || ctx.state === 'closed') ctx = new AC();
            if (ctx.state !== 'running') await ctx.resume();
            if (v('source') === 'sample') await loadSamples();
            return ctx.state === 'running';
        } catch {
            return false;
        }
    }
    function stopSounds() {
        for (const o of voices) {
            try {
                o.stop();
            } catch {
                /* Continue stopping the remaining voices if one fails. */
            }
        }
        voices.clear();
        manual.clear();
    }
    function audioSlur(note) {
        if (note?.p?.string) return false; // Re-pluck each guitar note except tied continuations.
        if (!note?.legato || v('inst') === 'piano') return false;
        const sampled = v('source') === 'sample' && sampleBank.has(sampleInstrument());
        return sampled || v('tone') !== 'piano';
    }
    function held(e) {
        let last = e;
        while (last.tieTo) last = get(last.i + 1);
        return last.b - e.b + last.d * (audioSlur(last) ? 1 : last.tenuto ? 0.995 : 0.92);
    }
    const sampleInstrument = () =>
        ({ euphonium: 'trombone', alto: 'sax', tenor: 'sax', custom: 'flute' })[v('inst')] || v('inst');
    const unavailableSamples = new Set();
    const pendingSamples = new Map();
    async function loadSamples() {
        if (!ctx) return;
        const key = sampleInstrument();
        if (sampleBank.has(key)) return;
        if (!pendingSamples.has(key)) {
            pendingSamples.set(
                key,
                fetchSampleBank(key).finally(() => pendingSamples.delete(key))
            );
        }
        return pendingSamples.get(key);
    }
    async function fetchSampleBank(key) {
        try {
            if (!sampleManifest) {
                const response = await fetch('./samples/manifest.json');
                if (!response.ok) throw Error('Sample list unavailable');
                sampleManifest = await response.json();
            }
            const entries = await Promise.all(
                sampleManifest[key].map(async (item) => {
                    const response = await fetch('./samples/' + item.file);
                    if (!response.ok) throw Error('Sample unavailable');
                    return { midi: item.midi, buffer: await ctx.decodeAudioData(await response.arrayBuffer()) };
                })
            );
            sampleBank.set(key, entries);
            unavailableSamples.delete(key);
        } catch {
            unavailableSamples.add(key);
        }
        if (sampleInstrument() === key) updateHeading();
    }
    function soundingMidi(e) {
        const concert = e.piano || (v('inst') === 'piano' && v('pianoPractice') === 'mixed');
        return e.p.m + (concert ? 0 : n('trans'));
    }
    function sampledSound(e, delay, remaining, playback, startTime, strings) {
        const entries = sampleBank.get(sampleInstrument());
        if (!entries || !e || e.rest || !n('vol')) return false;
        const midi = soundingMidi(e),
            item = entries.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a));
        const t = startTime ?? ctx.currentTime + Math.max(0.004, delay),
            dur = Math.max(0.025, remaining === null ? held(e) * beat : remaining);
        // Only Play along connects notes. A tap always starts a fresh attack.
        const incoming = playback && remaining === null && audioSlur(events[e.i - 1]);
        const outgoing = playback && audioSlur(e) && events[e.i + 1];
        const fade = Math.min(0.055, e.d * beat * 0.35);
        const overlap = outgoing ? Math.min(0.055, events[e.i + 1].d * beat * 0.35) : 0;
        const source = ctx.createBufferSource(),
            gain = ctx.createGain();
        source.buffer = item.buffer;
        source.playbackRate.value = 2 ** ((midi - item.midi) / 12);
        source.connect(gain);
        gain.connect(ctx.destination);
        const level = Math.max(0.0002, ((n('vol') / 100) * 0.75) / Math.sqrt(strings));
        // Enter the sustained part of the sample rather than repeating the tongued attack.
        const skip = incoming ? Math.min(0.12, item.buffer.duration * 0.2) : 0;
        const naturalEnd = t + (item.buffer.duration - skip) / source.playbackRate.value - 0.02;
        const sustainPedal = v('inst') === 'piano' && v('pianoPedal') === 'sustain';
        const boundary = t + (outgoing && remaining === null ? e.d * beat : dur);
        const end = Math.min(sustainPedal ? naturalEnd : boundary + overlap, naturalEnd);
        const attackEnd = t + Math.min(incoming ? fade : e.p.string ? 0.004 : 0.025, (end - t) * 0.45);
        const releaseStart =
            outgoing && !sustainPedal
                ? Math.max(attackEnd, end - overlap)
                : Math.max(attackEnd, end - (e.tenuto ? Math.min(0.04, dur * 0.1) : Math.max(0.06, dur * 0.2)));
        gain.gain.setValueAtTime(0, t);
        // Approximate an equal-power crossfade to reduce the dip between different pitches.
        if (incoming && !sustainPedal)
            gain.gain.linearRampToValueAtTime(level * Math.SQRT1_2, (t + attackEnd) / 2);
        gain.gain.linearRampToValueAtTime(level, attackEnd);
        gain.gain.setValueAtTime(level, releaseStart);
        if (outgoing && !sustainPedal)
            gain.gain.linearRampToValueAtTime(level * Math.SQRT1_2, (releaseStart + end) / 2);
        gain.gain.linearRampToValueAtTime(0, end);
        voices.add(source);
        source.onended = () => {
            voices.delete(source);
            source.disconnect();
            gain.disconnect();
        };
        source.start(t, skip);
        source.stop(end + 0.005);
        return true;
    }
    function playPattern(e, style, start, elapsed) {
        const steps = chordSteps(e, style);
        for (const [index, step] of steps.entries()) {
            const offset = step.at * beat - elapsed;
            if (offset < -0.025 || !step.pitches.length) continue;
            const up = step.action === 'U',
                picking = step.pitches.length === 1;
            const spread = Math.min(up ? 0.028 : 0.045, beat * 0.12);
            const onset = start + Math.max(0, offset);
            for (const [order, p] of step.pitches.entries()) {
                const sweep = picking ? 0 : (spread * order) / (step.pitches.length - 1);
                // Let picked notes ring until the string is used again or the chord changes.
                const next = steps.find((s, i) => i > index && s.pitches.some((q) => q.string === p.string));
                const length = ((next?.at ?? e.d) - step.at) * beat - sweep;
                const balance = picking ? 1.6 : step.pitches.length * (up ? 1.6 : 1);
                sound({ p, d: e.d }, false, 0, false, length * 0.96, false, onset + sweep, balance);
            }
        }
    }
    /**
     * Schedule an event or metronome click. Delay, remaining duration and start time are in seconds.
     * Playback follows slurs, accent changes the click and strings scales chord volume. Returns success.
     */
    function sound(
        e,
        click = false,
        delay = 0,
        accent = false,
        remaining = null,
        playback = false,
        startTime = null,
        strings = 1
    ) {
        if (!ctx || ctx.state !== 'running' || !n('vol') || (!click && (!e || e.rest))) return false;
        if (!click && e.pitches) return soundChord(e, delay, remaining, playback);
        if (!click && v('source') === 'sample' && sampledSound(e, delay, remaining, playback, startTime, strings))
            return true;
        const t = startTime ?? ctx.currentTime + Math.max(0.004, delay);
        const hz = click ? (accent ? 1600 : 1000) : noteFrequency(e);
        const level = (n('vol') / 100) * (click ? (accent ? 0.16 : 0.08) : 0.19 / Math.sqrt(strings));
        const voice = synthVoice(!click && e.p.string, click);
        const phrase = synthPhrase(e, t, remaining, playback, click);
        const envelope = synthEnvelope(e, t, level, voice, phrase);
        scheduleHarmonics(t, hz, voice, phrase, envelope);
        return true;
    }

    function soundChord(e, delay, remaining, playback) {
        const start = ctx.currentTime + Math.max(0.004, delay);
        const style = e.piano ? 'together' : v(e.mixed ? 'mixStrum' : 'chordStyle') || 'together';
        if (style !== 'together') {
            const elapsed = playback && remaining !== null ? held(e) * beat - remaining : 0;
            playPattern(e, style, start, elapsed);
            return true;
        }
        for (const p of e.pitches) {
            sound({ ...e, pitches: null, p }, false, delay, false, remaining, playback, start, e.pitches.length);
        }
        return true;
    }

    function noteFrequency(note) {
        return 440 * 2 ** ((soundingMidi(note) - 69) / 12);
    }

    function synthVoice(pluck, click) {
        // Relative partial strengths and decay times for steel, nylon and clean pickup tones.
        const profile =
            pluck &&
            {
                acoustic: { decay: 1.1, partials: [1, 0.62, 0.38, 0.19, 0.08, 0.13, 0.08, 0.04] },
                classical: { decay: 0.85, partials: [1, 0.37, 0.16, 0.09, 0.035] },
                electric: { decay: 1.9, partials: [1, 0.25, 0.5, 0.18, 0.12, 0.03] },
            }[v('inst')];
        const kind = v('tone'),
            hs = profile
                ? profile.partials
                : click || kind === 'pure'
                  ? [1]
                  : kind === 'flute'
                    ? [1, 0.14, 0.05]
                    : kind === 'brass'
                      ? [1, 0.52, 0.32, 0.17, 0.1]
                      : [1, 0.35, 0.16, 0.08];
        return { profile, kind, partials: hs };
    }

    /** Call once per phrase. The scheduler must skip pitches already queued as part of the same slur. */
    function synthPhrase(e, t, remaining, playback, click) {
        const changes = [];
        let last = e,
            elapsed = 0;
        while (playback && audioSlur(last) && events[last.i + 1]) {
            elapsed += last === e && remaining !== null ? remaining : last.d * beat;
            // Consume each extra pitch once, including when resuming within a slur.
            advanceAudio();
            last = events[last.i + 1];
            changes.push({ at: t + elapsed, hz: noteFrequency(last) });
        }
        const finalDuration = click ? 0.045 : changes.length ? held(last) * beat : (remaining ?? held(e) * beat);
        const dur = Math.max(0.025, elapsed + finalDuration);
        return { changes, elapsed, dur };
    }

    function synthEnvelope(e, t, level, { profile, kind }, { changes, elapsed, dur }) {
        const env = ctx.createGain();
        const release = changes.length
            ? dur - Math.min(0.045, (dur - elapsed) * 0.2)
            : dur * (e?.tenuto ? 0.95 : 0.85);
        const sustain = profile
            ? Math.exp(-release / profile.decay)
            : kind === 'piano' && !changes.length
              ? 0.25
              : 0.8;
        env.connect(ctx.destination);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(
            Math.max(0.0002, level),
            t + Math.min(profile ? 0.003 : 0.008, dur * 0.2)
        );
        env.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * sustain), t + release);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        return env;
    }

    function scheduleHarmonics(t, hz, { profile, partials: hs }, { changes, dur }, env) {
        const sum = hs.reduce((a, b) => a + b, 0);
        let left = hs.length;
        hs.forEach((a, j) => {
            const o = ctx.createOscillator(),
                g = ctx.createGain();
            o.frequency.value = hz * (j + 1);
            for (const change of changes) o.frequency.setValueAtTime(change.hz * (j + 1), change.at);
            g.gain.value = a / sum;
            if (profile && j) {
                g.gain.setValueAtTime(a / sum, t);
                g.gain.exponentialRampToValueAtTime(0.0001, t + (6 * profile.decay) / j);
            }
            o.connect(g);
            g.connect(env);
            voices.add(o);
            o.onended = () => {
                voices.delete(o);
                o.disconnect();
                g.disconnect();
                if (--left === 0) env.disconnect();
            };
            o.start(t);
            o.stop(t + dur + 0.005);
        });
    }
    function playAlong(e, delay, remaining = null) {
        sound(e, false, delay, false, remaining, true);
    }
    function advanceAudio() {
        nextAudio++;
        if (loop && nextAudio > loop.lastNote) {
            nextAudio = loop.firstNote;
            audioShift += loopLength();
        }
    }
    function schedule() {
        if (countIn) {
            const now = clock();
            while (countIn.next < M) {
                const delay = countIn.start + countIn.next * beat - now;
                if (delay > 0.12) break;
                if (countIn.sound && delay >= -0.1) sound(null, true, delay, countIn.next === 0);
                countIn.next++;
            }
            return;
        }
        if (!running) return;
        const now = clock(),
            horizon = now + 0.12;
        if (v('audio') === 'along') {
            for (let guard = 0; guard < 128; guard++) {
                if (loadedSection && !loop && nextAudio >= events.length) break;
                const e = get(nextAudio);
                const at = anchor + (e.b + audioShift) * beat + offset();
                if (at > horizon) break;
                if (!e.rest && !e.tieFrom && at >= now - 0.1) playAlong(e, at - now);
                advanceAudio();
            }
        }
        let bt = anchor + nextBeat * beat + offset(),
            guard = 0;
        while (bt <= horizon && guard++ < 128) {
            if (loadedSection && !loop && nextBeat * beat >= loadedSection.bars.length * M) break;
            if (c('metro') && bt >= now - 0.1) sound(null, true, bt - now, c('accent') && nextBeat % M === 0);
            bt = anchor + ++nextBeat * beat + offset();
        }
    }
    function requeue() {
        const threshold = pos - offset() / beat;
        const first = loop ? loop.firstNote : 0;
        nextAudio = Math.max(first, active - 32);
        audioShift = 0;
        let previous = null,
            previousShift = 0;
        while (true) {
            const next = get(nextAudio);
            if (!next || next.b + audioShift >= threshold - 0.00001) break;
            previous = next;
            previousShift = audioShift;
            advanceAudio();
        }
        nextBeat = Math.ceil(pos - offset() / beat - 0.00001);
        if (v('audio') === 'along' && previous) {
            while (previous.tieFrom && previous.i > first) previous = get(previous.i - 1);
            const rem = (previous.b + previousShift + held(previous) - threshold) * beat;
            if (!previous.rest && rem > 0.025) playAlong(previous, 0, rem);
        }
        schedule();
    }
    function changeTempo(value) {
        const bpm = Math.max(40, Math.min(180, Math.round(Number(value) / 5) * 5));
        if (!Number.isFinite(bpm)) return;
        const nb = 60 / bpm;
        $('tempo').value = bpm;
        $('bpm').textContent = bpm + ' BPM';
        if (nb !== beat) {
            if (countIn) {
                const now = clock(),
                    elapsed = Math.max(0, (now - countIn.start) / beat);
                stopSounds();
                beat = nb;
                countIn.start = now - elapsed * beat;
                countIn.next = Math.ceil(elapsed);
                schedule();
            } else if (running) {
                const now = clock();
                pos = (now - anchor) / beat;
                updateActive();
                stopSounds();
                beat = nb;
                anchor = now - pos * beat;
                requeue();
            } else {
                beat = nb;
                if (!started) pos = loopStart();
            }
        }
        status();
        draw(true);
        save();
    }
    const glyph = (x, y, char, size = 48, anchor = 'middle') =>
        `<text x='${x}' y='${y}' font-family='Bravura' font-size='${size}' text-anchor='${anchor}' fill='currentColor'>${char}</text>`;
    const line = (x, y, X, Y, col = '#303030', w = 1) =>
            `<path d='M${x} ${y}L${X} ${Y}' stroke='${col}' stroke-width='${w}' fill='none'/>`,
        text = (x, y, t, s = 12, col = '#222', a = 'middle') =>
            `<text x='${x}' y='${y}' font-size='${s}' text-anchor='${a}' fill='${col}'>${t}</text>`;
    function staff(x, X, B) {
        const weight = tabMode() === 'both' ? 0.8 : 1;
        let s = '';
        for (let j = 0; j < 5; j++) s += line(x, B - j * 12, X, B - j * 12, '#303030', weight);
        return s;
    }
    const accidentalSize = 48 * 0.62;
    const braceSpacing = () => (grandStaff() ? 6 : 0);
    function staffOpening(showKey) {
        const grand = grandStaff(),
            step = grand ? 9 : 6;
        const keyX = grand ? 76 : 63;
        const meterX = keyX + (grand ? 14 : 10) + (showKey ? Math.abs(sigs[v('key')]) * step : 0);
        return {
            clefOffset: grand ? 10 : tabMode() === 'both' ? 6 : 0,
            keyX,
            step,
            meterX,
            width: meterX + (grand ? 23 : 17),
        };
    }
    // Single staves already start at x=10. TAB and the grand-staff brace start at the edge.
    const openingInset = () => (grandStaff() || ['tab', 'both'].includes(tabMode()) ? 10 : 0);
    const prefixWidth = (showKey = true) =>
        openingInset() +
        (tabMode() === 'chords' ? 10 : tabMode() === 'tab' ? 85 : braceSpacing() + staffOpening(showKey).width);
    function prefix(B, meter, showKey, ghost, bass) {
        const { clefOffset, keyX, step, meterX } = staffOpening(showKey);
        let s = `<g transform='translate(${braceSpacing()} ${B - 154})'>`;
        s += glyph(
            clefOffset + (bass ? 30 : 28),
            bass ? 118 : 142,
            bass ? '\uE062' : '\uE050',
            grandStaff() || tabMode() === 'both' ? 60 : 72
        );
        const k = sigs[v('key')],
            ps =
                k > 0
                    ? bass
                        ? [6, 3, 7, 4, 8, 5, 2]
                        : [8, 5, 9, 6, 3, 7, 4]
                    : bass
                      ? [2, 5, 1, 4, 0, 3, 6]
                      : [4, 7, 3, 6, 2, 5, 1];
        if (showKey) {
            s += ghost ? "<g opacity='.28'>" : '<g>';
            for (let j = 0; j < Math.abs(k); j++)
                s += `${glyph(keyX + j * step, 154 - ps[j] * 6, k > 0 ? '\uE262' : '\uE260', accidentalSize)}`;
            s += '</g>';
        }
        if (meter) {
            s += `<g font-weight='bold'>${text(meterX, 128, M, 27)}${text(meterX, 152, 4, 27)}</g>`;
        }
        return s + '</g>';
    }
    function tabStaff(right, B, meter) {
        const top = B + tabTop();
        let s = '<g class="tabStaff">';
        const base = top + 5 * stringGap;
        s += line(2, B - 48, 2, base, '#111', 4) + line(10, B - 48, 10, base);
        for (let i = 0; i < 6; i++) s += line(2, top + i * stringGap, right, top + i * stringGap, '#303030', 0.8);
        s += `<rect x="21" y="${top + 1}" width="${meter && tabMode() === 'tab' ? 50 : 26}" height="73" fill="white"/>`;
        for (let i = 0; i < 3; i++) s += text(34, top + 22 + i * 24, 'TAB'[i], 26);
        if (meter && tabMode() === 'tab') s += text(57, top + 34, M, 22) + text(57, top + 57, 4, 22);
        return s + '</g>';
    }
    function barline(x, B) {
        if (tabMode() === 'chords') return line(x, B - 56, x, B + 82, '#bbb', 1);
        if (tabMode() !== 'both') return line(x, B - 48, x, B + staffGap(), '#222', 1.6);
        return line(x, B - 48, x, B, '#222', 1.6) + line(x, B + tabTop(), x, B + staffGap(), '#222', 1.6);
    }
    function drawStaves(right, B, meter, showKey, ghost) {
        const inset = openingInset();
        const staves = staffContent(right - inset, B, meter, showKey, ghost);
        return inset ? `<g transform="translate(${inset} 0)">${staves}</g>` : staves;
    }
    function staffContent(right, B, meter, showKey, ghost) {
        if (tabMode() === 'chords') return '';
        if (tabMode() === 'tab') return tabStaff(right, B, meter);
        const left = tabMode() === 'both' ? 2 : 10 + braceSpacing();
        const row = (y, bass) => staff(left, right, y) + prefix(y, meter, showKey, ghost, bass);
        if (!grandStaff())
            return row(B, v('clef') === 'bass') + (tabMode() === 'both' ? tabStaff(right, B, false) : '');
        const brace = `<path transform='translate(0 ${B - 48})' fill='currentColor'
            d='M9 0 C-5 18 15 66 1 78 C15 90 -5 138 9 156 C-2 135 19 93 4 78 C19 63 -2 21 9 0Z'/>`;
        return brace + line(left, B - 48, left, B + staffGap()) + row(B, false) + row(B + staffGap(), true);
    }
    function isRed(e) {
        return e.i === active || (manual.get(e.i) || 0) > performance.now();
    }
    const pitchY = (e, B) => B + (lowerStaff(e) ? staffGap() : 0) - (e.p.d - bottom(e)) * 6;
    function weights(bar) {
        return bar.notes.map((e) => Math.sqrt(e.d) * 34 + 13 + (e.accidental ? 14 : 0));
    }
    function naturalWidth(bar) {
        return 28 + weights(bar).reduce((a, b) => a + b, 0);
    }
    function propWidth(bar) {
        let scale = 40;
        for (let j = 0; j < bar.notes.length; j++)
            scale = Math.max(scale, (bar.notes[j + 1]?.accidental ? 44 : 27) / bar.notes[j].d);
        return 48 + M * scale;
    }
    function mixedWidths(bar) {
        return bar.notes.map((e) =>
            e.piano ? 108 : e.mixed ? (c('mixDiagrams') ? 96 : 80) : e.accidental ? 50 : 36
        );
    }
    function needed(bar) {
        if (bar.notes[0].piano && !bar.notes[0].mixed) return (108 * M) / bar.notes.at(-1).d;
        if (bar.notes.some((e) => e.mixed)) {
            const widths = mixedWidths(bar);
            if (v('spacing') === 'proportional') {
                const beatWidth = Math.max(
                    ...bar.notes.map((e, i) => {
                        const next = bar.notes[i + 1];
                        const chordGap = e.piano && v('scoreLabels') !== 'names' ? 68 : widths[i];
                        const gap = e.mixed ? chordGap : next?.mixed ? 54 : next?.accidental ? 44 : 27;
                        return gap / e.d;
                    })
                );
                return 80 + M * beatWidth;
            }
            return 28 + widths.reduce((a, b) => a + b, 0);
        }
        return bar.notes[0].chord
            ? 166 * bar.notes.length
            : v('spacing') === 'proportional'
              ? propWidth(bar)
              : naturalWidth(bar);
    }
    function rhythmCount(e) {
        const beat = Math.floor(e.local) + 1;
        const subdivision = Math.round((e.local % 1) * 4);
        if (subdivision) return ['', 'e', '&amp;', 'a'][subdivision];
        if (e.rest) return Array.from({ length: e.d }, (_, i) => i + 1).join(' ');
        return Array.from({ length: Math.max(1, e.d) }, (_, i) => beat + i).join('\u2013');
    }
    const enlarged = (e) => c('largeHighlight') && isRed(e);
    const stemOffset = (down) => (down ? -6 : 6);
    function head(item, B, labelY, stem) {
        const { e, x } = item,
            y = pitchY(e, B),
            step = e.p.d - bottom(e);
        if (lowerStaff(e)) B += staffGap();
        const whole = e.d === 4,
            hollow = e.d >= 2;
        const down = stem ? stem.down : step >= 4;
        // Grow the head away from the fixed stem in every layout.
        const large = enlarged(e),
            scale = large ? 1.25 : 1;
        const sx = x + stemOffset(down);
        const headX = large && !whole ? sx - (down ? -8.54 : 8.54) : x;
        const tip = stem ? stem.y : y + (down ? 33 : -33);
        let s = `<g class='note${isRed(e) ? ' red' : ''}' data-note='${e.i}'><title>${name(e.p)}</title><rect x='${x - 12}' y='${y - 20}' width='24' height='40' fill='transparent'/>`;
        for (let j = -2; j >= step; j -= 2) s += line(x - 11, B - j * 6, x + 11, B - j * 6, 'currentColor', 1.3);
        for (let j = 10; j <= step; j += 2) s += line(x - 11, B - j * 6, x + 11, B - j * 6, 'currentColor', 1.3);
        if (e.accidental)
            s += glyph(
                x - 14,
                y,
                e.accidental === '\u266f' ? '\uE262' : e.accidental === '\u266d' ? '\uE260' : '\uE261',
                accidentalSize,
                'end'
            );
        s += `<ellipse class='${whole ? 'whole' : 'standard'}' cx='${headX}' cy='${y}' rx='${(whole ? 8.5 : 7) * scale}' ry='${4.7 * scale}' transform='rotate(${whole ? 0 : -17} ${headX} ${y})' fill='${hollow ? 'transparent' : 'currentColor'}' stroke='currentColor' stroke-width='${hollow ? 2 : 1}'/>`;
        if (!whole) {
            s += line(sx, y, sx, tip, 'currentColor', 1.6);
            if (!stem && e.d < 1) {
                const sign = down ? -1 : 1,
                    flags = e.d === 0.25 ? 2 : 1;
                for (let f = 0; f < flags; f++) {
                    const fy = tip + sign * f * 8;
                    s += `<path d='M${sx} ${fy} Q${sx + 16} ${fy + sign * 10} ${sx + 8} ${fy + sign * 23} Q${sx + 11} ${fy + sign * 13} ${sx} ${fy + sign * 8}Z' fill='currentColor'/>`;
                }
            }
        }
        if (e.tenuto) s += line(x - 5, y + (down ? -14 : 14), x + 5, y + (down ? -14 : 14), 'currentColor', 2);
        const labels = v('scoreLabels');
        if (labels !== 'none')
            s += text(x, labelY, labels === 'counts' ? rhythmCount(e) : name(e.p), 13, 'currentColor');
        return s + '</g>';
    }
    function staggerDiagrams(w) {
        if (!mixedPractice() || v('inst') === 'piano' || !c('mixDiagrams')) return false;
        return w < 102 || (n('mixCount') > 1 && w / M < 102);
    }
    function layout(bar, x, w, scrolling = false, measureIndex = bar.number) {
        const first = bar.notes[0];
        if (first.piano && !first.mixed) {
            const inset = (w * bar.notes.at(-1).d) / (2 * M);
            return bar.notes.map((e) => ({ e, x: x + inset + (w * e.local) / M }));
        }
        if (first.chord && !first.mixed) {
            if (scrolling) return bar.notes.map((e) => ({ e, x: x + 83 + (w * e.local) / M }));
            return bar.notes.map((e, i) => ({ e, x: x + (w * (i + 0.5)) / bar.notes.length }));
        }
        if (scrolling && v('spacing') === 'proportional') {
            // A fixed lead-in keeps beat one clear of the barline without shortening the last beat.
            const slot = (w / M) * Math.min(...durs, mixedPractice() ? 1 : M);
            const diagrams = mixedPractice() && v('inst') !== 'piano' && c('mixDiagrams');
            if (mixedPractice() && v('inst') === 'piano') {
                return bar.notes.map((e) => ({ e, x: x + 44 + (w * e.local) / M }));
            }
            const normalInset = diagrams ? 48 : mixedPractice() ? 36 : 30;
            const centerSlot = (diagrams && v('mixLength') === 'rhythm') || (slot < 32 && tabMode() === 'tab');
            const inset = Math.min(normalInset, slot - Math.min(16, slot * 0.4), centerSlot ? slot / 2 : Infinity);
            const tabSize = Math.min(inset, slot - inset) * 1.35;
            const stagger = diagrams && staggerDiagrams(w);
            const margin = stagger ? 34 : 51;
            let chordIndex = measureIndex * n('mixCount');
            return bar.notes.map((e) => {
                const onset = x + inset + (w * e.local) / M;
                // Shift fixed-duration chords together so the first diagram cannot crowd the next.
                const anchor = onset + Math.max(0, margin - inset);
                const diagramX =
                    diagrams && e.mixed ? Math.max(x + margin, Math.min(anchor, x + w - margin)) : undefined;
                const upper = stagger && e.mixed && chordIndex++ % 2 === 1;
                return { e, x: onset, diagramX, upper, tabSize };
            });
        }
        if (first.rest) return [{ e: first, x: x + w / 2 }];
        if (v('spacing') === 'proportional' && mixedPractice()) {
            // Use the same beat origins in melody-only bars and bars with stacked chords.
            return bar.notes.map((e) => ({ e, x: x + 54 + ((w - 80) * e.local) / M }));
        }
        // Keep the rest centered and reserve space for inward-facing repeat dots.
        if (bar.number === loop?.first) {
            x += 14;
            w -= 14;
        }
        if (bar.number + 1 === loop?.end) w -= 14;
        if (bar.notes.some((e) => e.mixed)) {
            const widths = mixedWidths(bar);
            const extra = (w - widths.reduce((sum, width) => sum + width, 0)) / M;
            let left = x;
            return bar.notes.map((e, j) => {
                const width = widths[j] + extra * e.d;
                const center = left + width / 2;
                left += width;
                return { e, x: center };
            });
        }
        if (first.d === 4) return [{ e: first, x: x + (first.accidental ? 34 : 24) }];
        // Center equal durations in their beat slots so spacing continues across barlines.
        if (tabMode() !== 'standard' && bar.notes.every((e) => e.d === first.d)) {
            const slot = w / bar.notes.length;
            const inset = Math.max(slot / 2, first.accidental ? 26 : 16);
            if (inset <= slot - 14) return bar.notes.map((e, j) => ({ e, x: x + inset + j * slot }));
        }
        const prop = v('spacing') === 'proportional',
            ws = weights(bar),
            total = ws.reduce((a, b) => a + b, 0);
        let used = 0;
        return bar.notes.map((e, j) => {
            const px = prop
                ? x + 24 + ((w - 48) * e.local) / M
                : x + 14 + ((w - 28) * (used + ws[j] * 0.5)) / total;
            used += ws[j];
            return { e, x: px };
        });
    }
    function scrollWidth(bar) {
        if (bar?.notes?.[0]?.piano && !bar.notes[0].mixed) return needed(bar);
        if (chordPractice()) {
            // The final chord can be shorter, e.g. beats 1 and 3 in 3/4.
            const duration = chordLength(v('chordDuration'), M);
            return (166 * M) / (M % duration || duration);
        }
        if (v('spacing') === 'proportional') {
            // Use one scale for the entire exercise, including bars without a chord.
            const mixed = mixedPractice(),
                diagrams = mixed && v('inst') !== 'piano' && c('mixDiagrams');
            const shortest = Math.min(...durs, mixed ? 1 : M);
            if (mixed && v('inst') === 'piano') {
                return M * Math.max(96, 62 / shortest) * (1 + (n('scrollSpacing') - 30) / 160);
            }
            const chordSlot = diagrams ? 96 : 72;
            const noteSlot = diagrams ? 66 : mixed ? 54 : 48;
            const preferred = Math.max(72, (1.25 * noteSlot) / shortest, mixed ? 1.25 * chordSlot : 0);
            const percent = n('scrollSpacing');
            const multiple = mixed && n('mixCount') > 1;
            const required = multiple ? M * (diagrams ? 102 : 64) : diagrams ? 102 : 0;
            if (percent >= 80) return Math.max(required, (M * preferred * percent) / 100);
            // Below the original range, interpolate toward a legible compact layout.
            // TAB needs room for two digits, standard notation also needs accidentals.
            const compactSlot = diagrams ? 64 : mixed ? 44 : tabMode() === 'tab' ? 32 : 42;
            const compact = (Math.max(32, compactSlot / shortest) * 2) / 3;
            const width = M * (compact + ((0.8 * preferred - compact) * (percent - 30)) / 50);
            const fraction = (percent - 30) / 50;
            return (Math.max(required, width) * (2 + fraction)) / 3;
        }
        if (bar.notes.some((e) => e.chord)) return needed(bar);
        return v('spacing') === 'traditional' ? naturalWidth(bar) : 28 + M * 4 * 44;
    }
    function slurPath(group, B, stems) {
        const first = group[0],
            last = group.at(-1);
        const down =
            group.filter((it) => stems.get(it.e.i)?.down ?? it.e.p.d - bottom(it.e) >= 4).length >=
            group.length / 2;
        const side = down ? -1 : 1;
        const x0 = first.x + 5,
            x1 = last.x - 5,
            span = x1 - x0;
        if (span <= 0) return '';
        const y0 = pitchY(first.e, B) + side * 11,
            y1 = pitchY(last.e, B) + side * 11;
        let control = side < 0 ? Math.min(y0, y1) - 17 : Math.max(y0, y1) + 17;
        for (const it of group.slice(1, -1)) {
            for (const edge of [-8, 0, 8]) {
                const t = Math.max(0.01, Math.min(0.99, (it.x + edge - x0) / span));
                const target = pitchY(it.e, B) + side * (it.e.tenuto ? 20 : 14);
                const needed = (target - (1 - t) ** 3 * y0 - t ** 3 * y1) / (3 * t * (1 - t));
                control = side < 0 ? Math.min(control, needed) : Math.max(control, needed);
            }
        }
        return `<path d='M${x0} ${y0} C${x0 + span / 3} ${control} ${x1 - span / 3} ${control} ${x1} ${y1}' fill='none' stroke='#222' stroke-width='1.6'/>`;
    }
    function mixedPatternHeight() {
        const style = v('mixStrum');
        if (!style || style === 'together') return 0;
        // Eight strokes fit across a diagram. Reserve the same space across
        // all systems, including melody-only bars and staggered diagram rows.
        const longest = Number(v('mixLength')) || M - (n('mixCount') - 1);
        return style === 'sixteenth' && longest > 2 ? 94 : 54;
    }
    function patternRow(e, style) {
        const steps = chordSteps(e, style);
        const columns = Math.min(8, steps.length);
        const width = Math.min(24, (e.mixed ? 120 : 144) / columns);
        const y = !e.mixed && v('scoreLabels') === 'names' ? 119 : 101;
        const markerWidth = Math.min(17, width - 1);
        return steps
            .map(({ at, action }, i) => {
                const x = ((i % columns) - (columns - 1) / 2) * width;
                const count = ['', 'e', '&amp;', 'a'][(at % 1) * 4] || e.local + at + 1;
                const icon =
                    action === 'D' || action === 'U'
                        ? `<path d="M0 -6V6 M-4 2L0 6L4 2" transform="translate(0 -6) scale(1 ${action === 'U' ? -1 : 1})"
                    fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
                        : text(0, 1, action === '-' ? '–' : action, 16, 'currentColor');
                return `<g class="patternStep" data-slot="${i}" transform="translate(${x} ${y + 40 * Math.floor(i / columns)})">
                <rect x="${-markerWidth / 2}" y="-15" width="${markerWidth}" height="36" rx="4"/>
                ${icon}
                ${text(0, 17, count, 12, 'currentColor')}</g>`;
            })
            .join('');
    }
    function chordDiagram({ e, x }, B, compactScale = 0) {
        const [frets, fingers] = chordLibrary[e.chord];
        const description = [...frets]
            .map(
                (fret, i) =>
                    'String ' +
                    (6 - i) +
                    ': ' +
                    (fret === 'x' ? 'mute' : fret === '0' ? 'open' : 'fret ' + fret + ', finger ' + fingers[i])
            )
            .join('. ');
        const scale = compactScale || (enlarged(e) ? 1.08 : 1);
        const hitRadius = compactScale ? 63 : 68;
        let s = `<g class="note chordDiagram${isRed(e) ? ' red' : ''}" data-note="${e.i}" transform="translate(${x} ${B}) scale(${scale})">
            <title>${e.chord}. ${description}</title><rect x="-${hitRadius}" y="${compactScale ? -37 : -72}" width="${2 * hitRadius}" height="${compactScale ? 123 : 171}" fill="transparent"/>`;
        if (!compactScale) s += text(0, -48, e.chord, 28, 'currentColor');
        for (let fret = 0; fret <= 4; fret++) {
            const y = -8 + fret * 21;
            s += line(-50, y, 50, y, '#555', fret ? 1 : 4);
        }
        for (let i = 0; i < 6; i++) {
            const at = i * 20 - 50,
                fret = frets[i];
            s += line(at, -8, at, 76, '#555', 1);
            if (fret === 'x') s += text(at, -19, '×', 19, 'currentColor');
            else if (fret === '0')
                s += `<circle cx="${at}" cy="-25" r="5" stroke="currentColor" stroke-width="1.8" fill="none"/>`;
            else {
                const y = -8 + (Number(fret) - 0.5) * 21;
                s +=
                    `<circle cx="${at}" cy="${y}" r="9" fill="currentColor"/>` +
                    text(at, y + 4.5, fingers[i], 13, 'white');
            }
        }
        if (compactScale) {
            if (mixedPatternHeight()) s += patternRow(e, v('mixStrum'));
            return s + '</g>';
        }
        const style = v('chordStyle') || 'together';
        if (style !== 'together') s += patternRow(e, style);
        else if (v('scoreLabels') === 'counts')
            s += text(
                0,
                96,
                Array.from({ length: e.d }, (_, i) => e.local + i + 1).join('  '),
                14,
                'currentColor'
            );
        if (v('scoreLabels') === 'names')
            for (const p of e.pitches) {
                s += text(
                    70 - p.string * 20,
                    96,
                    'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[p.m % 12],
                    12,
                    'currentColor'
                );
            }
        return s + '</g>';
    }
    function chordStackSVG(e, x, B, labelY, diagramX, upper) {
        const mode = tabMode(),
            red = isRed(e) ? ' red' : '';
        const color = 'currentColor';
        const header = B - (e.piano ? 82 : mode === 'tab' ? 105 : 100);
        const diagramScale = diagramX === undefined ? 0.62 : 0.8;
        const diagrams = !e.piano && c('mixDiagrams');
        const patternHeight = diagrams ? mixedPatternHeight() * diagramScale : 0;
        // The diagram can shift or stagger. Keep its name on the note's beat.
        let s = '';
        if (diagrams) {
            const gap = diagramX === undefined ? 28 : 40;
            const diagramY = header - gap - 76 * diagramScale - patternHeight - (upper ? 104 + patternHeight : 0);
            s += chordDiagram({ e, x: diagramX ?? x }, diagramY, diagramScale);
            if (!upper && diagramX !== undefined && diagramX !== x)
                s += line(diagramX, header - 36, x, header - 21, '#69727a');
        }
        s += `<g class="note chordSymbol${red}" data-note="${e.i}">${text(x, header, e.chord, 22, color)}</g>`;
        s += `<g class="note chordStack${red}" data-note="${e.i}"><title>${e.chord}</title>`;
        if (mode !== 'tab') {
            const base = e.bass && grandStaff() ? B + staffGap() : B;
            const yOf = (p) => base - (p.d - (e.bass ? 18 : 30)) * 6;
            const bottomY = yOf(e.pitches[0]),
                topY = yOf(e.pitches.at(-1));
            const hollow = e.d >= 2,
                whole = e.d === 4;
            for (let y = base + 12; y <= bottomY; y += 12) s += line(x - 12, y, x + 12, y, color, 1.3);
            for (let y = base - 60; y >= topY; y -= 12) s += line(x - 12, y, x + 12, y, color, 1.3);
            let last = Infinity,
                accidentalY = Infinity,
                column = 0;
            for (const p of e.pitches) {
                const y = yOf(p);
                const cx = last - y === 6 ? x + 12 : x;
                last = cx === x ? y : Infinity;
                if (p.accidental) {
                    column = accidentalY - y < 24 ? column + 1 : 0;
                    accidentalY = y;
                    s += glyph(
                        x - 11 - 10 * column,
                        y,
                        p.accidental === '♯' ? '\uE262' : p.accidental === '♭' ? '\uE260' : '\uE261',
                        accidentalSize,
                        'end'
                    );
                }
                s += `<ellipse cx="${cx}" cy="${y}" rx="${whole ? 8.5 : 7}" ry="4.7" transform="rotate(${whole ? 0 : -17} ${cx} ${y})" fill="${hollow ? 'transparent' : color}" stroke="currentColor" stroke-width="${hollow ? 2 : 1}"/>`;
                if (e.d === 3)
                    s += `<circle cx="${x + 16}" cy="${y - (p.d % 2 ? 0 : 6)}" r="2" fill="currentColor"/>`;
            }
            if (!whole && e.piano && (topY + bottomY) / 2 <= base - 24) {
                s += line(x - 6, topY, x - 6, bottomY + 33, color, 1.6);
            } else if (!whole) {
                const tip = topY - 33;
                s += line(x + 6, bottomY, x + 6, tip, color, 1.6);
                if (e.d < 1) s += glyph(x + 6, tip, e.d === 0.25 ? '\uE242' : '\uE240', 48, 'start');
            }
        }
        if (mode !== 'standard') {
            const top = B + tabTop();
            for (const p of e.pitches) {
                const y = top + (p.string - 1) * stringGap;
                s +=
                    `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="white"/>` +
                    text(x, y + 5, p.fret, 16, color);
            }
            if (mode === 'tab') {
                s += glyph(x, top - 15, rhythmGlyphs[e.d === 3 ? 2 : e.d], 25);
                if (e.d === 3) s += `<circle cx="${x + 9}" cy="${top - 15}" r="1.7" fill="currentColor"/>`;
            }
        }
        if (v('scoreLabels') === 'counts') s += text(x, labelY, rhythmCount(e), 13, color);
        if (e.piano && v('scoreLabels') === 'names')
            s += text(x, labelY, e.pitches.map(name).join(' '), 13, color);
        return s + '</g>';
    }
    const rhythmGlyphs = { 4: '\uE1D2', 2: '\uE1D3', 1: '\uE1D5', 0.5: '\uE1D7', 0.25: '\uE1D9' };
    function drawBar(items, B, labelY) {
        if (items[0].e.piano && !items[0].e.mixed)
            return items.map(({ e, x }) => chordStackSVG(e, x, B, labelY)).join('');
        if (items.some((item) => item.e.mixed)) {
            // Keep beams, ties and slurs within each uninterrupted melody run.
            let s = '',
                start = 0;
            for (const [i, item] of items.entries()) {
                if (!item.e.mixed) continue;
                if (start < i) s += drawBar(items.slice(start, i), B, labelY);
                s += chordStackSVG(item.e, item.x, B, labelY, item.diagramX, item.upper);
                start = i + 1;
            }
            return start < items.length ? s + drawBar(items.slice(start), B, labelY) : s;
        }
        if (items[0].e.chord) return items.map((item) => chordDiagram(item, B)).join('');
        const mode = tabMode();
        if (mode === 'standard') return standardBar(items, B, labelY);
        const combined = mode === 'both';
        let s = combined ? standardBar(items, B, labelY) : '';
        const top = B + tabTop();
        for (const { e, x, tabSize = Infinity } of items) {
            const y = top + (e.rest ? 2 : e.p.string - 1) * stringGap;
            const title = e.rest ? 'Whole-bar rest' : name(e.p) + ', string ' + e.p.string + ', fret ' + e.p.fret;
            s += `<g class="${e.rest ? 'rest' : 'note'} tabNote${isRed(e) ? ' red' : ''}" data-note="${e.i}"><title>${title}</title>`;
            if (e.rest) {
                s += `<rect x="${x - 8}" y="${y}" width="16" height="6" fill="currentColor"/>`;
            } else {
                const size = Math.min(enlarged(e) ? 22 : 18, e.p.fret >= 10 ? tabSize : tabSize * 1.55);
                const width = e.p.fret >= 10 ? size * 1.35 : size * 0.85;
                s += `<rect x="${x - width / 2}" y="${y - 7}" width="${width}" height="14" fill="white"/>`;
                s += text(x, y + size * 0.35, e.p.fret, size, 'currentColor');
                if (!combined) {
                    s += glyph(x, top - 15, rhythmGlyphs[e.d], 25);
                    if (e.tieTo) {
                        const next = items.find((item) => item.e.i === e.i + 1);
                        if (next)
                            s += `<path d="M${x + 5} ${y + 7} Q${(x + next.x) / 2} ${y + 17} ${next.x - 5} ${y + 7}" stroke="currentColor" fill="none"/>`;
                    }
                }
            }
            if (!combined && v('scoreLabels') === 'counts')
                s += text(x, labelY, rhythmCount(e), 13, 'currentColor');
            if (!combined && !e.rest && v('scoreLabels') === 'names')
                s += text(x, labelY, name(e.p), 13, 'currentColor');
            s += '</g>';
        }
        return s;
    }
    function standardBar(items, B, labelY) {
        const { e: first, x: center } = items[0];
        if (first.rest) {
            // A whole-bar rest hangs from the fourth staff line in every meter.
            const counts =
                v('scoreLabels') === 'counts' ? text(center, labelY, rhythmCount(first), 13, 'currentColor') : '';
            return `<g class='rest${isRed(first) ? ' red' : ''}' data-note='${first.i}'><title>Whole-bar rest (${M} beats)</title><rect x='${center - 8}' y='${B - 36}' width='16' height='6' fill='currentColor'/>${grandStaff() ? `<rect x='${center - 8}' y='${B + staffGap() - 36}' width='16' height='6' fill='currentColor'/>` : ''}${counts}</g>`;
        }
        let s = '',
            beams = '',
            stems = new Map();
        if (c('beams')) {
            for (let j = 0; j < items.length;) {
                if (items[j].e.d >= 1) {
                    j++;
                    continue;
                }
                const start = j,
                    b = Math.floor(items[j].e.local);
                while (
                    j < items.length &&
                    items[j].e.d < 1 &&
                    Math.floor(items[j].e.local) === b &&
                    bottom(items[j].e) === bottom(items[start].e)
                )
                    j++;
                const g = items.slice(start, j);
                if (g.length < 2) continue;
                const down = g.reduce((a, it) => a + it.e.p.d - bottom(it.e), 0) / g.length >= 4,
                    sign = down ? 1 : -1,
                    ys = g.map((it) => pitchY(it.e, B)),
                    x0 = g[0].x + (down ? -6 : 6),
                    x1 = g.at(-1).x + (down ? -6 : 6),
                    slope = Math.max(-0.22, Math.min(0.22, (ys.at(-1) - ys[0]) / (x1 - x0))),
                    raw = ys.map((y, k) => y - slope * (g[k].x - g[0].x)),
                    y0 = (down ? Math.max(...raw) : Math.min(...raw)) + sign * 34,
                    by = (x) => y0 + slope * (x - x0);
                const xs = g.map((it) => it.x + stemOffset(down));
                g.forEach((it, k) => stems.set(it.e.i, { down, y: by(xs[k]) }));
                beams += line(xs[0], by(xs[0]), xs.at(-1), by(xs.at(-1)), '#20242a', 4.2);
                for (let k = 0; k < g.length; k++) {
                    if (g[k].e.d !== 0.25) continue;
                    const x = xs[k];
                    if (k + 1 < g.length && g[k + 1].e.d === 0.25) {
                        const X = xs[k + 1];
                        beams += line(x, by(x) - sign * 7, X, by(X) - sign * 7, '#20242a', 4);
                    } else if (k === 0 || g[k - 1].e.d !== 0.25) {
                        const X = x + (k === g.length - 1 ? -1 : 1) * Math.min(11, (x1 - x0) / 3);
                        beams += line(x, by(x) - sign * 7, X, by(X) - sign * 7, '#20242a', 4);
                    }
                }
            }
        }
        for (const it of items) s += head(it, B, labelY, stems.get(it.e.i));
        s += beams;
        for (let j = 0; j < items.length; j++) {
            const it = items[j],
                e = it.e,
                y = pitchY(e, B);
            if (e.tieTo && j + 1 < items.length) {
                const X = items[j + 1].x - 8,
                    x = it.x + 8,
                    side = (stems.get(e.i)?.down ?? e.p.d - bottom(e) >= 4) ? -1 : 1,
                    Y = y + side * 8;
                s += `<path d='M${x} ${Y} Q${(x + X) / 2} ${Y + side * 14} ${X} ${Y}' fill='none' stroke='#222' stroke-width='1.7'/>`;
            }
            if (e.slurEnd !== null) {
                const k = items.findIndex((q) => q.e.i === e.slurEnd);
                if (k > j) s += slurPath(items.slice(j, k + 1), B, stems);
            }
        }
        return s;
    }
    function metrics() {
        if (v('inst') === 'piano' && pianoChords()) return { B: 118, H: 166 + staffGap() };
        if (tabMode() === 'chords') {
            const pattern = v('chordStyle') !== 'together';
            const labels = v('scoreLabels');
            const extraRow = v('chordStyle') === 'sixteenth' && chordLength(v('chordDuration'), M) > 2 ? 40 : 0;
            return {
                B: 90,
                H: pattern ? (labels === 'names' ? 254 : 236) + extraRow : labels === 'none' ? 184 : 204,
            };
        }
        const [lo, hi] = v('range').split(',').map(Number);
        const mixed = v('guitarPractice') === 'mixed' && guitar();
        const diagrams = mixed && c('mixDiagrams');
        const scrollingDiagrams = diagrams && horizontalScrollMode() && v('spacing') === 'proportional';
        const stagger = scrollingDiagrams && staggerDiagrams(scrollWidth());
        const patternHeight = diagrams ? mixedPatternHeight() * (scrollingDiagrams ? 0.8 : 0.62) : 0;
        const diagramSpace = scrollingDiagrams ? 138 : 106;
        const extra =
            v('inst') === 'piano' && pianoMixed()
                ? 18
                : diagrams
                  ? diagramSpace + patternHeight + (stagger ? 104 + patternHeight : 0)
                  : mixed
                    ? 32
                    : 0;
        const B = Math.max(
            extra + (tabMode() === 'tab' ? 108 : 100),
            tabMode() === 'tab' ? 0 : 60 + (hi - bottom()) * 6
        );
        const below =
            tabMode() === 'standard'
                ? Math.max(52, ((grandStaff() ? 18 : bottom()) - (mixed ? Math.min(lo, 23) : lo)) * 6 + 36)
                : 32;
        const H = B + staffGap() + below + (v('scoreLabels') !== 'none' ? 18 : 0);
        return { B, H };
    }
    const enlargement = 1.2;
    function measuresPerSystem() {
        const limit = n('barsper');
        if (!chordPractice()) return limit;
        const changes = Math.ceil(M / chordLength(v('chordDuration'), M));
        const fit = Math.floor((paper.clientWidth || 360) / (changes * 138));
        return Math.max(1, Math.min(limit, fit));
    }
    const adaptivePage = () => c('zoom') || v('systems') === 'fill';
    // Keep one copy of each generated event. Pages reference the original bars, not SVG snapshots.
    let pageKey = '',
        pageIndex = 0;
    const verticalWindowSystems = 24,
        verticalWindowStep = 8;
    let verticalStartSystem = 0,
        verticalRenderedRows = 0,
        verticalScrollAdjusting = false,
        verticalShuffleTarget = null,
        verticalShuffleAnimation = 0,
        verticalShufflePreviewing = false,
        verticalShufflePreviewOrigin = null,
        verticalUserScrollUntil = 0,
        verticalLastScrollTop = 0,
        verticalSelectedBar = null,
        verticalResumeBar = null,
        verticalTouchDown = null,
        verticalTouchTap = null,
        suppressVerticalTouchClick = false,
        verticalTouchClickTimer = 0;
    const pages = [];
    function systemsPerPage() {
        if (!adaptivePage()) return n('systems');
        const scale = c('zoom') ? enlargement : 1;
        const fit = Math.max(1, Math.floor(paper.clientHeight / (metrics().H * scale)));
        return v('systems') === 'fill' ? fit : Math.min(fit, n('systems'));
    }
    function targetWidth() {
        const width = paper.clientWidth || 360;
        return c('zoom') ? width / enlargement : Math.max(280, width);
    }
    function systemWidth(group) {
        const widths = group.map(needed);
        return v('spacing') === 'traditional'
            ? widths.reduce((a, b) => a + b, 0)
            : group.length * Math.max(...widths);
    }
    function pageWidth(sets, vertical = false) {
        const base = v('systems') === 'fill' ? sets.slice(0, systemsPerPage()) : sets;
        if (!vertical && v('spacing') !== 'traditional') {
            const columns = sets[0]?.length || 1;
            const widest = Math.max(0, ...base.flat().map(needed));
            return Math.max(targetWidth(), prefixWidth(showKeySignature()) + 16 + columns * widest);
        }
        return Math.max(
            targetWidth(),
            ...base.map((group) => prefixWidth(showKeySignature()) + 16 + systemWidth(group))
        );
    }
    function packPage(first, index) {
        const initialRows = systemsPerPage();
        const sets = [],
            limit = measuresPerSystem();
        const barLimit = loadedSection ? loadedSection.bars.length : Infinity;
        let rows = loadedSection ? Math.min(initialRows, Math.max(0, barLimit - first)) : initialRows;
        let next = first;
        const equal = v('spacing') !== 'traditional';
        const available = c('zoom') ? targetWidth() - (prefixWidth(showKeySignature()) + 16) : Infinity;
        let columns = Math.min(limit, barLimit - first);
        if (equal && c('zoom')) {
            // A narrower grid changes which measures belong to this page. Check each
            // candidate against its own bars, without consuming the next page's music.
            for (; columns > 1; columns--) {
                const end = Math.min(barLimit, first + rows * columns);
                let i = first;
                while (i < end && needed(barAt(i)) * columns <= available) i++;
                if (i === end) break;
            }
        }
        let extraBarWidth = Infinity;
        for (let r = 0; r < rows && next < barLimit; r++) {
            const group = [barAt(next++)];
            while (group.length < columns && next < barLimit) {
                const bar = barAt(next);
                if (!equal && systemWidth([...group, bar]) > available) break;
                group.push(bar);
                next++;
            }
            if (r >= initialRows && equal && group.some((bar) => needed(bar) > extraBarWidth)) {
                next -= group.length;
                break;
            }
            sets.push(group);
            if (v('systems') === 'fill' && sets.length === initialRows) {
                // Lock the original staff size before using the remaining vertical space.
                const width = pageWidth(sets);
                extraBarWidth = (width - prefixWidth(showKeySignature()) - 16) / columns;
                const renderedHeight = (metrics().H * (paper.clientWidth || 360)) / width;
                rows = Math.max(1, Math.floor(paper.clientHeight / renderedHeight));
            }
        }
        return { first, next, index, sets };
    }
    function packedAt(index) {
        while (pages.length <= index) {
            pages.push(packPage(pages.at(-1)?.next ?? 0, pages.length));
        }
        return pages[index];
    }
    function currentPage() {
        const key = [
            paper.clientWidth,
            paper.clientHeight,
            v('systems'),
            v('barsper'),
            v('spacing'),
            v('scoreLabels'),
            tabMode(),
            c('mixDiagrams'),
            c('zoom'),
        ].join('|');
        if (key !== pageKey) {
            pageKey = key;
            pages.length = pageIndex = 0;
        }
        const m = measure();
        while (pageIndex && m < packedAt(pageIndex).first) pageIndex--;
        while (m >= packedAt(pageIndex).next) pageIndex++;
        return packedAt(pageIndex);
    }
    function pageSystems(p) {
        if (adaptivePage()) return packedAt(p).sets;
        const bpr = measuresPerSystem(),
            rows = systemsPerPage(),
            first = p * bpr * rows;
        if (loadedSection) {
            const groups = [];
            for (let r = 0; r < rows && first + r * bpr < loadedSection.bars.length; r++) {
                const group = [];
                for (let j = 0; j < bpr && first + r * bpr + j < loadedSection.bars.length; j++) {
                    group.push(barAt(first + r * bpr + j));
                }
                groups.push(group);
            }
            return groups;
        }
        return Array.from({ length: rows }, (_, r) =>
            Array.from({ length: bpr }, (_, j) => barAt(first + r * bpr + j))
        );
    }
    function verticalSystems() {
        const bpr = measuresPerSystem(),
            first = verticalStartSystem * bpr;
        const end = loadedSection ? loadedSection.bars.length : Infinity,
            sets = [];
        for (let r = 0; r < verticalWindowSystems && first + r * bpr < end; r++) {
            const group = [];
            for (let j = 0; j < bpr && first + r * bpr + j < end; j++) group.push(barAt(first + r * bpr + j));
            if (group.length) sets.push(group);
        }
        return sets;
    }
    function repeatSign(x, y, direction, height = 48) {
        const label = direction === 1 ? 'Start repeat' : 'End repeat';
        const heavy = x + direction * 2,
            thin = x + direction * 7,
            dots = x + direction * 13;
        return (
            `<g class="repeatSign"><title>${label}</title>` +
            line(heavy, y - height, heavy, y, '#20262a', 4) +
            line(thin, y - height, thin, y, '#20262a', 1.5) +
            `<circle cx="${dots}" cy="${y - height / 2 - 6}" r="2.2"/><circle cx="${dots}" cy="${y - height / 2 + 6}" r="2.2"/></g>`
        );
    }
    function repeatMark(bar, x, w, bottomY) {
        const selected = repeatEnabled && loop && bar.number >= loop.first && bar.number < loop.end;
        const hovered = !repeatEnabled && !running && verticalSelectedBar === bar.number;
        const signs = (at, direction) =>
            bar.notes[0].chord && !bar.notes[0].mixed && !bar.notes[0].piano
                ? repeatSign(at, bottomY + 55, direction, 98)
                : (tabMode() === 'tab' ? '' : repeatSign(at, bottomY, direction)) +
                  (grandStaff() ? repeatSign(at, bottomY + staffGap(), direction) : '') +
                  (tabMode() === 'standard' ? '' : repeatSign(at, bottomY + staffGap(), direction, 5 * stringGap));
        const markClass = repeatEnabled
            ? `repeatMark${selected ? ' selected' : ''}`
            : `barHit${hovered ? ' selectedBar' : ''}`;
        return (
            `<rect data-bar="${bar.number}" class="${markClass}" x="${x}" y="${bottomY - 62}" width="${w}" height="${bar.notes[0].chord && !bar.notes[0].mixed && !bar.notes[0].piano ? 154 : 88 + staffGap()}" rx="4"/>` +
            (repeatEnabled && bar.number === loop?.first ? signs(x, 1) : '') +
            (repeatEnabled && bar.number + 1 === loop?.end ? signs(x + w, -1) : '')
        );
    }
    function renderPage(p, overrideSets = null, vertical = false) {
        const sets = overrideSets ?? pageSystems(p),
            rows = sets.length;
        const equal = v('spacing') !== 'traditional';
        const width = paper.clientWidth || 360;
        const aligned = equal && !vertical;
        const W = pageWidth(sets, vertical);
        const { B, H } = metrics();
        const step =
            !vertical && v('systems') === 'fill' ? Math.max(H, (paper.clientHeight * W) / width / rows) : H;
        let s = '';
        for (let r = 0; r < rows; r++) {
            const group = sets[r],
                total = systemWidth(group);
            const showKey = showKeySignature(),
                L = prefixWidth(showKey);
            // A wide extra line must not reduce the size of the other systems.
            const lineWidth = aligned ? W : Math.max(W, L + 16 + total);
            const columnWidth = (lineWidth - 10 - L) / (aligned ? sets[0].length : group.length);
            const R = aligned ? L + columnWidth * group.length : lineWidth - 10;
            const scale = W / lineWidth;
            const y = B + r * step + (step - H) / 2;
            if (scale < 1) {
                const center = (r + 0.5) * step;
                s += `<g transform="translate(0 ${center * (1 - scale)}) scale(${scale})">`;
            }
            let x = L;
            s += drawStaves(R, y, r === 0 && (vertical || p === 0), showKey, ghostKeyEnabled() && showKey);
            for (const bar of group) {
                const w = equal ? columnWidth : ((R - L) * needed(bar)) / total;
                s += repeatMark(bar, x, w, y);
                if (c('numbers')) s += text(x + 3, y - 72, bar.number + 1, 11, '#69727a', 'start');
                s += drawBar(layout(bar, x, w), y, y - B + H - 12);
                x += w;
                if (c('bars')) s += barline(x, y);
            }
            if (scale < 1) s += '</g>';
        }
        return { W, H: step * rows, s };
    }
    function renderVertical() {
        const sets = verticalSystems();
        verticalRenderedRows = sets.length;
        return renderPage(0, sets, true);
    }
    function renderScroll() {
        const L = prefixWidth(showKeySignature()),
            { B, H } = metrics(),
            h = H + 20;
        const width = paper.clientWidth || 360,
            height = paper.clientHeight || 300;
        // When height limits the scale, show more measures across the available width.
        const scale = Math.min(c('zoom') ? enlargement : 1, height / h);
        const W = Math.max(L + 145, width / scale),
            marker = L + (W - L) * 0.35;
        const m = measure(),
            bar = barAt(m),
            local = pos - m * M;
        const ghost = ghostKeyEnabled(),
            showKey = showKeySignature();
        const w0 = scrollWidth(bar),
            its = layout(bar, 0, w0, true);
        let i = 0;
        while (i + 1 < its.length && its[i + 1].e.local <= local) i++;
        const a = its[i],
            b = its[i + 1];
        const nextX = b ? b.x : layout(barAt(m + 1), w0, scrollWidth(barAt(m + 1)), true)[0].x;
        const vx =
            local < 0
                ? a.x + local * 55
                : reduced()
                  ? a.x
                  : a.x + (nextX - a.x) * Math.max(0, Math.min(1, (local - a.e.local) / a.e.d));
        let s =
            `<defs><clipPath id='clip'><rect x='${L}' y='0' width='${W - L}' height='${h}'/></clipPath></defs><rect x='${marker - 12}' y='18' width='24' height='${h - 29}' rx='4' fill='#e1f0ec'/>` +
            drawStaves(W, B + 12, true, showKey, ghost && showKey) +
            line(marker, 19, marker, h - 11, '#23786e') +
            text(marker, 12, 'PLAY', 10, '#23786e') +
            `<g clip-path='url(#clip)'>`;
        let first = m,
            origin = 0;
        while (first > 0 && marker + origin - vx > L) {
            first--;
            origin -= scrollWidth(barAt(first));
        }
        for (let k = first; marker + origin - vx <= W + 40; k++) {
            const br = barAt(k),
                x = marker + origin - vx,
                w = scrollWidth(br);
            if (x + w > L - 30) {
                s += repeatMark(br, x, w, B + 12);
                if (c('numbers')) s += text(x + 5, B - 60, k + 1, 11, '#69727a', 'start');
                s += drawBar(layout(br, x, w, true, k), B + 12, h - 10);
                if (c('bars')) s += barline(x + w, B + 12);
            }
            origin += w;
        }
        return { W, H: h, s: s + '</g>' };
    }
    function verticalRowHeight() {
        return verticalRenderedRows ? svg.getBoundingClientRect().height / verticalRenderedRows : 0;
    }
    // Keep the whole current row and a complete row of lookahead visible.
    // Advance the lower bound through the beat so a slow shuffle cannot lag
    // behind playback. With only two rows of space, move at the row boundary.
    function playbackScrollTop(requested, row) {
        if (!row) return requested;
        const perSystem = measuresPerSystem();
        const system = Math.floor(measure() / perSystem);
        const progress = Math.min(1, Math.max(0, pos / (M * perSystem) - system));
        const latest = Math.floor(system * row);
        const earliest = Math.ceil((system + 2 + progress) * row - paper.clientHeight);
        return Math.max(0, Math.min(latest, Math.max(earliest, requested)));
    }
    function keepPlaybackVisible() {
        const system = Math.floor(measure() / measuresPerSystem());
        if (system < verticalStartSystem || system + 1 >= verticalStartSystem + verticalRenderedRows) {
            const start = Math.min(maximumVerticalStart(), Math.max(0, system - verticalWindowStep));
            if (start !== verticalStartSystem) {
                cancelVerticalShuffleAnimation();
                verticalStartSystem = start;
                draw(true);
            }
        }
        const top = playbackScrollTop(paper.scrollTop, verticalRowHeight());
        if (Math.abs(top - paper.scrollTop) > 0.5) {
            setVerticalScrollTop(top);
            if (smartFollow) smartFollow.lastTop = paper.scrollTop;
        }
    }
    function maximumVerticalStart() {
        return loadedSection
            ? Math.max(0, Math.ceil(loadedSection.bars.length / measuresPerSystem()) - verticalWindowSystems)
            : Infinity;
    }
    let smartFollow = null;
    let verticalFollowStart = null,
        verticalFollowTop = 0;
    function setVerticalScrollTop(value) {
        verticalScrollAdjusting = true;
        paper.scrollTop = Math.max(0, value);
        verticalLastScrollTop = paper.scrollTop;
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                verticalScrollAdjusting = false;
            })
        );
    }
    function setVerticalCurrentBar(barNumber) {
        const note = barAt(barNumber).notes[0];
        if (!note) return;
        verticalResumeBar = barNumber;
        pos = barNumber * M;
        active = note.i;
        started = true;
        nextAudio = active;
        audioShift = 0;
        smartFollow = null;
        verticalFollowStart = null;
        verticalFollowTop = 0;
        verticalShuffleTarget = null;
        verticalSelectedBar = null;
        status();
        draw(true);
    }
    function cancelVerticalShuffleAnimation() {
        if (verticalShuffleAnimation) cancelAnimationFrame(verticalShuffleAnimation);
        verticalShuffleAnimation = 0;
        verticalShufflePreviewing = false;
    }
    function cancelVerticalShuffleForUser() {
        verticalShufflePreviewOrigin = null;
        cancelVerticalShuffleAnimation();
    }
    function animateVerticalShuffle(target, preview = false) {
        cancelVerticalShuffleAnimation();
        const start = paper.scrollTop;
        const destination = Math.min(Math.max(0, target), Math.max(0, paper.scrollHeight - paper.clientHeight));
        if (Math.abs(destination - start) < 1) return;
        verticalShufflePreviewing = preview;
        const startedAt = performance.now(),
            duration = n('shuffleDuration') * 1000;
        function step(now) {
            if ((!preview && !running) || (preview && (running || countIn)) || !shuffleMode()) {
                verticalShuffleAnimation = 0;
                verticalShufflePreviewing = false;
                return;
            }
            const progress = Math.min(1, (now - startedAt) / duration);
            const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
            const next = start + (destination - start) * eased;
            paper.scrollTop = preview ? next : playbackScrollTop(next, verticalRowHeight());
            if (progress < 1) verticalShuffleAnimation = requestAnimationFrame(step);
            else {
                verticalShuffleAnimation = 0;
                verticalShufflePreviewing = false;
            }
        }
        verticalShuffleAnimation = requestAnimationFrame(step);
    }
    function shiftVerticalWindow(delta) {
        const row = verticalRowHeight();
        if (!row) return false;
        const globalTop = paper.scrollTop / row;
        const next = Math.max(
            0,
            Math.min(maximumVerticalStart(), Math.floor(globalTop), verticalStartSystem + delta)
        );
        if (next === verticalStartSystem) return false;
        verticalStartSystem = next;
        draw(true);
        setVerticalScrollTop(globalTop * (verticalRowHeight() || row));
        return true;
    }
    function topVisibleVerticalSystem() {
        const row = verticalRowHeight();
        return row ? Math.floor((paper.scrollTop + row - 1) / row) : 0;
    }
    function beginVerticalFollow() {
        verticalFollowStart = pos / (M * measuresPerSystem());
        const row = verticalRowHeight();
        verticalFollowTop = row ? paper.scrollTop / row : 0;
    }
    function seekVerticalToBar(barNumber, force = false) {
        if (loadedSection && barNumber >= loadedSection.bars.length) return;
        const note = barAt(barNumber).notes[0];
        if (!note || (!force && measure() === barNumber) || (force && Math.abs(pos - barNumber * M) < 0.001))
            return;
        const resume = running;
        if (resume) pause();
        else halt();
        if (repeatEnabled && !loadedSection) setRepeatMode(false);
        pos = barNumber * M;
        active = note.i;
        started = true;
        nextAudio = active;
        audioShift = 0;
        if (resume) {
            beginVerticalFollow();
            running = true;
            anchor = clock() - pos * beat;
            lastFrame = 0;
            requeue();
            timer = setInterval(schedule, 25);
            raf = requestAnimationFrame(tick);
        }
        status();
        draw(true);
    }
    function alignVerticalPlayhead() {
        if (!verticalMode() || countIn) return;
        const topSystem = topVisibleVerticalSystem(),
            firstBar = topSystem * measuresPerSystem();
        const note = active >= 0 ? svg.querySelector(`[data-note="${active}"]`) : null;
        const noteAboveView = note && note.getBoundingClientRect().bottom < paper.getBoundingClientRect().top;
        const playheadAboveSystem = active >= 0 ? events[active]?.measure < topSystem : measure() < firstBar;
        if ((!noteAboveView && !playheadAboveSystem) || (loadedSection && firstBar >= loadedSection.bars.length))
            return;
        seekVerticalToBar(firstBar);
    }
    function smartScrollProgress(note, position) {
        if (note.chord && note.local + note.d < M) return null;
        if (!note.rest && !note.chord && note.d !== 4) return null;
        // Finish before the next attack. Musical time keeps the motion in sync with tempo changes.
        const t = Math.max(0, Math.min(1, (position - note.b) / (note.d * 0.9)));
        return t * t * (3 - 2 * t);
    }
    function readingTop(system, row) {
        // Place the center of the staff a third of the way down the viewport.
        return Math.max(0, system - Math.max(0, paper.clientHeight / row / 3 - 0.5));
    }
    function followSmartScroll(row, catchUp = false) {
        const note = events[active];
        const end = loop?.end ?? loadedSection?.bars.length ?? Infinity;
        const eligible = note && (!note.chord || (shuffleMode() && c('smartScroll')));
        const progress = eligible && note.measure + 1 < end ? smartScrollProgress(note, pos) : null;
        if (progress === null) {
            smartFollow = null;
            return false;
        }
        if (smartFollow?.note !== note) {
            // Decide once at the onset so a long shuffle cannot trigger a second move mid-hold.
            const start = paper.scrollTop / row;
            // A mid-system hold must leave the rest of that system visible.
            const nextSystem = Math.floor((note.measure + 1) / measuresPerSystem());
            const target = catchUp ? readingTop(nextSystem, row) : Math.min(start + 1, nextSystem);
            const skip = !!verticalShuffleAnimation || (target - start) * row < 1;
            smartFollow = { note, skip, start, target, lastTop: paper.scrollTop };
        }
        if (smartFollow.skip) return false;
        const top = smartFollow.start + (smartFollow.target - smartFollow.start) * progress;
        // Keep the rendered window around the playhead, including after a repeat wraps.
        if (
            top < verticalStartSystem ||
            top + paper.clientHeight / row >= verticalStartSystem + verticalRenderedRows - 1
        ) {
            const next = Math.min(maximumVerticalStart(), Math.max(0, Math.floor(top) - verticalWindowStep));
            if (next !== verticalStartSystem) {
                verticalStartSystem = next;
                draw(true);
            }
        }
        const destination = top * verticalRowHeight();
        if (Math.abs(paper.scrollTop - destination) > 0.5) paper.scrollTop = destination;
        smartFollow.lastTop = paper.scrollTop;
        verticalLastScrollTop = paper.scrollTop;
        return true;
    }
    function followVerticalPlayback() {
        if (!verticalMode() || !running) return;
        if (shuffleMode()) {
            followVerticalShuffle();
            return;
        }
        const row = verticalRowHeight();
        if (!row) return;
        const systemPosition = pos / (M * measuresPerSystem());
        if (verticalFollowStart === null) beginVerticalFollow();
        if (systemPosition < verticalFollowStart) {
            beginVerticalFollow();
            return;
        }
        const catchUp = scrollHoldsEnabled();
        if (catchUp && followSmartScroll(row, true)) return;
        const movement = catchUp
            ? systemPosition - paper.clientHeight / row / 3 - verticalFollowTop
            : systemPosition - verticalFollowStart - 2;
        if (movement <= 0) return;
        const desiredTop = verticalFollowTop + movement;
        if (catchUp && desiredTop * row <= paper.scrollTop) return;
        const visibleRows = paper.clientHeight / row;
        const windowBuffer = Math.max(0, (verticalRenderedRows - visibleRows) / 2);
        const nextStart = Math.max(0, Math.min(maximumVerticalStart(), Math.floor(desiredTop - windowBuffer)));
        if (nextStart !== verticalStartSystem) shiftVerticalWindow(nextStart - verticalStartSystem);
        const scrollTop = Math.max(0, desiredTop * row);
        if (Math.abs(paper.scrollTop - scrollTop) > 0.5) paper.scrollTop = scrollTop;
    }
    function scrollVerticalShuffleSystem(system, preview = false) {
        const row = verticalRowHeight();
        if (!row) return;
        const visibleRows = paper.clientHeight / row;
        const requiredStart = Math.ceil(system - (verticalRenderedRows - visibleRows));
        const nextStart = Math.max(
            verticalStartSystem,
            Math.min(maximumVerticalStart(), Math.floor(paper.scrollTop / row), requiredStart)
        );
        if (nextStart > verticalStartSystem) shiftVerticalWindow(nextStart - verticalStartSystem);
        animateVerticalShuffle(system * row, preview);
    }
    function followVerticalShuffle() {
        const row = verticalRowHeight();
        if (!row) return;
        const catchUp = scrollHoldsEnabled();
        if ((catchUp || c('smartScroll')) && followSmartScroll(row, catchUp)) return;
        const currentSystem = Math.floor(measure() / measuresPerSystem());
        const lastVisible = Math.floor((paper.scrollTop + paper.clientHeight) / row) - 1;
        const secondLastVisible = Math.max(0, lastVisible - 1);
        if (currentSystem < secondLastVisible) {
            verticalShuffleTarget = null;
            return;
        }
        if (verticalShuffleTarget === currentSystem) return;
        verticalShuffleTarget = currentSystem;
        scrollVerticalShuffleSystem(catchUp ? readingTop(currentSystem, row) : currentSystem);
    }
    function apply(data) {
        const vertical = verticalMode(),
            width = paper.clientWidth || 360,
            height = paper.clientHeight || 300;
        paper.classList.toggle('horizontalScroll', horizontalScrollMode());
        paper.classList.toggle('verticalScroll', vertical);
        svg.setAttribute('viewBox', `0 0 ${data.W} ${data.H}`);
        const rowHeight = vertical && verticalRenderedRows ? data.H / verticalRenderedRows : 0;
        const rowsToFit = Math.min(2, verticalRenderedRows);
        const fit = rowHeight
            ? Math.min(width / data.W, Math.max(1, height - 3) / (rowsToFit * rowHeight))
            : Math.min(width / data.W, height / data.H);
        const displayWidth = horizontalScrollMode() ? width : Math.min(width, data.W * fit);
        stage.style.width = displayWidth + 'px';
        stage.style.marginLeft = Math.max(0, (width - displayWidth) / 2) + 'px';
        stage.style.marginTop =
            vertical && verticalRenderedRows
                ? ((verticalStartSystem * data.H) / verticalRenderedRows) * fit + 'px'
                : '0px';
        svg.innerHTML = data.s;
    }
    function highlightPattern(index, elapsedBeats) {
        const style = v(events[index]?.mixed ? 'mixStrum' : 'chordStyle');
        const slot = Math.floor(elapsedBeats * patternSlots(style));
        const selector = `[data-note="${index}"] .patternStep[data-slot="${slot}"]`;
        if (svg.querySelector(selector + '.current')) return;
        for (const step of svg.querySelectorAll('.patternStep.current')) step.classList.remove('current');
        for (const step of svg.querySelectorAll(selector)) step.classList.add('current');
    }
    function draw(force = false) {
        const p = section(),
            sig = [
                v('mode'),
                p,
                c('largeHighlight') ? active : '',
                paper.clientWidth,
                paper.clientHeight,
                v('spacing'),
                c('beams'),
                v('scoreLabels'),
                v('format'),
                c('bars'),
                c('numbers'),
                c('zoom'),
            ].join('|'),
            changed = p !== seen;
        if (horizontalScrollMode() || force || sig !== signature) {
            apply(page() ? renderPage(p) : verticalMode() ? renderVertical() : renderScroll());
            signature = sig;
            if (changed) {
                seen = p;
                if (!verticalMode()) paper.scrollLeft = paper.scrollTop = 0;
            }
        } else {
            for (const el of svg.querySelectorAll('[data-note]')) {
                const e = get(Number(el.dataset.note));
                if (e) el.classList.toggle('red', isRed(e));
            }
        }
        const current = events[active];
        if (current?.chord && !current.piano && (!current.mixed || c('mixDiagrams'))) {
            highlightPattern(active, pos - current.b);
        } else if (mixedPractice()) {
            svg.querySelector('.patternStep.current')?.classList.remove('current');
        }
    }
    function instrumentLabel() {
        const instrument = presets[v('inst')]?.[0];
        const sample = sampleInstrument();
        if (v('source') === 'sample' && !unavailableSamples.has(sample)) {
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
            (loadedSection?.library
                ? loadedSection.name + ' · ' + $('key').selectedOptions[0].textContent
                : exercise) +
            ' · ' +
            M +
            '/4 · ' +
            displayMode +
            ' · ' +
            audioMode;
        $('heading').title = $('heading').textContent;
    }
    function mixedPreview() {
        const count = n('mixCount'),
            placement = v('mixPlacement'),
            length = v('mixLength');
        const rate = {
            10: 'every tenth measure',
            25: 'every fourth measure',
            50: 'every other measure',
            75: 'three out of four measures',
            100: 'every measure',
        }[v('mixFrequency')];
        const what = count + (count === 1 ? ' chord' : ' chords');
        const where = { start: 'at the start', end: 'at the end', random: 'at random positions' }[placement];
        if (length === 'rhythm')
            return 'In ' + rate + ', play ' + what + ' ' + where + ', following the selected rhythm.';
        const beats = length === 'bar' ? M : Number(length);
        const first = placement === 'end' ? M - beats * count + 1 : 1;
        const starts = Array.from({ length: count }, (_, i) => first + beats * i);
        const timing =
            placement === 'random' && count * beats < M
                ? where
                : 'on beat' + (count > 1 ? 's ' : ' ') + new Intl.ListFormat('en').format(starts.map(String));
        return (
            'In ' +
            rate +
            ', start ' +
            what +
            ' ' +
            timing +
            '. Hold each for ' +
            beats +
            (beats === 1 ? ' beat.' : ' beats.')
        );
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
    function describe() {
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
        const inLibrary = !!loadedSection?.library;
        $('musicSource').value = inLibrary ? 'library' : loadedSection ? 'saved' : 'generated';
        refreshMusicPicker();
        $('libraryFields').hidden = !inLibrary;
        $('settingsRhythm').hidden = inLibrary;
        $('reset').textContent = inLibrary ? 'Return to generated exercises' : '↻ Start New Session';
        $('pianoSettings').hidden = inLibrary || v('inst') !== 'piano';
        $('guitarSettings').hidden = inLibrary || !guitar();
    }

    function updatePracticeControls(piano, chords, mixed) {
        $('pianoChordSettings').hidden = !piano && !pianoMixed();
        $('settingsMelody').hidden = loadedSection?.library || chords;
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
        if (mixed) $('mixPreview').textContent = mixedPreview();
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
            (!mixed && M === 3 && v('chordDuration') === 'two' ? ' — In 3/4, change on beats 1 and 3.' : '');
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
            const [lo, hi] = v('range').split(',').map(Number);
            const outsideKey =
                !loadedSection &&
                v('key') !== 'Chromatic' &&
                pool.length &&
                pool.every((p) => !inScale(p.d) || p.a !== keyAcc(p.d));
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
        $('shufflePreview').disabled = !shuffleMode() || running || !!countIn;
        $('format').parentElement.hidden = $('format').disabled;
    }

    function updateAudioControls() {
        $('guitarAudio').hidden = !guitar();
        $('soundSettings').hidden = v('audio') === 'silent';
        $('tone').parentElement.hidden = guitar() || v('source') !== 'synth';
        $('hear').disabled = v('audio') === 'silent';
        $('accent').disabled = !c('metro');
        $('pianoPedal').disabled = v('inst') !== 'piano' || v('source') !== 'sample';
        $('pianoPedal').parentElement.hidden = $('pianoPedal').disabled;
        $('accent').parentElement.hidden = !c('metro');
    }
    function status() {
        const s = countIn
            ? countIn.visual
                ? 'Count-in ' + countIn.remaining
                : 'Count-in'
            : running
              ? 'Playing'
              : started
                ? 'Paused'
                : 'Ready';
        if ($('status').textContent !== s) $('status').textContent = s;
        $('start').textContent = running || countIn ? 'Ⅱ Pause' : started ? '▶ Resume' : '▶ Start';
        $('position').textContent =
            (continuous() ? '' : (page() ? 'Page ' : 'System ') + (section() + 1) + ' · ') +
            'Measure ' +
            (measure() + 1) +
            (pos >= loopStart() ? ' · Beat ' + (Math.floor(pos % M) + 1) : '');
        if (repeatEnabled && !loop) $('position').textContent = 'Tap a bar or drag across bars';
        if (countIn?.visual) {
            $('countdown').textContent = countIn.remaining;
            $('countdown').hidden = false;
        }
        $('start').disabled = starting || (repeatEnabled && !loop);
        $('repeat').disabled = starting || !!countIn;
        $('saveSection').disabled = starting || !savedSectionsReady || !loop;
        $('pageNav').hidden = !page();
        $('shufflePreview').disabled = !shuffleMode() || running || !!countIn;
        $('prevPage').disabled = starting || !page() || section() === 0;
        $('nextPage').disabled = starting || (!!loadedSection && page() && !pageSystems(section() + 1).length);
        const slider = $('tempo');
        const fraction = (slider.valueAsNumber - slider.min) / (slider.max - slider.min);
        slider.style.setProperty('--tempo-fill', fraction * 100 + '%');
        $('slower').disabled = fraction <= 0;
        $('faster').disabled = fraction >= 1;
    }
    // Keep the cue outside the SVG, which horizontal scroll mode rebuilds every frame.
    const playbackCue = $('playbackCue');
    let countIn = null;
    function clearCountIn() {
        countIn = null;
        $('countdown').hidden = true;
        playbackCue.hidden = true;
    }
    function updatePlaybackCue(progress) {
        if (!countIn.resume || active < 0) return;
        const current = svg.querySelector(`[data-note="${active}"]`);
        const symbol = current?.querySelector('ellipse') ?? current?.querySelector('rect');
        if (!symbol) {
            playbackCue.hidden = true;
            return;
        }
        const box = symbol.getBoundingClientRect(),
            origin = stage.getBoundingClientRect();
        const diameter = Math.max(34, box.width + 22);
        playbackCue.style.width = playbackCue.style.height = diameter + 'px';
        playbackCue.style.left = box.left - origin.left + box.width / 2 + 'px';
        playbackCue.style.top = box.top - origin.top + box.height / 2 + 'px';
        playbackCue.style.opacity = Math.min(1, (1 - progress) * 2);
        playbackCue.hidden = false;
    }
    function halt() {
        clearCountIn();
        running = false;
        clearInterval(timer);
        cancelAnimationFrame(raf);
        stopSounds();
    }
    const guide = $('guide');
    const helpTabs = [...guide.querySelectorAll('[role="tab"]')];
    function selectHelpTab(selected) {
        for (const tab of helpTabs) {
            const active = tab === selected;
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            $(tab.getAttribute('aria-controls')).hidden = !active;
        }
    }
    for (const tab of helpTabs) {
        tab.addEventListener('click', () => selectHelpTab(tab));
        tab.addEventListener('keydown', (event) => {
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next =
                event.key === 'Home'
                    ? helpTabs[0]
                    : event.key === 'End'
                      ? helpTabs.at(-1)
                      : helpTabs[
                            (helpTabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + helpTabs.length) %
                                helpTabs.length
                        ];
            selectHelpTab(next);
            next.focus();
        });
    }
    $('help').addEventListener('click', () => {
        pause();
        showZoomHint(false);
        $('help').focus({ preventScroll: true });
        guide.showModal();
        for (const panel of guide.querySelectorAll('[role="tabpanel"]')) panel.scrollTop = 0;
    });
    guide.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') e.stopPropagation();
    });
    function pause() {
        if (!running && !countIn) return;
        if (running) {
            pos = (clock() - anchor) / beat;
            updateActive();
        }
        halt();
        status();
        draw(true);
    }
    let repeatEnabled = false,
        selection = null,
        keyboardAnchor = null,
        keyboardEnd = null;
    const repeatButton = $('repeat');
    function setRepeatMode(enabled) {
        repeatEnabled = enabled;
        selection = keyboardAnchor = keyboardEnd = null;
        loop = null;
        if (!enabled) verticalSelectedBar = null;
        clearVerticalInput();
        audioShift = 0;
        repeatButton.setAttribute('aria-pressed', String(enabled));
        repeatButton.textContent = '↻ Repeat';
        svg.classList.toggle('selectBars', enabled);
        if (enabled) {
            svg.setAttribute('tabindex', '0');
            svg.setAttribute('aria-label', 'Repeat bars. Use arrows to select and Shift plus arrows to extend.');
        } else {
            svg.removeAttribute('tabindex');
            svg.setAttribute('aria-label', 'Generated sheet music');
        }
    }
    repeatButton.addEventListener('click', () => {
        if (!repeatEnabled) pause();
        if (running) {
            pos = (clock() - anchor) / beat;
            updateActive();
            stopSounds();
        }
        if (loop && pos < loopStart()) {
            pos = loopStart();
            if (running) anchor = clock() - pos * beat;
        }
        setRepeatMode(!repeatEnabled);
        const savedLoop = repeatEnabled && repeatForPage();
        if (savedLoop) {
            selectRange(savedLoop.first, savedLoop.end - 1, false);
            return;
        }
        if (!repeatEnabled && (started || pos > 0)) {
            active = barAt(measure()).notes[0].i - 1;
            updateActive();
            started = true;
        }
        status();
        draw(true);
        if (running) requeue();
    });
    function showRange(from, to) {
        const low = Math.min(from, to),
            high = Math.max(from, to);
        for (const rect of svg.querySelectorAll('[data-bar]')) {
            const bar = Number(rect.dataset.bar);
            rect.classList.toggle('selected', low <= bar && bar <= high);
        }
        repeatButton.textContent = '↻ Repeat ' + (low === high ? low + 1 : `${low + 1}–${high + 1}`);
    }
    function selectRange(from, to, remember = true) {
        const first = Math.min(from, to),
            end = Math.max(from, to) + 1;
        loop = { first, end, firstNote: barAt(first).notes[0].i, lastNote: barAt(end - 1).notes.at(-1).i };
        verticalSelectedBar = verticalMode() ? first : null;
        verticalResumeBar = verticalSelectedBar;
        if (remember && page()) {
            const previous = repeatForPage();
            if (previous) pageLoops.delete(previous.first);
            pageLoops.set(first, loop);
        } else if (remember) scrollLoop = loop;
        keyboardAnchor = from;
        keyboardEnd = to;
        audioShift = 0;
        started = false;
        pos = loopStart();
        active = -1;
        showRange(from, to);
        status();
        draw(true);
    }
    function barUnderPointer(e, nearest) {
        let hit = null,
            best = Infinity;
        for (const rect of svg.querySelectorAll('[data-bar]')) {
            const box = rect.getBoundingClientRect();
            const dx = Math.max(box.left - e.clientX, 0, e.clientX - box.right);
            const dy = Math.max(box.top - e.clientY, 0, e.clientY - box.bottom);
            const distance = dx * dx + dy * dy;
            if (distance < best) {
                best = distance;
                hit = Number(rect.dataset.bar);
            }
        }
        return nearest || best === 0 ? hit : null;
    }
    svg.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') {
            const bar =
                verticalMode() && !repeatEnabled && !running && !countIn && !starting && !panelOpen
                    ? barUnderPointer(e, false)
                    : null;
            verticalTouchDown =
                bar === null
                    ? null
                    : {
                          id: e.pointerId,
                          bar,
                          x: e.clientX,
                          y: e.clientY,
                          time: performance.now(),
                      };
            if (bar === null) verticalTouchTap = null;
        }
        if (!repeatEnabled || countIn || running || starting || panelOpen || !e.isPrimary || e.button !== 0)
            return;
        const first = barUnderPointer(e, false);
        if (first === null) return;
        e.preventDefault();
        svg.setPointerCapture(e.pointerId);
        selection = { id: e.pointerId, first, last: first };
        showRange(first, first);
    });
    svg.addEventListener('pointerup', (e) => {
        const down = verticalTouchDown;
        if (e.pointerType !== 'touch' || !down || down.id !== e.pointerId) return;
        verticalTouchDown = null;
        const now = performance.now(),
            dx = e.clientX - down.x,
            dy = e.clientY - down.y;
        const bar =
            verticalMode() && !repeatEnabled && !running && !countIn && !starting && !panelOpen
                ? barUnderPointer(e, false)
                : null;
        if (bar !== down.bar || dx * dx + dy * dy > 625 || now - down.time > 600) {
            verticalTouchTap = null;
            return;
        }
        const previous = verticalTouchTap;
        if (
            previous &&
            previous.bar === bar &&
            now - previous.time <= 450 &&
            (e.clientX - previous.x) ** 2 + (e.clientY - previous.y) ** 2 <= 900
        ) {
            verticalTouchTap = null;
            suppressVerticalTouchClick = true;
            clearTimeout(verticalTouchClickTimer);
            verticalTouchClickTimer = setTimeout(() => {
                suppressVerticalTouchClick = false;
            }, 500);
            setVerticalCurrentBar(bar);
        } else {
            verticalTouchTap = { bar, x: e.clientX, y: e.clientY, time: now };
        }
    });
    svg.addEventListener('pointercancel', (e) => {
        if (verticalTouchDown?.id === e.pointerId) verticalTouchDown = null;
        verticalTouchTap = null;
    });
    svg.addEventListener('pointermove', (e) => {
        if (selection?.id !== e.pointerId) {
            if (
                e.pointerType === 'mouse' &&
                verticalMode() &&
                !repeatEnabled &&
                !running &&
                !countIn &&
                !starting &&
                !panelOpen
            ) {
                const bar = barUnderPointer(e, false);
                if (bar !== null && bar !== verticalSelectedBar) {
                    verticalSelectedBar = bar;
                    draw(true);
                }
            }
            return;
        }
        const last = barUnderPointer(e, true);
        if (last === null || selection.last === last) return;
        selection.last = last;
        showRange(selection.first, last);
    });
    svg.addEventListener('pointerup', (e) => {
        if (selection?.id !== e.pointerId || running || starting) return;
        const { first, last } = selection;
        selection = null;
        selectRange(first, barUnderPointer(e, true) ?? last);
    });
    svg.addEventListener('dblclick', (e) => {
        if (!verticalMode() || repeatEnabled || running || countIn || starting || panelOpen) return;
        const bar = barUnderPointer(e, false);
        if (bar === null) return;
        e.preventDefault();
        setVerticalCurrentBar(bar);
    });
    svg.addEventListener('lostpointercapture', (e) => {
        if (selection?.id !== e.pointerId) return;
        selection = null;
        repeatButton.textContent = '↻ Repeat';
        if (loop) showRange(loop.first, loop.end - 1);
        else draw(true);
    });
    svg.addEventListener('keydown', (e) => {
        if (!repeatEnabled || countIn || running || starting || !['ArrowLeft', 'ArrowRight'].includes(e.key))
            return;
        e.preventDefault();
        const bars = [...svg.querySelectorAll('[data-bar]')].map((el) => Number(el.dataset.bar));
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const next = keyboardEnd === null ? measure() : keyboardEnd + delta;
        if (bars.includes(next)) selectRange(e.shiftKey ? (keyboardAnchor ?? next) : next, next);
    });
    let pageSwipe = null,
        ignoreNoteUntil = 0;
    function browsePage(delta) {
        if (!page() || starting || panelOpen || guide.open || selection) return;
        const target = section() + delta;
        if (target < 0) return;
        if (loadedSection && !pageSystems(target).length) return;
        pause();
        halt();
        if (repeatEnabled && !loadedSection) setRepeatMode(false);
        const first = adaptivePage() ? packedAt(target).first : target * size();
        const note = barAt(first).notes[0];
        pos = first * M;
        active = note.i;
        started = true;
        nextAudio = active;
        audioShift = 0;
        status();
        draw(true);
    }
    $('prevPage').addEventListener('click', () => browsePage(-1));
    $('nextPage').addEventListener('click', () => browsePage(1));
    document.addEventListener('keydown', (e) => {
        if (
            panelOpen ||
            guide.open ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey ||
            e.target.matches('input,select,textarea') ||
            !['PageUp', 'PageDown'].includes(e.key)
        )
            return;
        if (verticalMode()) {
            e.preventDefault();
            cancelVerticalShuffleForUser();
            verticalUserScrollUntil = performance.now() + 500;
            paper.scrollBy({
                top: (e.key === 'PageDown' ? 1 : -1) * paper.clientHeight * 0.8,
                behavior: 'smooth',
            });
            return;
        }
        if (!page()) return;
        e.preventDefault();
        browsePage(e.key === 'PageUp' ? -1 : 1);
    });
    paper.addEventListener('pointerdown', (e) => {
        cancelVerticalShuffleForUser();
        if (verticalMode()) verticalUserScrollUntil = performance.now() + 1200;
        if (!page() || selection || panelOpen || starting || !e.isPrimary || e.button !== 0) return;
        pageSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
        ignoreNoteUntil = 0;
    });
    paper.addEventListener('pointermove', (e) => {
        if (verticalMode() && e.buttons) verticalUserScrollUntil = performance.now() + 500;
        if (pageSwipe?.id !== e.pointerId) return;
        if (Math.abs(e.clientX - pageSwipe.x) > 10 && !paper.hasPointerCapture(e.pointerId)) {
            paper.setPointerCapture(e.pointerId);
        }
    });
    paper.addEventListener('pointerup', (e) => {
        if (verticalMode()) verticalUserScrollUntil = performance.now() + 500;
        if (pageSwipe?.id !== e.pointerId) return;
        const dx = e.clientX - pageSwipe.x,
            dy = e.clientY - pageSwipe.y;
        pageSwipe = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        ignoreNoteUntil = performance.now() + 400;
        browsePage(dx > 0 ? -1 : 1);
    });
    paper.addEventListener(
        'scroll',
        () => {
            if (!verticalMode() || verticalScrollAdjusting) return;
            const scrollTop = paper.scrollTop;
            // An automatic move can carry the sounding note above the viewport. Never seek on that scroll.
            if (smartFollow && !smartFollow.skip) {
                if (scrollTop === smartFollow.lastTop) return;
                smartFollow = null;
            }
            const scrolledBack = scrollTop < verticalLastScrollTop - 1;
            verticalLastScrollTop = scrollTop;
            const row = verticalRowHeight();
            if (!row) return;
            const localTop = paper.scrollTop / row - verticalStartSystem;
            const nearTop = localTop < 2;
            const nearBottom = localTop + paper.clientHeight / row > verticalRenderedRows - 2;
            if (nearTop && verticalStartSystem > 0) shiftVerticalWindow(-verticalWindowStep);
            else if (nearBottom) shiftVerticalWindow(verticalWindowStep);
            if (!verticalShufflePreviewing) {
                if (scrolledBack && performance.now() < verticalUserScrollUntil && !countIn) {
                    const firstBar = topVisibleVerticalSystem() * measuresPerSystem();
                    verticalSelectedBar = started && !running ? firstBar : null;
                    seekVerticalToBar(firstBar, true);
                } else alignVerticalPlayhead();
            }
        },
        { passive: true }
    );
    paper.addEventListener(
        'wheel',
        (e) => {
            cancelVerticalShuffleForUser();
            if (verticalMode() && e.deltaY < 0) verticalUserScrollUntil = performance.now() + 300;
        },
        { passive: true }
    );
    paper.addEventListener('pointercancel', () => {
        pageSwipe = null;
    });
    function syncMixedOptions() {
        if (!mixedPractice()) return;
        for (const option of $('mixCount').options) option.disabled = Number(option.value) > M;
        const adjustments = [];
        if (n('mixCount') > M) {
            $('mixCount').value = String(M);
            adjustments.push('Reduced to ' + M + ' chords to fit ' + M + '/4.');
        }
        const count = n('mixCount');
        for (const option of $('mixLength').options) {
            const length =
                option.value === 'rhythm' ? Math.min(...durs) : option.value === 'bar' ? M : Number(option.value);
            option.disabled = count * length > M;
        }
        if ($('mixLength').selectedOptions[0].disabled) {
            $('mixLength').value = '1';
            adjustments.push('Duration changed to one beat so all chords fit in the measure.');
        }
        $('mixAdjustment').textContent = adjustments.join(' ');
    }
    function resetScorePlayback() {
        version++;
        starting = started = false;
        halt();
        active = -1;
        nextAudio = nextBeat = 0;
    }

    function resetScoreView() {
        resetVerticalFollow();
        verticalLastScrollTop = 0;
        verticalSelectedBar = null;
        pages.length = pageIndex = 0;
        verticalStartSystem = verticalRenderedRows = 0;
        paper.scrollTop = 0;
        pageKey = '';
        pageSwipe = null;
        signature = '';
        seen = -1;
    }

    function beginScore(entry) {
        resetScorePlayback();
        loadedSection = entry;
        pageLoops.clear();
        scrollLoop = null;
        setRepeatMode(entry !== null);
        generated = 0;
        events = [];
        bars.clear();
        resetScoreView();
    }

    /** Use for a new exercise. For layout changes use reflowDisplay() to keep the current music and beat. */
    function reset() {
        beginScore(null);
        beat = 60 / n('tempo');
        pos = loopStart();
        syncMixedOptions();
        buildPool();
        initializePitchPattern();
        get(0);
        refreshScore();
    }

    function initializePitchPattern() {
        idx = v('pattern') === 'down' ? pool.length - 1 : 0;
        if (isPentatonic() && ['up', 'down', 'scale'].includes(v('pattern'))) {
            const tonic = (p) => letters[p.d % 7] === scaleRoot()[0];
            const start = v('pattern') === 'down' ? pool.findLastIndex(tonic) : pool.findIndex(tonic);
            if (start >= 0) idx = start;
        }
        dir = v('pattern') === 'down' ? -1 : 1;
        steps = 0;
        limit = 2 + rand(6);
    }
    function tick(t) {
        if (!running && !countIn) return;
        if (lastFrame && t - lastFrame > 3000) {
            halt();
            status();
            draw(true);
            return;
        }
        lastFrame = t;
        const now = clock();
        if (countIn) {
            const elapsed = Math.max(0, (now - countIn.start) / beat);
            if (elapsed < M) {
                const remaining = M - Math.floor(elapsed);
                if (remaining !== countIn.remaining) {
                    countIn.remaining = remaining;
                    status();
                }
                updatePlaybackCue(elapsed / M);
                raf = requestAnimationFrame(tick);
                return;
            }
            // Keep the playhead frozen until the last count-in beat has elapsed.
            anchor = countIn.start + M * beat - pos * beat;
            clearCountIn();
            running = started = true;
            requeue();
            if (verticalMode()) beginVerticalFollow();
        }
        pos = (now - anchor) / beat;
        if (loadedSection && !loop && pos >= loadedSection.bars.length * M) {
            halt();
            started = false;
            pos = 0;
            active = -1;
            nextAudio = nextBeat = 0;
            status();
            draw(true);
            return;
        }
        updateActive();
        followVerticalPlayback();
        status();
        draw();
        if (verticalMode()) keepPlaybackVisible();
        raf = requestAnimationFrame(tick);
    }
    $('start').addEventListener('click', async () => {
        if (verticalShufflePreviewOrigin !== null) {
            cancelVerticalShuffleAnimation();
            paper.scrollTop = verticalShufflePreviewOrigin;
            verticalLastScrollTop = paper.scrollTop;
            verticalUserScrollUntil = 0;
            verticalShufflePreviewOrigin = null;
        }
        if (running || countIn) {
            pause();
            return;
        }
        if (starting) return;
        if (verticalMode() && verticalResumeBar !== null) {
            const selectedBar = verticalResumeBar;
            setVerticalCurrentBar(selectedBar);
            verticalResumeBar = null;
        }
        starting = true;
        const g = version,
            audioReady = enableAudio();
        stopSounds();
        updateActive();
        positionScore();
        // Let the browser paint the highlighted note at its final scroll offset
        // before starting the count-in clock, even when audio is already cached.
        const painted = new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const [ok] = await Promise.all([audioReady, painted]);
        if (g !== version) return;
        starting = false;
        if (guide.open || document.hidden) {
            status();
            return;
        }
        ac = ok;
        const mode = v('countInMode');
        countIn = {
            start: clock() + 0.04,
            next: 0,
            remaining: M,
            resume: started,
            sound: mode !== 'visual',
            visual: mode !== 'sound',
        };
        lastFrame = 0;
        status();
        updatePlaybackCue(0);
        schedule();
        timer = setInterval(schedule, 25);
        raf = requestAnimationFrame(tick);
    });
    async function hear(i) {
        const e = get(i),
            g = version;
        if (countIn || !e || e.rest || v('audio') === 'silent') return;
        if (!(await enableAudio()) || g !== version || countIn) return;
        const pattern = e.chord && !e.piano && v(e.mixed ? 'mixStrum' : 'chordStyle') !== 'together';
        if (pattern && !running) stopSounds();
        const seconds = beat,
            dur = pattern ? e.d * seconds : Math.min(1.5, e.d * seconds * 0.92);
        if (!sound(e, false, 0, false, dur)) return;
        const start = performance.now(),
            until = start + dur * 1000;
        manual.set(i, until);
        draw(true);
        if (pattern && (!e.mixed || c('mixDiagrams')) && !running) {
            const subdivisions = patternSlots(v(e.mixed ? 'mixStrum' : 'chordStyle'));
            for (let slot = 0; slot < e.d * subdivisions; slot++) {
                setTimeout(
                    () => {
                        if (manual.get(i) === until && !running) highlightPattern(i, slot / subdivisions);
                    },
                    (slot * seconds * 1000) / subdivisions
                );
            }
        }
        setTimeout(
            () => {
                if (g !== version || manual.get(i) !== until) return;
                manual.delete(i);
                draw(pattern || c('largeHighlight'));
            },
            dur * 1000 + 15
        );
    }
    function rhythms() {
        M = n('meter');
        let msg = '';
        for (const el of checks) {
            el.disabled = Number(el.dataset.d) > M;
            if (el.disabled) el.checked = false;
        }
        let chosen = checks.filter((el) => el.checked && !el.disabled);
        if (!chosen.length || M % Math.min(...chosen.map((el) => Number(el.dataset.d))) !== 0) {
            checks[2].checked = true;
            chosen = checks.filter((el) => el.checked && !el.disabled);
            msg = 'Quarters added. ';
        }
        durs = chosen.map((el) => Number(el.dataset.d));
        $('rhythmmsg').textContent = msg + M + ' beats / bar';
        reset();
        save();
    }
    function sync(value) {
        $('sync').value = Math.max(-300, Math.min(300, value));
        const a = n('sync');
        $('syncval').textContent = (a < 0 ? '−' : a > 0 ? '+' : '') + Math.abs(a) + ' ms';
        if (running) {
            pos = (clock() - anchor) / beat;
            updateActive();
            stopSounds();
            requeue();
        }
        save();
    }
    const savedSectionsKey = 'scaleflow.sections.v1';
    let savedSections = [],
        savedSectionsReady = true;
    function savedSectionMessage(message) {
        $('savedSectionStatus').textContent = message;
    }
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
    function refreshMusicPicker() {
        const picker = $('musicPicker');
        $('musicPickerLabel').hidden = !loadedSection;
        if (!loadedSection) return;
        const library = !!loadedSection.library;
        $('musicPickerTitle').textContent = library ? 'Song' : 'Saved passage';
        const options = library
            ? songBook.map((song) => new Option(song.title, song.id))
            : savedSections.map((entry) => new Option(entry.name, entry.id));
        const selected = library ? v('songId') : loadedSection.id;
        // A deleted passage can still be playing. Keep its score until the
        // player chooses another one, without offering it for reloading.
        if (!library && !findSavedSection(selected)) {
            const current = new Option(loadedSection.name + ' (deleted)', selected);
            current.disabled = true;
            options.unshift(current);
        }
        picker.replaceChildren(...options);
        picker.value = selected;
        picker.title = loadedSection.name;
    }
    function refreshSavedSections(selected = $('savedSection').value) {
        refreshMusicPicker();
        const source = $('musicSource').querySelector('option[value="saved"]');
        source.disabled = !savedSections.length;
        source.textContent =
            savedSections.length || (loadedSection && !loadedSection.library)
                ? 'Saved passages'
                : 'Saved passages (none saved)';
        const selectEl = $('savedSection');
        selectEl.replaceChildren(
            new Option(savedSections.length ? 'Choose a saved passage' : 'No saved passages', '')
        );
        for (const section of savedSections) {
            const count = section.bars.length,
                label = count === 1 ? 'bar' : 'bars';
            const option = new Option(`${section.name} (${count} ${label})`, section.id);
            selectEl.add(option);
        }
        selectSavedSection(selected);
    }
    function findSavedSection(id) {
        return savedSections.find((section) => section.id === id);
    }
    function selectSavedSection(id) {
        const selected = findSavedSection(id)?.id ?? '';
        $('savedSection').value = selected;
        $('loadSection').disabled = $('deleteSection').disabled = !savedSectionsReady || !selected;
    }
    function readSavedSections(selected) {
        try {
            const raw = localStorage.getItem(savedSectionsKey);
            const entries = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(entries) || !entries.every(validSavedSection))
                throw Error('Saved section data is invalid.');
            savedSections = entries;
            savedSectionsReady = true;
            refreshSavedSections(selected);
            return true;
        } catch (error) {
            savedSections = [];
            savedSectionsReady = false;
            refreshSavedSections();
            savedSectionMessage(`Saved sections are unavailable: ${error.message}`);
            return false;
        }
    }
    function writeSavedSections() {
        try {
            localStorage.setItem(savedSectionsKey, JSON.stringify(savedSections));
            return true;
        } catch (error) {
            savedSectionMessage(`Could not save sections in this browser: ${error.message}`);
            return false;
        }
    }
    function remapSlurEndpoints(notes, indices) {
        for (const note of notes) {
            note.slurEnd = indices.get(note.slurEnd) ?? null;
        }
    }
    function captureSelectedSection(name) {
        const remap = new Map(),
            pendingSlurs = [],
            result = [];
        let nextIndex = 0;
        for (let measure = loop.first; measure < loop.end; measure++) {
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
            result.push({ number: measure - loop.first, notes });
        }
        remapSlurEndpoints(pendingSlurs, remap);
        return {
            id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
            name,
            savedAt: new Date().toISOString(),
            settings: {
                meter: M,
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
        if (!savedSectionsReady) {
            savedSectionMessage('Saved sections are unavailable in this browser.');
            return;
        }
        if (!loop) {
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
        savedSections.push(section);
        if (!writeSavedSections()) {
            savedSections.pop();
            return;
        }
        refreshSavedSections(section.id);
        $('savedSectionName').value = '';
        save();
        const count = section.bars.length,
            label = count === 1 ? 'bar' : 'bars';
        savedSectionMessage(`Saved “${name}” (${count} ${label}) in this browser.`);
    }
    let exerciseDefaults = null;
    function openSong(originalKey = false) {
        const song = songBook.find((item) => item.id === n('songId'));
        if (!exerciseDefaults) {
            const ids = [
                'pianoPractice',
                'guitarPractice',
                'key',
                'meter',
                'range',
                'chordChoice',
                'fingering',
                'minFret',
                'maxFret',
                'guitarScale',
            ];
            exerciseDefaults = {
                values: Object.fromEntries(ids.map((id) => [id, v(id)])),
                durations: checks.map((box) => box.checked),
            };
        }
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
        if (exerciseDefaults) {
            for (const [id, value] of Object.entries(exerciseDefaults.values)) $(id).value = value;
            checks.forEach((box, i) => (box.checked = exerciseDefaults.durations[i]));
            ranges(v('range'), !!presets[v('inst')]);
            exerciseDefaults = null;
        }
        rhythms();
    }
    $('musicPicker').addEventListener('change', () => {
        if (loadedSection?.library) {
            $('songId').value = v('musicPicker');
            openSong(true);
        } else {
            const entry = findSavedSection(v('musicPicker'));
            if (entry) loadSavedSection(entry);
        }
    });
    $('musicSource').addEventListener('change', () => {
        if (v('musicSource') === 'library') openSong(true);
        else if (v('musicSource') === 'generated') returnToExercises();
        else if (savedSections.length) {
            const selected = findSavedSection(v('savedSection'));
            loadSavedSection(selected ?? savedSections.at(-1));
            panel(false, true);
        } else {
            $('musicSource').value = exerciseDefaults ? 'library' : loadedSection ? 'saved' : 'generated';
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
        if (!entry.library) exerciseDefaults = null;
        beginScore(entry);
        applyPassageSettings(entry.settings);
        restorePassageBars(entry.bars);
        selectPassageLoop(entry.bars.length);
        refreshScore();
        if (v('source') === 'sample') loadSamples();
        if (!entry.library) selectSavedSection(entry.id);
        save();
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
        ranges(s.range, !!presets[s.instrument]);
        syncMixedOptions();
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
        M = s.meter;
        beat = 60 / s.tempo;
        $('rhythmmsg').textContent = M + ' beats / bar';
        checks.forEach((el) => {
            const duration = Number(el.dataset.d);
            el.disabled = duration > M;
            el.checked = !el.disabled && s.durations.includes(duration);
        });
        durs = checks.filter((el) => el.checked).map((el) => Number(el.dataset.d));
    }

    /** Apply the saved settings first. Chord voicings and accidentals depend on the active instrument and key. */
    function restorePassageBars(savedBars) {
        const remap = new Map(),
            pendingSlurs = [];
        for (const bar of savedBars) {
            const measureAccidentals = new Map();
            const notes = bar.notes.map((note) => {
                if (note.chord) {
                    const createChord =
                        pianoChords() || pianoMixed() ? pianoEvent : mixedPractice() ? mixedChord : chordEvent;
                    const chord = createChord(note.chord, bar.number, note.local, note.d, measureAccidentals);
                    events.push(chord);
                    return chord;
                }
                const event = {
                    ...note,
                    i: events.length,
                    b: bar.number * M + note.local,
                    measure: bar.number,
                    local: note.local,
                    p: note.p ? { ...note.p } : undefined,
                    accidental:
                        (mixedPractice() || ghostKeyEnabled()) && note.p
                            ? writtenAccidental(note.p.d, note.p.a, measureAccidentals)
                            : note.accidental,
                };
                remap.set(note.i, event.i);
                events.push(event);
                pendingSlurs.push(event);
                return event;
            });
            bars.set(bar.number, { number: bar.number, notes });
        }
        remapSlurEndpoints(pendingSlurs, remap);
        generated = savedBars.length;
    }

    function selectPassageLoop(barCount) {
        loop = { first: 0, end: barCount, firstNote: 0, lastNote: events.length - 1 };
        keyboardAnchor = 0;
        keyboardEnd = barCount - 1;
        pos = loopStart();
        showRange(0, barCount - 1);
    }
    $('sectionsOpen').addEventListener('click', () => {
        pause();
        $('sectionsDialog').showModal();
    });
    $('saveSection').addEventListener('click', saveSelectedSection);
    $('savedSection').addEventListener('change', () => {
        selectSavedSection(v('savedSection'));
        save();
    });
    $('loadSection').addEventListener('click', () => {
        const entry = findSavedSection(v('savedSection'));
        if (entry) loadSavedSection(entry);
    });
    $('deleteSection').addEventListener('click', () => {
        const id = v('savedSection');
        const entry = findSavedSection(id);
        if (!entry || !savedSectionsReady) return;
        savedSections = savedSections.filter((section) => section.id !== id);
        if (!writeSavedSections()) {
            savedSections.push(entry);
            refreshSavedSections();
            return;
        }
        refreshSavedSections();
        savedSectionMessage(`Deleted “${entry.name}”.`);
    });
    // One entry per release, shared by Help and the update dialog.
    const releaseNotes = [
        [
            '1.36.9',
            'Separated score generation, playback, settings and passage handling into documented functions.',
        ],
        ['1.36.8', 'Shared score reset and passage handling now keep exercise and playback controls consistent.'],
        ['1.36.7', 'Added automated code style and quality checks for development.'],
        ['1.36.6', 'Reloading the app now preserves your last saved passage selection.'],
        ['1.36.5', 'Desktop dropdown arrows now match the inset of the text on the left.'],
        ['1.36.4', 'Desktop dropdown arrows now sit 15 pixels from the right edge.'],
        ['1.36.3', 'Desktop dropdown arrows now sit farther from the right edge in both themes.'],
        [
            '1.36.2',
            'The header dropdown switches between Song and Saved passage with Music source. Save / Load is also available for loading passages.',
        ],
        [
            '1.36.1',
            'Switch songs or saved passages directly above the score using the new Song or Passage dropdown.',
        ],
        [
            '1.36.0',
            'Choose Song library under Music source for ten public-domain melodies. Change the written key, play with TAB on guitar, or repeat a passage.',
        ],
        [
            '1.35.2',
            'In Mixed guitar practice, chord names now sit just above the staff or TAB, aligned with the notes even when diagrams are staggered.',
        ],
        [
            '1.35.1',
            'Continuous and Vertical Shuffle keep the current system and the next one in view, even at fast tempos. Tall systems scale down when needed to fit both.',
        ],
        [
            '1.35.0',
            'Mixed guitar diagrams now show strumming arrows and beat counts. The current stroke lights up during playback or when you tap a chord.',
        ],
        [
            '1.34.12',
            'Hints start on for Beginner and off for Intermediate and Expert. Your choice is saved separately for each level.',
        ],
        [
            '1.34.11',
            'Desktop Settings sections have clearer borders and more space beside the scrollbar. Restored the previous mobile drawer layout.',
        ],
        ['1.34.10', 'Settings sections and controls now fit narrow drawers without horizontal scrolling.'],
        [
            '1.34.9',
            'Settings section headers leave room for the scrollbar and wrap long summaries inside the drawer.',
        ],
        ['1.34.8', 'Added more space to the right of each section chevron in Settings.'],
        ['1.34.7', 'Added space between the measures and systems dropdowns and their hint in Layout.'],
        [
            '1.34.6',
            'Settings chevrons point down to expand and up to collapse, including Audio sync. They rotate briefly unless you prefer reduced motion.',
        ],
        [
            '1.34.5',
            'Turn on Hints in the Settings header to see explanations beside the controls. ScaleFlow remembers your choice.',
        ],
        [
            '1.34.4',
            'Help and the printable guitar guides explain which 17 open chords you can practice and how they differ from the movable triads in the fretboard studies.',
        ],
        ['1.34.3', 'Start and Resume now position and highlight the current note before the count-in begins.'],
        [
            '1.34.2',
            'Continuous and Vertical Shuffle use enabled whole notes and whole-bar rests to give the score time to scroll and keep the current system near the upper third.',
        ],
        [
            '1.34.1',
            'Continuous and Vertical Shuffle now jump directly to the current staff when you change display mode or measures per system, before playback resumes.',
        ],
        [
            '1.34.0',
            'Choose Beginner, Intermediate or Expert at the top of Settings. Each level reveals more controls while keeping your exercise and preferences.',
        ],
        [
            '1.33.0',
            'Settings now starts with instrument and practice mode. Expand Melody, Chords, Rhythm, Layout, Notation and Sound, or collapse them to see live summaries. Mixed practice previews when chords will play.',
        ],
        [
            '1.32.1',
            'Page mode aligns barlines across systems in Equal measures and Proportional spacing. Mixed exercises now align beats in Proportional spacing.',
        ],
        [
            '1.32.0',
            'Choose Mixed notes and chords under Piano practice to alternate single notes with major or minor triads. Set how often chords appear, how many to play, their placement and duration.',
        ],
        [
            '1.31.0',
            'Choose Piano → Piano practice → Chords for all 24 major and minor triads in root position. Practice a single chord, a set or a shuffled sequence with stacked notation and sampled playback.',
        ],
        [
            '1.30.3',
            'Open Help → Chords for a printable one-page chart of all 17 guitar chords, with fingerings and note names.',
        ],
        ['1.30.2', 'Added space between Help text, study links and the section dividers on all three tabs.'],
        ['1.30.1', 'Find guitar TAB instructions, fretboard exercises and printable studies in Help → Tabs.'],
        [
            '1.30.0',
            'Choose whole, half, quarter, eighth or sixteenth-note strumming in Chords and Mixed guitar practice. Each chord starts a new stroke.',
        ],
        ['1.29.1', 'TAB and grand staff systems now have a small left margin matching the right margin.'],
        [
            '1.29.0',
            'Mixed chords last at least one beat while melodies can use sixteenth notes. Try sixteenth-note down-up strumming in Chords or Mixed mode.',
        ],
        [
            '1.28.1',
            'At 30% horizontal spacing, measures are another third narrower. Closely spaced chord diagrams alternate between two rows.',
        ],
        [
            '1.28.0',
            'Choose up to four chords per selected measure in Mixed notes and chords. Place them at the start, at the end or in random positions.',
        ],
        ['1.27.3', 'Horizontal scrolling keeps chord diagrams large and the same size at every spacing setting.'],
        ['1.27.2', 'At 30% horizontal spacing, proportional measures are one-third narrower.'],
        [
            '1.27.1',
            'Horizontal spacing now goes down to 30% for more compact proportional measures, with smaller chord diagrams at tight spacing.',
        ],
        [
            '1.27.0',
            'Proportional horizontal scrolling adapts measure widths to your selected rhythms. Adjust Horizontal spacing to fit more music on screen or spread notes out.',
        ],
        ['1.26.2', 'Horizontal guitar chord diagrams follow the beat in 3/4 when chords change on beats 1 and 3.'],
        [
            '1.26.1',
            'Horizontal scrolling with Proportional spacing keeps measures equally wide and positions notes and mixed chords by beat, including across barlines.',
        ],
        [
            '1.26.0',
            'Choose Sampled instrument for steel-string acoustic, nylon-string classical and clean electric guitar. The samples work for single notes, chords, strumming and picking.',
        ],
        [
            '1.25.4',
            'Measure numbers now sit above the opening barline in both full fretboard views and their printable PDFs.',
        ],
        [
            '1.25.3',
            'Switch the full fretboard study to TAB only for larger fret numbers, beat counts and a printable TAB sheet in Help → Chords.',
        ],
        [
            '1.25.2',
            'Practice frets 0–19 with a printable guitar study in Help → Chords. Guitar practice now reaches fret 19 on the high E string.',
        ],
        [
            '1.25.1',
            'Open Help → Chords for a beat-by-beat guide to chord placement, frequency and duration, plus diagrams and playing patterns.',
        ],
        [
            '1.25.0',
            'Practice single notes and chords together in guitar exercises. Read chord symbols, stacked notes and TAB numbers, with optional finger diagrams.',
            'Choose how often chords appear, where they land and how long they last. Use one chord, a chord set or a progression.',
            'Save and reload mixed passages with their original notes, chords and timing.',
        ],
        [
            '1.24.0',
            'Choose downstrokes, alternating strokes or syncopated strumming in guitar chord practice.',
            'Try three arpeggios with numbered picking instructions. A moving highlight follows the rhythm.',
            'Tap a diagram to hear the pattern. Save / Load keeps the pattern with your chords.',
        ],
        [
            '1.23.1',
            'Help now organizes earlier releases by feature, with fixes grouped under the feature version.',
        ],
        [
            '1.23.0',
            'What’s New collects all missed changes under the version you just installed.',
            'Help groups the full change history by minor version. Expand a version to read its changes.',
        ],
        [
            '1.22.0',
            'Practice guitar chords by key and difficulty, choose your own set or follow a progression.',
            'Shuffle chords or play them in order, changing every beat, two beats or measure.',
            'Save and reload the exact chord order and timing of a passage.',
        ],
        [
            '1.21.0',
            'Choose a guitar and switch Guitar practice to Chords. Learn 17 open shapes with numbered diagrams, tap to hear a chord or play along one measure at a time.',
        ],
        [
            '1.20.0',
            'Choose position-based, full fretboard or lowest-fret fingering. Practice major and minor pentatonic scales with larger TAB numbers and evenly spaced beats.',
        ],
        [
            '1.19.2',
            'Guitar TAB now pairs a bold six-string staff with aligned standard notation. Choose TAB only for a single staff.',
        ],
        [
            '1.19.1',
            'Guitar exercises cycle through alternate strings and frets for each pitch. Choose Chromatic to practice every position in your fret range.',
        ],
        [
            '1.19.0',
            'Practice single notes on acoustic, classical or clean electric guitar. Choose standard notation, TAB or both and set your fret range.',
        ],
        [
            '1.18.1',
            'Grayscale buttons now take up less space. Both themes highlight the current note or rest in red.',
        ],
        [
            '1.18.0',
            'Choose Classic or Grayscale under Display. Grayscale uses square corners and outlines the current note or rest.',
        ],
        ['1.17.7', 'On mobile, countdown numbers sit slightly lower in the green circle.'],
        ['1.17.6', 'On mobile, highlighted noteheads grow away from the stem so stems and beams stay in place.'],
        [
            '1.17.5',
            'The extra space below the footer buttons now applies only on desktop. Mobile keeps its compact layout.',
        ],
        [
            '1.17.4',
            'More space below the footer buttons makes them easier to reach near the bottom of the screen.',
        ],
        [
            '1.17.3',
            'The header shows the instrument and whether the sound is sampled or synthesized. Adjusting your written range keeps the selected instrument.',
        ],
        ['1.17.2', 'In landscape, Settings sits beside Help to the right of the tempo controls.'],
        ['1.17.1', 'In landscape, Help sits directly to the right of the tempo controls.'],
        ['1.17.0', 'What’s New shows only changes since your last visit. Find the full version history in Help.'],
        ['1.16.1', 'Piano and Piano-like sounds give each pitch a distinct attack under a slur.'],
        [
            '1.16.0',
            'Play along connects slurred pitches with a continuous synthesized tone or a crossfade between samples.',
        ],
        ['1.15.3', 'Highlighted notes grow away from the stem so beams and tie curves stay in place.'],
        ['1.15.2', 'Enlarged noteheads are now 25% larger than normal.'],
        ['1.15.1', 'Countdown numbers sit closer to the center of the green circle.'],
        ['1.15.0', 'Choose clicks, a visible countdown or both for Start and Resume under Audio.'],
        ['1.14.2', 'Stems, flags and beams stay connected to enlarged notes.'],
        ['1.14.1', 'Half-note stems meet the edge of the enlarged notehead.'],
        ['1.14.0', 'Turn on Enlarge highlighted notes in Display to follow playback more easily.'],
        ['1.13.2', 'Intelligent scroll can advance during a whole note or whole-bar rest anywhere in a system.'],
        ['1.13.1', 'Intelligent scroll is now an option within Vertical Shuffle.'],
        ['1.13.0', 'Intelligent scrolling uses long notes and rests at the end of a system to move the score.'],
        ['1.12.1', 'Horizontal scroll fills the available width on single and grand staves.'],
        ['1.12.0', 'Choose Grand staff under Instrument to practice one melody across bass and treble clefs.'],
        ['1.11.0', 'Display note names or rhythm counts below the staff, or leave the space blank.'],
        ['1.10.2', 'Accidentals beside notes match the size of the key signature.'],
        [
            '1.10.1',
            'Key signatures align with their staff positions, and accidentals beside notes are smaller.',
            'Preview audio mode was removed. Play along still highlights the current note.',
        ],
        ['1.10.0', 'While paused in a vertical mode, double-click or double-tap a measure to resume from there.'],
        [
            '1.9.0',
            'Vertical Shuffle moves the second-to-last visible system to the top. Adjust the duration and preview the move in Display.',
        ],
        ['1.8.1', 'Continuous scrolling starts smoothly when you reach the third system.'],
        [
            '1.8.0',
            'Scroll through a continuous stack of systems. Scroll back to move playback to the top visible system.',
        ],
        [
            '1.7.8',
            'Choose Horizontal scroll in portrait and rotate after closing Settings.',
            'The Settings collapse control works with any expanded section.',
        ],
        ['1.7.7', 'The update dialog has more space around the release notes.'],
        ['1.7.6', 'Ghost key signatures appear on every system.'],
        ['1.7.5', 'Scrollbars no longer cover the music.'],
        ['1.7.4', 'Return to Page mode directly from the rotate-device prompt.'],
        ['1.7.3', 'The PLAY marker leaves more room to see recently played notes.'],
        ['1.7.2', 'Horizontal scroll follows a single continuous system and hides page layout controls.'],
        ['1.7.1', 'The rotate-device prompt has a solid backdrop.'],
        [
            '1.7.0',
            'Horizontal scroll centers the staff in landscape and keeps page settings separate.',
            'Page flip and Slide left transitions were removed.',
        ],
        ['1.6.2', 'Page navigation arrows have consistent shapes across devices.'],
        ['1.6.1', 'Page arrows align more closely on mobile.'],
        ['1.6.0', 'Ghost key practice fades the key signature and shows reminders beside notes.'],
        ['1.5.5', 'New installations start at 100 BPM.'],
        ['1.5.4', 'Help shows the installed version. In portrait, Help sits beside the tempo controls.'],
        ['1.5.3', 'Help and Start align more closely in portrait on phones.'],
        ['1.5.2', 'The iPhone header clears the status area.'],
        ['1.5.1', 'ScaleFlow checks for updates at launch and remembers dismissed notices.'],
        [
            '1.5.0',
            'What’s New introduces release notes. The playback indicator keeps moving through saved repeats.',
        ],
        ['1.4.1', 'Playback and mobile layout fixes.'],
        ['1.4.0', 'Improved piano playback and passage practice.'],
        ['1.3.0', 'Added sampled instruments and refined notation playback.'],
        [
            '1.2.0',
            'Revisit pages, repeat passages by page, practice whole-bar rests and open Help within ScaleFlow.',
        ],
        ['1.1.4', 'Page layout fits more systems using the rendered staff height.'],
        ['1.1.3', 'Notation adapts to available space, with simpler settings on mobile.'],
        ['1.1.2', 'Desktop Settings opens by button, and playback follows the selected tempo more closely.'],
        ['1.1.1', 'Each layout shows one Settings button and returns focus to it when you close Settings.'],
        ['1.1.0', 'Settings remembers which sections you expanded.'],
        [
            '1.0.0',
            'Practice sight-reading for wind instruments with a generated score and adjustable tempo.',
            'Install ScaleFlow on your device, save your settings and practice offline.',
        ],
    ];
    const featureNames = {
        '1.0': 'First release',
        1.1: 'Saved settings',
        1.2: 'Page history and repeats',
        1.3: 'Sampled instruments',
        1.4: 'Piano and passage practice',
        1.5: 'Update notices',
        1.6: 'Ghost key signatures',
        1.7: 'Horizontal scrolling',
        1.8: 'Continuous scrolling',
        1.9: 'Vertical Shuffle',
        '1.10': 'Resume from a measure',
        1.11: 'Rhythm counts and note names',
        1.12: 'Grand staff',
        1.13: 'Intelligent scrolling',
        1.14: 'Enlarged noteheads',
        1.15: 'Count-in options',
        1.16: 'Slur playback',
        1.17: 'Version history',
        1.18: 'Grayscale theme',
        1.19: 'Guitar and TAB',
        '1.20': 'Guitar fingering and pentatonic scales',
        1.21: 'Chord diagrams',
        1.22: 'Chord exercises',
        1.23: 'Grouped release notes',
        1.24: 'Strumming and arpeggios',
        1.25: 'Mixed guitar notes and chords',
        1.26: 'Sampled guitars',
        1.27: 'Adjustable horizontal spacing',
        1.28: 'Multiple chords in mixed guitar practice',
        1.29: 'Sixteenth-note strumming',
        '1.30': 'Guitar strumming durations',
        1.31: 'Piano chords',
        1.36: 'Song library',
        1.35: 'Mixed guitar strumming arrows',
        1.34: 'Settings levels',
        1.33: 'Simpler settings',
        1.32: 'Mixed piano practice',
    };
    // Frozen mapping for browsers that saw the original 1.1.x builds.
    // Each row lists the original patch numbers in new patch order, starting at .0.
    const legacyPatches = {
        1.1: [0, 1, 2, 3, 4],
        1.2: [5],
        1.3: [13],
        1.4: [16, 20],
        1.5: [40, 41, 42, 43, 44, 46],
        1.6: [51, 52, 54],
        1.7: [57, 58, 59, 60, 61, 62, 63, 64, 65],
        1.8: [66, 67],
        1.9: [68],
        '1.10': [71, 72, 73],
        1.11: [74],
        1.12: [75, 76],
        1.13: [77, 78, 79],
        1.14: [80, 81, 82],
        1.15: [83, 84, 85, 86],
        1.16: [87, 88],
        1.17: [89, 90, 91, 92, 93, 94, 95, 96],
        1.18: [97, 98],
        1.19: [99, 100, 101],
        '1.20': [102],
        1.21: [103],
        1.22: [104],
        1.23: [105],
    };
    function historyVersion(seen) {
        if (!seen.startsWith('1.1.')) return seen;
        const patch = Number(seen.split('.')[2]);
        let result = '1.1.0';
        for (const [minor, originals] of Object.entries(legacyPatches)) {
            for (let i = 0; i < originals.length; i++) {
                if (originals[i] > patch) return result;
                result = minor + '.' + i;
            }
        }
        return result;
    }
    const validVersion = (value) => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);
    function compareVersions(a, b) {
        const left = a.split('.').map(Number),
            right = b.split('.').map(Number);
        return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
    }
    function releasesBetween(previous, current) {
        return releaseNotes.filter(
            ([version]) =>
                compareVersions(version, current) <= 0 && (!previous || compareVersions(version, previous) > 0)
        );
    }
    function changesBetween(previous, current) {
        return releasesBetween(previous, current).flatMap(([, ...changes]) => changes);
    }
    function minorHistory(releases) {
        const groups = new Map();
        for (const [version, ...changes] of releases) {
            const minor = version.slice(0, version.lastIndexOf('.'));
            if (!groups.has(minor)) groups.set(minor, []);
            groups.get(minor).push(...changes);
        }
        return groups;
    }
    function renderReleases(container, changes) {
        const list = document.createElement('ul');
        for (const change of changes) {
            const item = document.createElement('li');
            item.textContent = change;
            list.append(item);
        }
        container.append(list);
    }
    function showWhatsNew() {
        for (const [minor, changes] of minorHistory(releasesBetween(null, appVersion))) {
            const section = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = 'Version ' + minor + (featureNames[minor] ? ' — ' + featureNames[minor] : '');
            section.append(summary);
            renderReleases(section, changes);
            $('versionHistory').append(section);
        }
        const key = 'scaleflow.whatsNewSeen.v1',
            dialog = $('whatsNewDialog');
        let seenVersion;
        try {
            seenVersion = localStorage.getItem(key);
        } catch (error) {
            console.error('Unable to check the last-seen app version', error);
            return;
        }
        if (validVersion(seenVersion)) {
            const updates = changesBetween(historyVersion(seenVersion), appVersion);
            if (!updates.length) return;
            $('updateIntro').textContent = 'Version ' + appVersion;
            renderReleases($('updateNotes'), updates);
        } else {
            $('whatsNewTitle').textContent = 'Welcome to ScaleFlow';
            $('updateIntro').textContent = 'Version ' + appVersion;
            $('welcomeHighlights').hidden = false;
        }
        dialog.addEventListener(
            'close',
            () => {
                try {
                    // An older tab must not undo a newer acknowledgement.
                    const latest = localStorage.getItem(key);
                    if (!validVersion(latest) || compareVersions(latest, appVersion) < 0)
                        localStorage.setItem(key, appVersion);
                } catch (error) {
                    console.error('Unable to save the last-seen app version', error);
                }
            },
            { once: true }
        );
        dialog.showModal();
    }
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
        draw(true);
        save();
    });
    function save() {
        updateSettingsSummaries();
        try {
            if (page() || verticalMode()) pageDisplaySettings = { barsper: v('barsper'), systems: v('systems') };
            const values = {};
            for (const el of document.querySelectorAll('input[id]:not(#showHints),select[id]:not(#musicPicker)'))
                values[el.id] = el.type === 'checkbox' ? el.checked : el.value;
            if (exerciseDefaults) Object.assign(values, exerciseDefaults.values);
            localStorage.setItem(
                'scaleflow.settings.v1',
                JSON.stringify({
                    values,
                    durations: exerciseDefaults?.durations ?? checks.map((el) => el.checked),
                    settingsLevel,
                    hintsByLevel,
                    expandedSections: Object.fromEntries(
                        sectionHeaders.map((header) => [header.id, isExpanded(header)])
                    ),
                    syncOpen: $('syncSettings').open,
                    displayModes: { page: pageDisplaySettings },
                })
            );
        } catch (error) {
            console.error('Unable to save settings', error);
        }
    }
    function restore() {
        try {
            const s = JSON.parse(localStorage.getItem('scaleflow.settings.v1') || 'null');
            if (!s) return;
            const values = s.values || {},
                displayModes = s.displayModes || {};
            for (const level of settingsLevels) {
                if (typeof s.hintsByLevel?.[level] === 'boolean') hintsByLevel[level] = s.hintsByLevel[level];
            }
            setSettingsLevel(s.settingsLevel ?? 'Expert');
            if (values.mode === 'smart') {
                values.mode = 'shuffle';
                values.smartScroll = true;
            }
            if (!values.scoreLabels && values.names === true) values.scoreLabels = 'names';
            const savedPage = displayModes.page || {};
            const pageBars = hasOption('barsper', savedPage.barsper)
                ? String(savedPage.barsper)
                : values.mode !== 'scroll' && hasOption('barsper', values.barsper)
                  ? String(values.barsper)
                  : '2';
            const pageSystems = hasOption('systems', savedPage.systems)
                ? String(savedPage.systems)
                : hasOption('systems', values.systems)
                  ? String(values.systems)
                  : '3';
            pageDisplaySettings = { barsper: pageBars, systems: pageSystems };
            for (const [id, val] of Object.entries(values)) {
                const el = $(id);
                if (!el || ['range', 'mode', 'barsper', 'systems', 'showHints', 'savedSection'].includes(id))
                    continue;
                if (el.type === 'checkbox') el.checked = !!val;
                else if (el.tagName === 'SELECT') {
                    if ([...el.options].some((o) => o.value === String(val))) el.value = val;
                } else el.value = val;
            }
            $('mode').value =
                values.mode === 'scroll'
                    ? 'scroll'
                    : values.mode === 'shuffle'
                      ? 'shuffle'
                      : values.mode === 'vertical'
                        ? 'vertical'
                        : 'page';
            $('barsper').value = pageDisplaySettings.barsper;
            $('systems').value = pageDisplaySettings.systems;
            ranges(values.range);
            if (Array.isArray(s.durations)) checks.forEach((el, i) => (el.checked = !!s.durations[i]));
            for (const header of sectionHeaders) setSection(header, s.expandedSections?.[header.id] !== false);
            $('syncSettings').open = s.syncOpen !== false;
            updateSectionToggle();
            // Passage options are populated separately after settings restoration.
            return values.savedSection;
        } catch (error) {
            console.error('Unable to restore settings', error);
        }
    }
    $('reset').addEventListener('click', () => {
        if (exerciseDefaults) returnToExercises();
        else reset();
        closeDesktopSettings();
    });
    $('hear').addEventListener('click', () =>
        hear(loop && (active < 0 || active === loop.lastNote) ? loop.firstNote : Math.max(0, active + 1))
    );
    svg.addEventListener('click', (e) => {
        if (suppressVerticalTouchClick) {
            suppressVerticalTouchClick = false;
            clearTimeout(verticalTouchClickTimer);
            return;
        }
        if (panelOpen || performance.now() < ignoreNoteUntil || (verticalMode() && e.detail > 1)) return;
        if (repeatEnabled) return;
        const el = e.target.closest('[data-note]');
        if (el) hear(Number(el.dataset.note));
    });
    $('tempo').addEventListener('input', () => changeTempo(n('tempo')));
    $('slower').addEventListener('click', () => changeTempo(n('tempo') - 5));
    $('faster').addEventListener('click', () => changeTempo(n('tempo') + 5));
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
        if (v('source') === 'sample') loadSamples();
        if (exerciseDefaults) {
            exerciseDefaults.values.range = v('range');
            openSong();
            return;
        }
        reset();
        save();
    });
    $('clef').addEventListener('change', () => {
        const expandPiano = grandStaff() && v('inst') === 'piano' && v('range') === '28,35';
        ranges(expandPiano ? '21,35' : v('range'));
        if (exerciseDefaults) {
            exerciseDefaults.values.range = v('range');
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
            pageKey = '';
            describe();
            if (running) {
                pos = (clock() - anchor) / beat;
                updateActive();
                requeue();
            }
            draw(true);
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
            if (exerciseDefaults) openSong();
            else {
                reset();
                save();
            }
        });
    $('countInMode').addEventListener('change', save);
    $('smartScroll').addEventListener('change', () => {
        smartFollow = null;
        save();
    });
    $('shuffleDuration').addEventListener('input', () => {
        $('shuffleDurationval').textContent = n('shuffleDuration').toFixed(1) + ' sec';
        save();
    });
    $('shufflePreview').addEventListener('click', () => {
        if (running || countIn || !shuffleMode()) return;
        const row = verticalRowHeight();
        if (!row) return;
        const lastVisible = Math.floor((paper.scrollTop + paper.clientHeight - 1) / row);
        if (verticalShufflePreviewOrigin === null) verticalShufflePreviewOrigin = paper.scrollTop;
        scrollVerticalShuffleSystem(Math.max(0, lastVisible - 1), true);
        panel(false, true);
    });
    function reflowDisplay() {
        positionScore();
        save();
    }
    function clearVerticalInput() {
        verticalResumeBar = null;
        verticalTouchDown = verticalTouchTap = null;
        suppressVerticalTouchClick = false;
        clearTimeout(verticalTouchClickTimer);
    }
    function resetVerticalFollow() {
        cancelVerticalShuffleForUser();
        verticalUserScrollUntil = 0;
        smartFollow = null;
        verticalFollowStart = null;
        verticalFollowTop = 0;
        verticalShuffleTarget = null;
    }
    function refreshScore() {
        describe();
        status();
        draw(true);
    }
    function positionScore() {
        clearVerticalInput();
        verticalSelectedBar = null;
        resetVerticalFollow();

        // Render around the playhead before measuring the new rows. Scrolling
        // here must never seek playback or round the position to a barline.
        const system = verticalMode() ? Math.floor(measure() / measuresPerSystem()) : 0;
        verticalStartSystem = Math.min(maximumVerticalStart(), Math.max(0, system - verticalWindowStep));
        seen = -1;
        signature = '';
        refreshScore();
        if (verticalMode()) {
            const row = verticalRowHeight();
            const top = row && scrollHoldsEnabled() ? readingTop(system, row) : system;
            setVerticalScrollTop(playbackScrollTop(top * row, row));
            beginVerticalFollow();
        }
    }
    $('mode').addEventListener('change', () => {
        $('barsper').value = pageDisplaySettings.barsper;
        $('systems').value = pageDisplaySettings.systems;
        reflowDisplay();
    });
    $('barsper').addEventListener('change', reflowDisplay);
    for (const id of [
        'mixDiagrams',
        'notation',
        'spacing',
        'beams',
        'largeHighlight',
        'scoreLabels',
        'format',
        'bars',
        'numbers',
        'zoom',
        'systems',
    ])
        $(id).addEventListener('change', () => {
            seen = -1;
            signature = '';
            refreshScore();
            save();
        });
    for (const id of ['audio', 'tone', 'source', 'trans', 'pianoPedal'])
        $(id).addEventListener('change', async () => {
            if (id === 'source') {
                $('tone').disabled = v('source') === 'sample';
                if (v('source') === 'sample') await loadSamples();
                else $('tone').value = 'pure';
            }
            describe();
            if (running) {
                pos = (clock() - anchor) / beat;
                updateActive();
                stopSounds();
                requeue();
            } else if (!started) pos = loopStart();
            draw(true);
            save();
        });
    $('vol').addEventListener('input', () => {
        $('volval').textContent = v('vol') + '%';
        save();
    });
    $('metro').addEventListener('change', () => {
        $('accent').disabled = $('accent').parentElement.hidden = !c('metro');
        save();
    });
    $('accent').addEventListener('change', save);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            pause();
            save();
        }
    });
    ranges('28,35', true);
    setSettingsLevel('Beginner');
    const savedPassageId = restore();
    applyTheme();
    describe();
    readSavedSections(savedPassageId);
    $('tone').disabled = v('source') === 'sample';
    $('bpm').textContent = v('tempo') + ' BPM';
    $('chanceval').textContent = v('chance') + '%';
    $('volval').textContent = v('vol') + '%';
    sync(n('sync'));
    rhythms();
    showWhatsNew();
    orient();
    let dimensions = '';
    if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
            orient();
            const key = paper.clientWidth + 'x' + paper.clientHeight;
            if (key !== dimensions) {
                dimensions = key;
                status();
                draw(true);
            }
        });
        ro.observe(app);
        ro.observe(paper);
    }
    window.addEventListener('resize', () => {
        orient();
        draw(true);
    });
})();
