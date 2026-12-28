'use strict';
import {
    letters,
    sh,
    fl,
    sigs,
    triads,
    pianoSet,
    fretOptions,
    chordNames,
    strumStyles,
    chordStyles,
    patternSlots,
    defaultChords,
    chordLength,
    minorKeys,
    positionsFor,
    midi,
    keyAcc,
    inScale,
} from './app/music/theory.mjs?v=1.36.10';
import { createGenerator, createChordBuilder } from './app/music/generation.mjs?v=1.36.10';
import { createPractice } from './app/practice.mjs?v=1.36.11';
import { createLevels, createMixControls } from './app/settings.mjs?v=1.36.11';
import { createPlayhead, createPlaybackStart } from './app/playback.mjs?v=1.36.11';
import { createLayout } from './app/layout.mjs?v=1.36.11';
import { createNotation } from './app/notation.mjs?v=1.36.11';
import { createPages } from './app/pages.mjs?v=1.36.11';
import { createAudio } from './app/audio.mjs?v=1.36.11';
import { createHolds, createFollow, createDisplay } from './app/scroll.mjs?v=1.36.11';
import { presets, validSavedSection, remapSlurEndpoints } from './app/passages.mjs?v=1.36.11';
import { createStorage } from './app/storage.mjs?v=1.36.11';
import {
    featureNames,
    historyVersion,
    validVersion,
    compareVersions,
    releasesBetween,
    changesBetween,
    minorHistory,
} from './app/releases.mjs?v=1.36.11';
import { songBook, songMelody } from './app/songs.mjs?v=1.36.11';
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
    const {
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
    } = createPractice({ v, c, n });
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
    // Factories share live score and playback state. Their other inputs are stable UI and platform callbacks.
    const session = {
        settingsLevel: 'Beginner',
        ctx: null,
        ac: false,
        running: false,
        starting: false,
        started: false,
        anchor: 0,
        pos: -1,
        beat: 1,
        raf: 0,
        timer: 0,
        voices: new Set(),
        version: 0,
        lastFrame: 0,
        sampleManifest: null,
        sampleBank: new Map(),
        generator: null,
        durs: [4, 1, 0.5, 0.25],
        M: 4,
        events: [],
        bars: new Map(),
        active: -1,
        nextAudio: 0,
        nextBeat: 0,
        manual: new Map(),
        seen: -1,
        signature: '',
        loop: null,
        audioShift: 0,
        loadedSection: null,
        pageDisplaySettings: { barsper: '2', systems: '3' },
        verticalStartSystem: 0,
        verticalRenderedRows: 0,
        verticalShuffleTarget: null,
        verticalShuffleAnimation: 0,
        verticalShufflePreviewOrigin: null,
        verticalUserScrollUntil: 0,
        verticalLastScrollTop: 0,
        verticalSelectedBar: null,
        verticalResumeBar: null,
        verticalTouchDown: null,
        verticalTouchTap: null,
        suppressVerticalTouchClick: false,
        verticalTouchClickTimer: 0,
        smartFollow: null,
        verticalFollowStart: null,
        verticalFollowTop: 0,
        countIn: null,
        savedSections: [],
        savedSectionsReady: true,
    };
    const { updateChordChoices, setSettingsLevel, settingsLevels, hintsByLevel } = createLevels(session, { $ });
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
        hintsByLevel[session.settingsLevel] = $('showHints').checked;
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

    $('settingsLevels').addEventListener('click', (event) => {
        if (!event.target.dataset.level) return;
        setSettingsLevel(event.target.dataset.level);
        save();
    });
    $('moreSettings').addEventListener('click', () => {
        setSettingsLevel(settingsLevels[settingsLevels.indexOf(session.settingsLevel) + 1]);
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
    let pool = [];
    let scrollLoop = null;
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
    const loopStart = () => (session.loop ? session.loop.first * session.M : 0);
    const loopLength = () => (session.loop.end - session.loop.first) * session.M;
    const clock = () => (session.ac && session.ctx ? session.ctx.currentTime : performance.now() / 1000),
        offset = () => n('sync') / 1000;
    const page = () => v('mode') === 'page',
        verticalMode = () => ['vertical', 'shuffle'].includes(v('mode')),
        shuffleMode = () => v('mode') === 'shuffle',
        horizontalScrollMode = () => v('mode') === 'scroll',
        continuous = () => !page(),
        size = () => measuresPerSystem() * systemsPerPage(),
        measure = () => Math.max(session.loop?.first ?? 0, Math.floor(session.pos / session.M)),
        section = () => (page() ? (adaptivePage() ? currentPage().index : Math.floor(measure() / size())) : 0);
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
    // Snapshot musical choices at reset. Layout and tempo can change during a run without
    // restarting the pitch pattern or shuffling the remaining chords.
    function exerciseSettings() {
        const piano = v('inst') === 'piano';
        return {
            ...chordOptions(),
            inst: v('inst'),
            clef: v('clef'),
            key: v('key'),
            ghostKey: ghostKeyEnabled(),
            practice: piano ? v('pianoPractice') : guitar() ? v('guitarPractice') : 'notes',
            chordChoice: v(piano ? 'pianoChoice' : 'chordChoice'),
            chordOrder: v(piano ? 'pianoOrder' : 'chordOrder'),
            chordDuration: v(piano ? 'pianoDuration' : 'chordDuration'),
            range: v('range'),
            pattern: v('pattern'),
            guitarScale: v('guitarScale'),
            fingering: v('fingering'),
            minFret: n('minFret'),
            maxFret: n('maxFret'),
            meter: session.M,
            durations: session.durs,
            restChance: n('restChance'),
            mixFrequency: n('mixFrequency'),
            mixPlacement: v('mixPlacement'),
            mixCount: n('mixCount'),
            mixLength: v('mixLength'),
            accidentals: c('accidentals'),
            chance: n('chance'),
            ties: c('ties'),
            tenuto: c('tenuto'),
            slurs: c('slurs'),
        };
    }

    function barAt(m) {
        if (session.loadedSection)
            return session.bars.get(
                ((m % session.loadedSection.bars.length) + session.loadedSection.bars.length) %
                    session.loadedSection.bars.length
            );
        while (session.bars.size <= m) makeBar();
        return session.bars.get(m);
    }
    function get(i) {
        if (i < 0) return null;
        if (session.loadedSection) return session.events[i] || null;
        while (session.events.length <= i) makeBar();
        return session.events[i];
    }
    async function enableAudio() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) throw Error();
            if (!session.ctx || session.ctx.state === 'closed') session.ctx = new AC();
            if (session.ctx.state !== 'running') await session.ctx.resume();
            if (v('source') === 'sample') await loadSamples();
            return session.ctx.state === 'running';
        } catch {
            return false;
        }
    }
    function stopSounds() {
        for (const o of session.voices) {
            try {
                o.stop();
            } catch {
                /* Continue stopping the remaining voices if one fails. */
            }
        }
        session.voices.clear();
        session.manual.clear();
    }
    function schedule() {
        if (session.countIn) {
            const now = clock();
            while (session.countIn.next < session.M) {
                const delay = session.countIn.start + session.countIn.next * session.beat - now;
                if (delay > 0.12) break;
                if (session.countIn.sound && delay >= -0.1) sound(null, true, delay, session.countIn.next === 0);
                session.countIn.next++;
            }
            return;
        }
        if (!session.running) return;
        const now = clock(),
            horizon = now + 0.12;
        if (v('audio') === 'along') {
            for (let guard = 0; guard < 128; guard++) {
                if (session.loadedSection && !session.loop && session.nextAudio >= session.events.length) break;
                const e = get(session.nextAudio);
                const at = session.anchor + (e.b + session.audioShift) * session.beat + offset();
                if (at > horizon) break;
                if (!e.rest && !e.tieFrom && at >= now - 0.1) playAlong(e, at - now);
                advanceAudio();
            }
        }
        let bt = session.anchor + session.nextBeat * session.beat + offset(),
            guard = 0;
        while (bt <= horizon && guard++ < 128) {
            if (
                session.loadedSection &&
                !session.loop &&
                session.nextBeat * session.beat >= session.loadedSection.bars.length * session.M
            )
                break;
            if (c('metro') && bt >= now - 0.1)
                sound(null, true, bt - now, c('accent') && session.nextBeat % session.M === 0);
            bt = session.anchor + ++session.nextBeat * session.beat + offset();
        }
    }
    function requeue() {
        const threshold = session.pos - offset() / session.beat;
        const first = session.loop ? session.loop.firstNote : 0;
        session.nextAudio = Math.max(first, session.active - 32);
        session.audioShift = 0;
        let previous = null,
            previousShift = 0;
        while (true) {
            const next = get(session.nextAudio);
            if (!next || next.b + session.audioShift >= threshold - 0.00001) break;
            previous = next;
            previousShift = session.audioShift;
            advanceAudio();
        }
        session.nextBeat = Math.ceil(session.pos - offset() / session.beat - 0.00001);
        if (v('audio') === 'along' && previous) {
            while (previous.tieFrom && previous.i > first) previous = get(previous.i - 1);
            const rem = (previous.b + previousShift + held(previous) - threshold) * session.beat;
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
        if (nb !== session.beat) {
            if (session.countIn) {
                const now = clock(),
                    elapsed = Math.max(0, (now - session.countIn.start) / session.beat);
                stopSounds();
                session.beat = nb;
                session.countIn.start = now - elapsed * session.beat;
                session.countIn.next = Math.ceil(elapsed);
                schedule();
            } else if (session.running) {
                const now = clock();
                session.pos = (now - session.anchor) / session.beat;
                updateActive();
                stopSounds();
                session.beat = nb;
                session.anchor = now - session.pos * session.beat;
                requeue();
            } else {
                session.beat = nb;
                if (!session.started) session.pos = loopStart();
            }
        }
        status();
        draw(true);
        save();
    }
    const enlargement = 1.2;
    function measuresPerSystem() {
        const limit = n('barsper');
        if (!chordPractice()) return limit;
        const changes = Math.ceil(session.M / chordLength(v('chordDuration'), session.M));
        const fit = Math.floor((paper.clientWidth || 360) / (changes * 138));
        return Math.max(1, Math.min(limit, fit));
    }
    const adaptivePage = () => c('zoom') || v('systems') === 'fill';
    // Keep one copy of each generated event. Pages reference the original bars, not SVG snapshots.
    let pageKey = '',
        pageIndex = 0;
    const verticalWindowSystems = 24,
        verticalWindowStep = 8;
    let verticalScrollAdjusting = false;
    let verticalShufflePreviewing = false;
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
        if (session.loadedSection) {
            const groups = [];
            for (let r = 0; r < rows && first + r * bpr < session.loadedSection.bars.length; r++) {
                const group = [];
                for (let j = 0; j < bpr && first + r * bpr + j < session.loadedSection.bars.length; j++) {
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
            first = session.verticalStartSystem * bpr;
        const end = session.loadedSection ? session.loadedSection.bars.length : Infinity,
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
        const selected =
            repeatEnabled && session.loop && bar.number >= session.loop.first && bar.number < session.loop.end;
        const hovered = !repeatEnabled && !session.running && session.verticalSelectedBar === bar.number;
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
            (repeatEnabled && bar.number === session.loop?.first ? signs(x, 1) : '') +
            (repeatEnabled && bar.number + 1 === session.loop?.end ? signs(x + w, -1) : '')
        );
    }
    function renderVertical() {
        const sets = verticalSystems();
        session.verticalRenderedRows = sets.length;
        return renderPage(0, sets, true);
    }
    function verticalRowHeight() {
        return session.verticalRenderedRows
            ? svg.getBoundingClientRect().height / session.verticalRenderedRows
            : 0;
    }
    function maximumVerticalStart() {
        return session.loadedSection
            ? Math.max(
                  0,
                  Math.ceil(session.loadedSection.bars.length / measuresPerSystem()) - verticalWindowSystems
              )
            : Infinity;
    }
    function setVerticalScrollTop(value) {
        verticalScrollAdjusting = true;
        paper.scrollTop = Math.max(0, value);
        session.verticalLastScrollTop = paper.scrollTop;
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                verticalScrollAdjusting = false;
            })
        );
    }
    function setVerticalCurrentBar(barNumber) {
        const note = barAt(barNumber).notes[0];
        if (!note) return;
        session.verticalResumeBar = barNumber;
        session.pos = barNumber * session.M;
        session.active = note.i;
        session.started = true;
        session.nextAudio = session.active;
        session.audioShift = 0;
        session.smartFollow = null;
        session.verticalFollowStart = null;
        session.verticalFollowTop = 0;
        session.verticalShuffleTarget = null;
        session.verticalSelectedBar = null;
        status();
        draw(true);
    }
    function cancelVerticalShuffleAnimation() {
        if (session.verticalShuffleAnimation) cancelAnimationFrame(session.verticalShuffleAnimation);
        session.verticalShuffleAnimation = 0;
        verticalShufflePreviewing = false;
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
            if (
                (!preview && !session.running) ||
                (preview && (session.running || session.countIn)) ||
                !shuffleMode()
            ) {
                session.verticalShuffleAnimation = 0;
                verticalShufflePreviewing = false;
                return;
            }
            const progress = Math.min(1, (now - startedAt) / duration);
            const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
            const next = start + (destination - start) * eased;
            paper.scrollTop = preview ? next : playbackScrollTop(next, verticalRowHeight());
            if (progress < 1) session.verticalShuffleAnimation = requestAnimationFrame(step);
            else {
                session.verticalShuffleAnimation = 0;
                verticalShufflePreviewing = false;
            }
        }
        session.verticalShuffleAnimation = requestAnimationFrame(step);
    }
    function shiftVerticalWindow(delta) {
        const row = verticalRowHeight();
        if (!row) return false;
        const globalTop = paper.scrollTop / row;
        const next = Math.max(
            0,
            Math.min(maximumVerticalStart(), Math.floor(globalTop), session.verticalStartSystem + delta)
        );
        if (next === session.verticalStartSystem) return false;
        session.verticalStartSystem = next;
        draw(true);
        setVerticalScrollTop(globalTop * (verticalRowHeight() || row));
        return true;
    }
    function topVisibleVerticalSystem() {
        const row = verticalRowHeight();
        return row ? Math.floor((paper.scrollTop + row - 1) / row) : 0;
    }
    function beginVerticalFollow() {
        session.verticalFollowStart = session.pos / (session.M * measuresPerSystem());
        const row = verticalRowHeight();
        session.verticalFollowTop = row ? paper.scrollTop / row : 0;
    }
    function seekVerticalToBar(barNumber, force = false) {
        if (session.loadedSection && barNumber >= session.loadedSection.bars.length) return;
        const note = barAt(barNumber).notes[0];
        if (
            !note ||
            (!force && measure() === barNumber) ||
            (force && Math.abs(session.pos - barNumber * session.M) < 0.001)
        )
            return;
        const resume = session.running;
        if (resume) pause();
        else halt();
        if (repeatEnabled && !session.loadedSection) setRepeatMode(false);
        session.pos = barNumber * session.M;
        session.active = note.i;
        session.started = true;
        session.nextAudio = session.active;
        session.audioShift = 0;
        if (resume) {
            beginVerticalFollow();
            session.running = true;
            session.anchor = clock() - session.pos * session.beat;
            session.lastFrame = 0;
            requeue();
            session.timer = setInterval(schedule, 25);
            session.raf = requestAnimationFrame(tick);
        }
        status();
        draw(true);
    }
    function alignVerticalPlayhead() {
        if (!verticalMode() || session.countIn) return;
        const topSystem = topVisibleVerticalSystem(),
            firstBar = topSystem * measuresPerSystem();
        const note = session.active >= 0 ? svg.querySelector(`[data-note="${session.active}"]`) : null;
        const noteAboveView = note && note.getBoundingClientRect().bottom < paper.getBoundingClientRect().top;
        const playheadAboveSystem =
            session.active >= 0 ? session.events[session.active]?.measure < topSystem : measure() < firstBar;
        if (
            (!noteAboveView && !playheadAboveSystem) ||
            (session.loadedSection && firstBar >= session.loadedSection.bars.length)
        )
            return;
        seekVerticalToBar(firstBar);
    }
    function followVerticalPlayback() {
        if (!verticalMode() || !session.running) return;
        if (shuffleMode()) {
            followVerticalShuffle();
            return;
        }
        const row = verticalRowHeight();
        if (!row) return;
        const systemPosition = session.pos / (session.M * measuresPerSystem());
        if (session.verticalFollowStart === null) beginVerticalFollow();
        if (systemPosition < session.verticalFollowStart) {
            beginVerticalFollow();
            return;
        }
        const catchUp = scrollHoldsEnabled();
        if (catchUp && followSmartScroll(row, true)) return;
        const movement = catchUp
            ? systemPosition - paper.clientHeight / row / 3 - session.verticalFollowTop
            : systemPosition - session.verticalFollowStart - 2;
        if (movement <= 0) return;
        const desiredTop = session.verticalFollowTop + movement;
        if (catchUp && desiredTop * row <= paper.scrollTop) return;
        const visibleRows = paper.clientHeight / row;
        const windowBuffer = Math.max(0, (session.verticalRenderedRows - visibleRows) / 2);
        const nextStart = Math.max(0, Math.min(maximumVerticalStart(), Math.floor(desiredTop - windowBuffer)));
        if (nextStart !== session.verticalStartSystem)
            shiftVerticalWindow(nextStart - session.verticalStartSystem);
        const scrollTop = Math.max(0, desiredTop * row);
        if (Math.abs(paper.scrollTop - scrollTop) > 0.5) paper.scrollTop = scrollTop;
    }
    function scrollVerticalShuffleSystem(system, preview = false) {
        const row = verticalRowHeight();
        if (!row) return;
        const visibleRows = paper.clientHeight / row;
        const requiredStart = Math.ceil(system - (session.verticalRenderedRows - visibleRows));
        const nextStart = Math.max(
            session.verticalStartSystem,
            Math.min(maximumVerticalStart(), Math.floor(paper.scrollTop / row), requiredStart)
        );
        if (nextStart > session.verticalStartSystem) shiftVerticalWindow(nextStart - session.verticalStartSystem);
        animateVerticalShuffle(system * row, preview);
    }
    function apply(data) {
        const vertical = verticalMode(),
            width = paper.clientWidth || 360,
            height = paper.clientHeight || 300;
        paper.classList.toggle('horizontalScroll', horizontalScrollMode());
        paper.classList.toggle('verticalScroll', vertical);
        svg.setAttribute('viewBox', `0 0 ${data.W} ${data.H}`);
        const rowHeight = vertical && session.verticalRenderedRows ? data.H / session.verticalRenderedRows : 0;
        const rowsToFit = Math.min(2, session.verticalRenderedRows);
        const fit = rowHeight
            ? Math.min(width / data.W, Math.max(1, height - 3) / (rowsToFit * rowHeight))
            : Math.min(width / data.W, height / data.H);
        const displayWidth = horizontalScrollMode() ? width : Math.min(width, data.W * fit);
        stage.style.width = displayWidth + 'px';
        stage.style.marginLeft = Math.max(0, (width - displayWidth) / 2) + 'px';
        stage.style.marginTop =
            vertical && session.verticalRenderedRows
                ? ((session.verticalStartSystem * data.H) / session.verticalRenderedRows) * fit + 'px'
                : '0px';
        svg.innerHTML = data.s;
    }
    function highlightPattern(index, elapsedBeats) {
        const style = v(session.events[index]?.mixed ? 'mixStrum' : 'chordStyle');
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
                c('largeHighlight') ? session.active : '',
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
            changed = p !== session.seen;
        if (horizontalScrollMode() || force || sig !== session.signature) {
            apply(page() ? renderPage(p) : verticalMode() ? renderVertical() : renderScroll());
            session.signature = sig;
            if (changed) {
                session.seen = p;
                if (!verticalMode()) paper.scrollLeft = paper.scrollTop = 0;
            }
        } else {
            for (const el of svg.querySelectorAll('[data-note]')) {
                const e = get(Number(el.dataset.note));
                if (e) el.classList.toggle('red', isRed(e));
            }
        }
        const current = session.events[session.active];
        if (current?.chord && !current.piano && (!current.mixed || c('mixDiagrams'))) {
            highlightPattern(session.active, session.pos - current.b);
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
        const inLibrary = !!session.loadedSection?.library;
        $('musicSource').value = inLibrary ? 'library' : session.loadedSection ? 'saved' : 'generated';
        refreshMusicPicker();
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
        $('pianoPedal').disabled = v('inst') !== 'piano' || v('source') !== 'sample';
        $('pianoPedal').parentElement.hidden = $('pianoPedal').disabled;
        $('accent').parentElement.hidden = !c('metro');
    }
    function status() {
        const s = session.countIn
            ? session.countIn.visual
                ? 'Count-in ' + session.countIn.remaining
                : 'Count-in'
            : session.running
              ? 'Playing'
              : session.started
                ? 'Paused'
                : 'Ready';
        if ($('status').textContent !== s) $('status').textContent = s;
        $('start').textContent =
            session.running || session.countIn ? 'Ⅱ Pause' : session.started ? '▶ Resume' : '▶ Start';
        $('position').textContent =
            (continuous() ? '' : (page() ? 'Page ' : 'System ') + (section() + 1) + ' · ') +
            'Measure ' +
            (measure() + 1) +
            (session.pos >= loopStart() ? ' · Beat ' + (Math.floor(session.pos % session.M) + 1) : '');
        if (repeatEnabled && !session.loop) $('position').textContent = 'Tap a bar or drag across bars';
        if (session.countIn?.visual) {
            $('countdown').textContent = session.countIn.remaining;
            $('countdown').hidden = false;
        }
        $('start').disabled = session.starting || (repeatEnabled && !session.loop);
        $('repeat').disabled = session.starting || !!session.countIn;
        $('saveSection').disabled = session.starting || !session.savedSectionsReady || !session.loop;
        $('pageNav').hidden = !page();
        $('shufflePreview').disabled = !shuffleMode() || session.running || !!session.countIn;
        $('prevPage').disabled = session.starting || !page() || section() === 0;
        $('nextPage').disabled =
            session.starting || (!!session.loadedSection && page() && !pageSystems(section() + 1).length);
        const slider = $('tempo');
        const fraction = (slider.valueAsNumber - slider.min) / (slider.max - slider.min);
        slider.style.setProperty('--tempo-fill', fraction * 100 + '%');
        $('slower').disabled = fraction <= 0;
        $('faster').disabled = fraction >= 1;
    }
    // Keep the cue outside the SVG, which horizontal scroll mode rebuilds every frame.
    const playbackCue = $('playbackCue');
    function clearCountIn() {
        session.countIn = null;
        $('countdown').hidden = true;
        playbackCue.hidden = true;
    }
    function updatePlaybackCue(progress) {
        if (!session.countIn.resume || session.active < 0) return;
        const current = svg.querySelector(`[data-note="${session.active}"]`);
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
        session.running = false;
        clearInterval(session.timer);
        cancelAnimationFrame(session.raf);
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
        if (!session.running && !session.countIn) return;
        if (session.running) {
            session.pos = (clock() - session.anchor) / session.beat;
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
        session.loop = null;
        if (!enabled) session.verticalSelectedBar = null;
        clearVerticalInput();
        session.audioShift = 0;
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
        if (session.running) {
            session.pos = (clock() - session.anchor) / session.beat;
            updateActive();
            stopSounds();
        }
        if (session.loop && session.pos < loopStart()) {
            session.pos = loopStart();
            if (session.running) session.anchor = clock() - session.pos * session.beat;
        }
        setRepeatMode(!repeatEnabled);
        const savedLoop = repeatEnabled && repeatForPage();
        if (savedLoop) {
            selectRange(savedLoop.first, savedLoop.end - 1, false);
            return;
        }
        if (!repeatEnabled && (session.started || session.pos > 0)) {
            session.active = barAt(measure()).notes[0].i - 1;
            updateActive();
            session.started = true;
        }
        status();
        draw(true);
        if (session.running) requeue();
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
        session.loop = { first, end, firstNote: barAt(first).notes[0].i, lastNote: barAt(end - 1).notes.at(-1).i };
        session.verticalSelectedBar = verticalMode() ? first : null;
        session.verticalResumeBar = session.verticalSelectedBar;
        if (remember && page()) {
            const previous = repeatForPage();
            if (previous) pageLoops.delete(previous.first);
            pageLoops.set(first, session.loop);
        } else if (remember) scrollLoop = session.loop;
        keyboardAnchor = from;
        keyboardEnd = to;
        session.audioShift = 0;
        session.started = false;
        session.pos = loopStart();
        session.active = -1;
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
                verticalMode() &&
                !repeatEnabled &&
                !session.running &&
                !session.countIn &&
                !session.starting &&
                !panelOpen
                    ? barUnderPointer(e, false)
                    : null;
            session.verticalTouchDown =
                bar === null
                    ? null
                    : {
                          id: e.pointerId,
                          bar,
                          x: e.clientX,
                          y: e.clientY,
                          time: performance.now(),
                      };
            if (bar === null) session.verticalTouchTap = null;
        }
        if (
            !repeatEnabled ||
            session.countIn ||
            session.running ||
            session.starting ||
            panelOpen ||
            !e.isPrimary ||
            e.button !== 0
        )
            return;
        const first = barUnderPointer(e, false);
        if (first === null) return;
        e.preventDefault();
        svg.setPointerCapture(e.pointerId);
        selection = { id: e.pointerId, first, last: first };
        showRange(first, first);
    });
    svg.addEventListener('pointerup', (e) => {
        const down = session.verticalTouchDown;
        if (e.pointerType !== 'touch' || !down || down.id !== e.pointerId) return;
        session.verticalTouchDown = null;
        const now = performance.now(),
            dx = e.clientX - down.x,
            dy = e.clientY - down.y;
        const bar =
            verticalMode() &&
            !repeatEnabled &&
            !session.running &&
            !session.countIn &&
            !session.starting &&
            !panelOpen
                ? barUnderPointer(e, false)
                : null;
        if (bar !== down.bar || dx * dx + dy * dy > 625 || now - down.time > 600) {
            session.verticalTouchTap = null;
            return;
        }
        const previous = session.verticalTouchTap;
        if (
            previous &&
            previous.bar === bar &&
            now - previous.time <= 450 &&
            (e.clientX - previous.x) ** 2 + (e.clientY - previous.y) ** 2 <= 900
        ) {
            session.verticalTouchTap = null;
            session.suppressVerticalTouchClick = true;
            clearTimeout(session.verticalTouchClickTimer);
            session.verticalTouchClickTimer = setTimeout(() => {
                session.suppressVerticalTouchClick = false;
            }, 500);
            setVerticalCurrentBar(bar);
        } else {
            session.verticalTouchTap = { bar, x: e.clientX, y: e.clientY, time: now };
        }
    });
    svg.addEventListener('pointercancel', (e) => {
        if (session.verticalTouchDown?.id === e.pointerId) session.verticalTouchDown = null;
        session.verticalTouchTap = null;
    });
    svg.addEventListener('pointermove', (e) => {
        if (selection?.id !== e.pointerId) {
            if (
                e.pointerType === 'mouse' &&
                verticalMode() &&
                !repeatEnabled &&
                !session.running &&
                !session.countIn &&
                !session.starting &&
                !panelOpen
            ) {
                const bar = barUnderPointer(e, false);
                if (bar !== null && bar !== session.verticalSelectedBar) {
                    session.verticalSelectedBar = bar;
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
        if (selection?.id !== e.pointerId || session.running || session.starting) return;
        const { first, last } = selection;
        selection = null;
        selectRange(first, barUnderPointer(e, true) ?? last);
    });
    svg.addEventListener('dblclick', (e) => {
        if (
            !verticalMode() ||
            repeatEnabled ||
            session.running ||
            session.countIn ||
            session.starting ||
            panelOpen
        )
            return;
        const bar = barUnderPointer(e, false);
        if (bar === null) return;
        e.preventDefault();
        setVerticalCurrentBar(bar);
    });
    svg.addEventListener('lostpointercapture', (e) => {
        if (selection?.id !== e.pointerId) return;
        selection = null;
        repeatButton.textContent = '↻ Repeat';
        if (session.loop) showRange(session.loop.first, session.loop.end - 1);
        else draw(true);
    });
    svg.addEventListener('keydown', (e) => {
        if (
            !repeatEnabled ||
            session.countIn ||
            session.running ||
            session.starting ||
            !['ArrowLeft', 'ArrowRight'].includes(e.key)
        )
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
        if (!page() || session.starting || panelOpen || guide.open || selection) return;
        const target = section() + delta;
        if (target < 0) return;
        if (session.loadedSection && !pageSystems(target).length) return;
        pause();
        halt();
        if (repeatEnabled && !session.loadedSection) setRepeatMode(false);
        const first = adaptivePage() ? packedAt(target).first : target * size();
        const note = barAt(first).notes[0];
        session.pos = first * session.M;
        session.active = note.i;
        session.started = true;
        session.nextAudio = session.active;
        session.audioShift = 0;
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
            session.verticalUserScrollUntil = performance.now() + 500;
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
        if (verticalMode()) session.verticalUserScrollUntil = performance.now() + 1200;
        if (!page() || selection || panelOpen || session.starting || !e.isPrimary || e.button !== 0) return;
        pageSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
        ignoreNoteUntil = 0;
    });
    paper.addEventListener('pointermove', (e) => {
        if (verticalMode() && e.buttons) session.verticalUserScrollUntil = performance.now() + 500;
        if (pageSwipe?.id !== e.pointerId) return;
        if (Math.abs(e.clientX - pageSwipe.x) > 10 && !paper.hasPointerCapture(e.pointerId)) {
            paper.setPointerCapture(e.pointerId);
        }
    });
    paper.addEventListener('pointerup', (e) => {
        if (verticalMode()) session.verticalUserScrollUntil = performance.now() + 500;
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
            if (session.smartFollow && !session.smartFollow.skip) {
                if (scrollTop === session.smartFollow.lastTop) return;
                session.smartFollow = null;
            }
            const scrolledBack = scrollTop < session.verticalLastScrollTop - 1;
            session.verticalLastScrollTop = scrollTop;
            const row = verticalRowHeight();
            if (!row) return;
            const localTop = paper.scrollTop / row - session.verticalStartSystem;
            const nearTop = localTop < 2;
            const nearBottom = localTop + paper.clientHeight / row > session.verticalRenderedRows - 2;
            if (nearTop && session.verticalStartSystem > 0) shiftVerticalWindow(-verticalWindowStep);
            else if (nearBottom) shiftVerticalWindow(verticalWindowStep);
            if (!verticalShufflePreviewing) {
                if (scrolledBack && performance.now() < session.verticalUserScrollUntil && !session.countIn) {
                    const firstBar = topVisibleVerticalSystem() * measuresPerSystem();
                    session.verticalSelectedBar = session.started && !session.running ? firstBar : null;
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
            if (verticalMode() && e.deltaY < 0) session.verticalUserScrollUntil = performance.now() + 300;
        },
        { passive: true }
    );
    paper.addEventListener('pointercancel', () => {
        pageSwipe = null;
    });
    function resetScorePlayback() {
        session.version++;
        session.starting = session.started = false;
        halt();
        session.active = -1;
        session.nextAudio = session.nextBeat = 0;
    }

    function resetScoreView() {
        resetVerticalFollow();
        session.verticalLastScrollTop = 0;
        session.verticalSelectedBar = null;
        pages.length = pageIndex = 0;
        session.verticalStartSystem = session.verticalRenderedRows = 0;
        paper.scrollTop = 0;
        pageKey = '';
        pageSwipe = null;
        session.signature = '';
        session.seen = -1;
    }

    function beginScore(entry) {
        resetScorePlayback();
        session.loadedSection = entry;
        pageLoops.clear();
        scrollLoop = null;
        setRepeatMode(entry !== null);
        session.generator = null;
        pool = [];
        session.events = [];
        session.bars.clear();
        resetScoreView();
    }

    /** Use for a new exercise. For layout changes use reflowDisplay() to keep the current music and beat. */
    function reset() {
        beginScore(null);
        session.beat = 60 / n('tempo');
        session.pos = loopStart();
        syncMixedOptions();
        session.generator = createGenerator(exerciseSettings(), { needsScrollHold });
        session.events = session.generator.events;
        pool = session.generator.pool;
        if (guitar()) $('range').value = pool[0].d + ',' + pool.at(-1).d;
        get(0);
        refreshScore();
    }

    function tick(t) {
        if (!session.running && !session.countIn) return;
        if (session.lastFrame && t - session.lastFrame > 3000) {
            halt();
            status();
            draw(true);
            return;
        }
        session.lastFrame = t;
        const now = clock();
        if (session.countIn) {
            const elapsed = Math.max(0, (now - session.countIn.start) / session.beat);
            if (elapsed < session.M) {
                const remaining = session.M - Math.floor(elapsed);
                if (remaining !== session.countIn.remaining) {
                    session.countIn.remaining = remaining;
                    status();
                }
                updatePlaybackCue(elapsed / session.M);
                session.raf = requestAnimationFrame(tick);
                return;
            }
            // Keep the playhead frozen until the last count-in beat has elapsed.
            session.anchor = session.countIn.start + session.M * session.beat - session.pos * session.beat;
            clearCountIn();
            session.running = session.started = true;
            requeue();
            if (verticalMode()) beginVerticalFollow();
        }
        session.pos = (now - session.anchor) / session.beat;
        if (
            session.loadedSection &&
            !session.loop &&
            session.pos >= session.loadedSection.bars.length * session.M
        ) {
            halt();
            session.started = false;
            session.pos = 0;
            session.active = -1;
            session.nextAudio = session.nextBeat = 0;
            status();
            draw(true);
            return;
        }
        updateActive();
        followVerticalPlayback();
        status();
        draw();
        if (verticalMode()) keepPlaybackVisible();
        session.raf = requestAnimationFrame(tick);
    }
    async function hear(i) {
        const e = get(i),
            g = session.version;
        if (session.countIn || !e || e.rest || v('audio') === 'silent') return;
        if (!(await enableAudio()) || g !== session.version || session.countIn) return;
        const pattern = e.chord && !e.piano && v(e.mixed ? 'mixStrum' : 'chordStyle') !== 'together';
        if (pattern && !session.running) stopSounds();
        const seconds = session.beat,
            dur = pattern ? e.d * seconds : Math.min(1.5, e.d * seconds * 0.92);
        if (!sound(e, false, 0, false, dur)) return;
        const start = performance.now(),
            until = start + dur * 1000;
        session.manual.set(i, until);
        draw(true);
        if (pattern && (!e.mixed || c('mixDiagrams')) && !session.running) {
            const subdivisions = patternSlots(v(e.mixed ? 'mixStrum' : 'chordStyle'));
            for (let slot = 0; slot < e.d * subdivisions; slot++) {
                setTimeout(
                    () => {
                        if (session.manual.get(i) === until && !session.running)
                            highlightPattern(i, slot / subdivisions);
                    },
                    (slot * seconds * 1000) / subdivisions
                );
            }
        }
        setTimeout(
            () => {
                if (g !== session.version || session.manual.get(i) !== until) return;
                session.manual.delete(i);
                draw(pattern || c('largeHighlight'));
            },
            dur * 1000 + 15
        );
    }
    function rhythms() {
        session.M = n('meter');
        let msg = '';
        for (const el of checks) {
            el.disabled = Number(el.dataset.d) > session.M;
            if (el.disabled) el.checked = false;
        }
        let chosen = checks.filter((el) => el.checked && !el.disabled);
        if (!chosen.length || session.M % Math.min(...chosen.map((el) => Number(el.dataset.d))) !== 0) {
            checks[2].checked = true;
            chosen = checks.filter((el) => el.checked && !el.disabled);
            msg = 'Quarters added. ';
        }
        session.durs = chosen.map((el) => Number(el.dataset.d));
        $('rhythmmsg').textContent = msg + session.M + ' beats / bar';
        reset();
        save();
    }
    function sync(value) {
        $('sync').value = Math.max(-300, Math.min(300, value));
        const a = n('sync');
        $('syncval').textContent = (a < 0 ? '−' : a > 0 ? '+' : '') + Math.abs(a) + ' ms';
        if (session.running) {
            session.pos = (clock() - session.anchor) / session.beat;
            updateActive();
            stopSounds();
            requeue();
        }
        save();
    }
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
        if (!library && !findSavedSection(selected)) {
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
        if (session.loadedSection?.library) {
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
        else if (session.savedSections.length) {
            const selected = findSavedSection(v('savedSection'));
            loadSavedSection(selected ?? session.savedSections.at(-1));
            panel(false, true);
        } else {
            $('musicSource').value = exerciseDefaults ? 'library' : session.loadedSection ? 'saved' : 'generated';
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

    function selectPassageLoop(barCount) {
        session.loop = { first: 0, end: barCount, firstNote: 0, lastNote: session.events.length - 1 };
        keyboardAnchor = 0;
        keyboardEnd = barCount - 1;
        session.pos = loopStart();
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
        if (!entry || !session.savedSectionsReady) return;
        session.savedSections = session.savedSections.filter((section) => section.id !== id);
        if (!writeSavedSections()) {
            session.savedSections.push(entry);
            refreshSavedSections();
            return;
        }
        refreshSavedSections();
        savedSectionMessage(`Deleted “${entry.name}”.`);
    });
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
            if (page() || verticalMode())
                session.pageDisplaySettings = { barsper: v('barsper'), systems: v('systems') };
            const values = {};
            for (const el of document.querySelectorAll('input[id]:not(#showHints),select[id]:not(#musicPicker)'))
                values[el.id] = el.type === 'checkbox' ? el.checked : el.value;
            if (exerciseDefaults) Object.assign(values, exerciseDefaults.values);
            localStorage.setItem(
                'scaleflow.settings.v1',
                JSON.stringify({
                    values,
                    durations: exerciseDefaults?.durations ?? checks.map((el) => el.checked),
                    settingsLevel: session.settingsLevel,
                    hintsByLevel,
                    expandedSections: Object.fromEntries(
                        sectionHeaders.map((header) => [header.id, isExpanded(header)])
                    ),
                    syncOpen: $('syncSettings').open,
                    displayModes: { page: session.pageDisplaySettings },
                })
            );
        } catch (error) {
            console.error('Unable to save settings', error);
        }
    }
    $('reset').addEventListener('click', () => {
        if (exerciseDefaults) returnToExercises();
        else reset();
        closeDesktopSettings();
    });
    $('hear').addEventListener('click', () =>
        hear(
            session.loop && (session.active < 0 || session.active === session.loop.lastNote)
                ? session.loop.firstNote
                : Math.max(0, session.active + 1)
        )
    );
    svg.addEventListener('click', (e) => {
        if (session.suppressVerticalTouchClick) {
            session.suppressVerticalTouchClick = false;
            clearTimeout(session.verticalTouchClickTimer);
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
            if (session.running) {
                session.pos = (clock() - session.anchor) / session.beat;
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
        session.smartFollow = null;
        save();
    });
    $('shuffleDuration').addEventListener('input', () => {
        $('shuffleDurationval').textContent = n('shuffleDuration').toFixed(1) + ' sec';
        save();
    });
    $('shufflePreview').addEventListener('click', () => {
        if (session.running || session.countIn || !shuffleMode()) return;
        const row = verticalRowHeight();
        if (!row) return;
        const lastVisible = Math.floor((paper.scrollTop + paper.clientHeight - 1) / row);
        if (session.verticalShufflePreviewOrigin === null) session.verticalShufflePreviewOrigin = paper.scrollTop;
        scrollVerticalShuffleSystem(Math.max(0, lastVisible - 1), true);
        panel(false, true);
    });
    // Bind the score pipeline once, before restoring settings or generating the first measure.
    const { updateActive, isRed } = createPlayhead(session, {
        loopStart,
        loopLength,
        shuffleMode,
        c,
        cancelVerticalShuffleAnimation,
        measuresPerSystem,
        draw,
        setVerticalScrollTop,
        paper,
        verticalRowHeight,
        get,
    });
    const { needed, staggerDiagrams, layout, scrollWidth } = createLayout(session, {
        c,
        v,
        mixedPractice,
        n,
        tabMode,
        chordPractice,
    });
    const { line, text, prefixWidth, barline, drawStaves, drawBar, metrics } = createNotation(session, {
        tabMode,
        grandStaff,
        v,
        tabTop,
        stringGap,
        staffGap,
        lowerStaff,
        bottom,
        c,
        isRed,
        name,
        n,
        pianoChords,
        guitar,
        horizontalScrollMode,
        staggerDiagrams,
        scrollWidth,
        pianoMixed,
    });
    const { packPage, renderPage, renderScroll } = createPages(session, {
        needed,
        v,
        systemsPerPage,
        targetWidth,
        prefixWidth,
        showKeySignature,
        measuresPerSystem,
        c,
        barAt,
        metrics,
        paper,
        pageSystems,
        drawStaves,
        ghostKeyEnabled,
        repeatMark,
        text,
        drawBar,
        layout,
        barline,
        enlargement,
        measure,
        scrollWidth,
        reduced,
        line,
    });
    const { held, sampleInstrument, unavailableSamples, loadSamples, sound, playAlong, advanceAudio } =
        createAudio(session, { v, get, updateHeading, n, loopLength });
    const { scrollHoldsEnabled, needsScrollHold, makeBar } = createHolds(session, {
        v,
        chordPractice,
        pianoChords,
        n,
        measuresPerSystem,
        metrics,
        paper,
        targetWidth,
    });
    const { readingTop, followSmartScroll, followVerticalShuffle } = createFollow(session, {
        paper,
        shuffleMode,
        c,
        measuresPerSystem,
        maximumVerticalStart,
        verticalWindowStep,
        draw,
        verticalRowHeight,
        scrollHoldsEnabled,
        measure,
        scrollVerticalShuffleSystem,
    });
    const {
        playbackScrollTop,
        keepPlaybackVisible,
        cancelVerticalShuffleForUser,
        reflowDisplay,
        clearVerticalInput,
        resetVerticalFollow,
        refreshScore,
        positionScore,
    } = createDisplay(session, {
        measuresPerSystem,
        measure,
        paper,
        maximumVerticalStart,
        verticalWindowStep,
        cancelVerticalShuffleAnimation,
        draw,
        verticalRowHeight,
        setVerticalScrollTop,
        save,
        describe,
        status,
        verticalMode,
        scrollHoldsEnabled,
        readingTop,
        beginVerticalFollow,
    });
    const { mixedPreview, syncMixedOptions } = createMixControls(session, { n, v, mixedPractice, $ });
    const { refreshSavedSections, findSavedSection, selectSavedSection, restoreSession } = createStorage(session, {
        $,
        refreshMusicPicker,
        Option,
        savedSectionsKey,
        validSavedSection,
        savedSectionMessage,
        settingsLevels,
        hintsByLevel,
        setSettingsLevel,
        hasOption,
        ranges,
        checks,
        sectionHeaders,
        setSection,
        updateSectionToggle,
        readStorage: (key) => localStorage.getItem(key),
        applyTheme,
        describe,
    });
    $('start').addEventListener(
        'click',
        createPlaybackStart(session, {
            cancelVerticalShuffleAnimation,
            paper,
            pause,
            verticalMode,
            setVerticalCurrentBar,
            enableAudio,
            stopSounds,
            updateActive,
            positionScore,
            requestAnimationFrame: requestAnimationFrame.bind(window),
            guide,
            document,
            status,
            v,
            clock,
            updatePlaybackCue,
            schedule,
            setInterval: setInterval.bind(window),
            tick,
        })
    );
    $('mode').addEventListener('change', () => {
        $('barsper').value = session.pageDisplaySettings.barsper;
        $('systems').value = session.pageDisplaySettings.systems;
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
            session.seen = -1;
            session.signature = '';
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
            if (session.running) {
                session.pos = (clock() - session.anchor) / session.beat;
                updateActive();
                stopSounds();
                requeue();
            } else if (!session.started) session.pos = loopStart();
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
    restoreSession();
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
