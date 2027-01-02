import { themeOptions, defaultTheme } from '../ui/theme.mjs?v=1.38.57';
import { createSettingsHints } from './hints.mjs?v=1.38.38';
import { settingsLevels, defaultPage } from '../state.mjs?v=1.36.13';
import {
    sigs,
    triads,
    fretOptions,
    chordNames,
    strumStyles,
    chordStyles,
    defaultChords,
} from '../music/theory.mjs?v=1.36.10';
import { presets } from '../library/passages.mjs?v=1.38.3';
import { songBook } from '../library/songs.mjs?v=1.36.14';

/** Both entry points render the same settings into their own layout containers. */
export function settingsMarkup() {
    const opts = (arr, selected) =>
        arr
            .map((q) => {
                if (q?.group) return `<optgroup label='${q.group}'>${opts(q.options, selected)}</optgroup>`;
                const [a, b] = Array.isArray(q) ? q : [q, q];
                return `<option value='${a}'${String(a) === String(selected) ? ' selected' : ''}>${b}</option>`;
            })
            .join('');
    const instrumentOptions = [
        { group: 'Strings', options: Object.entries(presets).filter(([k]) => ['acoustic', 'classical', 'electric'].includes(k)).map(([k, p]) => [k, p[0]]) },
        { group: 'Keyboard', options: [['piano', presets.piano[0]]] },
        {
            group: 'Woodwinds',
            options: Object.entries(presets)
                .filter(([k]) => ['flute', 'piccolo', 'bassoon', 'oboe', 'clarinet', 'alto', 'tenor'].includes(k))
                .map(([k, p]) => [k, p[0]]),
        },
        {
            group: 'Brass',
            options: Object.entries(presets)
                .filter(([k]) => ['trombone', 'basstrombone', 'euphonium', 'tuba', 'trumpet', 'horn'].includes(k))
                .map(([k, p]) => [k, p[0]]),
        },
        { group: 'Custom', options: [['custom', 'Custom']] },
    ];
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
    const levels =
        '<div id="levelLabel">Settings level</div><div id="settingsLevels" role="group" aria-labelledby="levelLabel">' +
        settingsLevels.map((level) => `<button type="button" data-level="${level}">${level}</button>`).join('') +
        '</div>';
    const setup = select(
            'inst',
            'Instrument',
            instrumentOptions,
            'piano'
        ) +
        select(
            'pianoPedal',
            'Damper pedal',
            [
                ['sustain', 'Down (sustain)'],
                ['cutoff', 'Up (cut off at note end)'],
            ],
            'cutoff'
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
        );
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
                    select('barsper', 'Measures / system', [2, 3, 4], defaultPage.barsper),
                    select(
                        'systems',
                        'Systems / page',
                        [2, 3, 4, 5, ['fill', 'Fill available height']],
                        defaultPage.systems
                    )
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
        [
            'Theme',
            select('theme', 'Theme', themeOptions, defaultTheme),
        ],
    ];
    const sections = groups
            .map(
                ([title, html]) => `
        <section class="settingSection" id="settings${title}">
            <h3><button type="button" class="sectionHeader" id="section${title}" aria-expanded="true" aria-controls="group${title}">
                <span>${title}<small id="summary${title}"></small></span><span class="chevron" aria-hidden="true"></span>
            </button></h3>
            <div id="group${title}" class="fields" role="region" aria-labelledby="section${title}">${html}</div>
        </section>`
            )
            .join('');
    return { levels, setup, sections };
}

export function createSettingsForm(api) {
    const { levels, setup, sections } = settingsMarkup();
    api.$('fields').innerHTML =
        '<div class="settingSection fields setupFields"><div>' + levels + '</div>' + setup + '</div>' +
        sections +
        '<div class="fields sessionFields"><button type="button" id="moreSettings"></button><p>A new session replaces the exercise and clears repeat selections.</p>' +
        '<button type="button" id="reset">↻ Start New Session</button>' +
        '</div>' +
        '<div class="fields sessionFields debugReportSection"><button id="debugReport" type="button" aria-describedby="debugHint">Report a bug</button>' +
        '<p id="debugHint" class="settingHint">Describe the problem, then submit. ClefStride packages the current settings and score and sends them securely. Keep the reference number.</p></div>';
    return createSettingsHints(api);
}
