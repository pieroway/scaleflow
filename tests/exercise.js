'use strict';
const { createGenerator } = require('../app/music/generation.mjs');
const theory = require('../app/music/theory.mjs');

// Keep the layout fixtures on the same event objects as the real generator.
module.exports = function exercise(state, settings) {
    Object.assign(state, require('../app/music/practice.mjs').createPractice(state));
    Object.assign(state, require('../app/score/layout.mjs').createLayout(state, state));
    state.isRed = require('../app/score/renderer.mjs').createHighlight(state);
    Object.assign(state, require('../app/score/notation.mjs').createNotation(state, state));
    const { barAt } = require('../app/music/exercise.mjs').createExercise({ session: state });
    function startExercise() {
        const piano = settings.inst === 'piano';
        const generator = createGenerator(
            {
                range: '28,35',
                key: 'C',
                minFret: 0,
                maxFret: 19,
                ...settings,
                meter: state.M,
                durations: state.durs ?? [1],
                practice: piano ? settings.pianoPractice : settings.guitarPractice,
                chordChoice: piano ? settings.pianoChoice : settings.chordChoice,
                chordOrder: piano ? settings.pianoOrder : settings.chordOrder,
                chordDuration: piano ? settings.pianoDuration : settings.chordDuration,
                customChords: theory.chordNames.filter((symbol) => state.c('useChord' + symbol)),
                accidentals: state.c('accidentals'),
                ties: state.c('ties'),
                slurs: state.c('slurs'),
                tenuto: state.c('tenuto'),
            },
            { random: state.random }
        );
        state.generator = generator;
        state.pool = generator.pool;
        state.events = generator.events;
        state.generated = 0;
        state.bars.clear();
    }
    function makeBar() {
        barAt(state.generated++);
    }
    return { startExercise, makeBar };
};
