import { settingsLevels } from '../state.mjs?v=1.36.13';

export function describeSettings($) {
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
        inst: 'Choosing an instrument sets its clef, written range, reference pitch and sound. Choose Custom to set them yourself. Intermediate includes additional instrument-related settings.',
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
        theme: 'Apple follows the system setting for light or dark appearance. The current note is highlighted in red.',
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
            'pianoPedal',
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
            'Intermediate',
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
            'trans',
        ],
        ['fingeringHint', 'customChords', 'spacingSettings', 'shuffleSettings', 'syncSettings']
    );
    document.querySelector('[data-d="0.25"]').parentElement.dataset.minimum = 'Intermediate';

    return { modeHint, countsHint };
}

export function createSettingsHints(api) {
    const { $, session, setSettingsLevel } = api;
    const hints = describeSettings($);
    $('showHints').addEventListener('change', () => {
        session.hintsByLevel[session.settingsLevel] = $('showHints').checked;
        api.savePreferences();
    });

    $('settingsLevels').addEventListener('click', (event) => {
        if (!event.target.dataset.level) return;
        setSettingsLevel(event.target.dataset.level);
        api.savePreferences();
    });
    $('moreSettings').addEventListener('click', () => {
        setSettingsLevel(settingsLevels[settingsLevels.indexOf(session.settingsLevel) + 1]);
        $('fields').scrollTop = 0;
        $('settingsLevels').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
        api.savePreferences();
    });
    return hints;
}
