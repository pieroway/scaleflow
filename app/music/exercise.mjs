import { createGenerator } from './generation.mjs?v=1.36.10';

export function createExercise(api) {
    const { $, session, v, n, c, guitar, chordOptions, ghostKeyEnabled, checks, loopStart, resetScoreView } = api;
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

    function appendBar() {
        const bar = session.generator.nextBar();
        session.bars.set(bar.number, bar);
    }

    /** Bar indices wrap for fixed passages. Generated exercises grow to the requested bar. */
    function barAt(m) {
        if (session.loadedSection)
            return session.bars.get(
                ((m % session.loadedSection.bars.length) + session.loadedSection.bars.length) %
                    session.loadedSection.bars.length
            );
        while (session.bars.size <= m) appendBar();
        return session.bars.get(m);
    }
    /** Event indices stay absolute so playback can detect the end of a fixed passage. */
    function eventAt(i) {
        if (i < 0) return null;
        if (session.loadedSection) return session.events[i] || null;
        while (session.events.length <= i) appendBar();
        return session.events[i];
    }
    function beginScore(entry) {
        api.resetScorePlayback();
        session.loadedSection = entry;
        api.clearPageLoops();
        session.scrollLoop = null;
        api.setRepeatMode(entry !== null);
        session.generator = null;

        session.events = [];
        session.bars.clear();
        resetScoreView();
    }

    /** Use for a new exercise. For layout changes use reflowDisplay() to keep the current music and beat. */
    function resetExercise() {
        beginScore(null);
        session.beat = 60 / n('tempo');
        session.pos = loopStart();
        api.syncMixedOptions();
        session.generator = createGenerator(exerciseSettings(), { needsScrollHold: api.needsScrollHold });
        session.events = session.generator.events;
        const pool = session.generator.pool;
        if (guitar()) $('range').value = pool[0].d + ',' + pool.at(-1).d;
        eventAt(0);
        api.refreshScore();
    }

    function applyRhythmSettings({ preview = false } = {}) {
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
        resetExercise();
        if (!preview) api.savePreferences();
    }
    return { exerciseSettings, barAt, eventAt, beginScore, resetExercise, applyRhythmSettings };
}
