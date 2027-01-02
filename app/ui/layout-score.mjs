import { createPagination } from '../display/pagination.mjs';
import { createExercise } from '../music/exercise.mjs';
import { createGenerator } from '../music/generation.mjs';
import { createScoreRenderer } from '../score/setup.mjs';

/** Connect shared generation and notation. Playback receives a reset hook for new music. */
export function connectLayoutScore(api) {
    const { session, $, v } = api;
    Object.assign(api, {
        paper: $('paper'), stage: $('stage'), svg: $('score'),
        measure: () => Math.max(0, Math.floor(session.pos / session.M)),
        loopStart: () => 0,
        loopLength: () => session.M,
        reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
        repeatMark: () => '',
    });
    Object.assign(api, createPagination(api), createExercise(api));
    Object.assign(api, createScoreRenderer(api));
    let signature;
    function render() {
        if (v('musicSource') !== 'generated') {
            api.onScoreReset?.();
            $('score').replaceChildren();
            $('score').setAttribute('aria-label', 'Song and saved passage rendering will be connected in a later phase');
            api.updatePlaybackStatus?.();
            return;
        }
        session.loadedSection = null;
        const settings = api.exerciseSettings();
        const next = JSON.stringify(settings);
        if (signature !== next) {
            api.onScoreReset?.();
            session.generator = createGenerator(settings, { needsScrollHold: api.needsScrollHold });
            session.events = session.generator.events;
            session.bars.clear();
            session.active = -1;
            session.pos = 0;
            session.verticalStartSystem = 0;
            signature = next;
            api.invalidatePages();
            api.invalidate();
        }
        $('score').setAttribute('aria-label', 'Generated sheet music');
        api.draw(true);
        api.onScoreReflow?.();
        api.updatePlaybackStatus?.();
    }
    const observer = new ResizeObserver(render);
    observer.observe(api.paper);
    document.fonts.ready.then(render);
    return render;
}
