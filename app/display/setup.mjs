import { createViewport } from './viewport.mjs?v=1.38.6';
import { createHolds, createFollow, createDisplay } from './scroll.mjs?v=1.38.8';

export function createDisplayModes(api) {
    const {
        paper,
        svg,
        session,
        v,
        n,
        c,
        pianoChords,
        chordPractice,
        verticalMode,
        shuffleMode,
        measure,
        measuresPerSystem,
        verticalWindowSystems,
        verticalWindowStep,
        targetWidth,
        setVerticalCurrentBar,
        seekVerticalToBar,
        refreshControls,
        updateStatus,
        savePreferences,
        metrics,
        draw,
        invalidate,
    } = api;
    const frames = {
        requestAnimationFrame: window.requestAnimationFrame.bind(window),
        cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    };
    const { scrollHoldsEnabled, needsScrollHold } = createHolds(session, {
        v,
        chordPractice,
        pianoChords,
        n,
        measuresPerSystem,
        metrics,
        paper,
        targetWidth,
    });
    const viewport = createViewport(session, {
        paper,
        svg,
        verticalWindowSystems,
        verticalWindowStep,
        measuresPerSystem,
        measure,
        verticalMode,
        shuffleMode,
        draw,
        n,
        c,
        ...frames,
        now: () => performance.now(),
        scrollHoldsEnabled,
        playbackScrollTop: (top, row) => playbackScrollTop(top, row),
        followVerticalShuffle: () => followVerticalShuffle(),
        followSmartScroll: (row, catchUp) => followSmartScroll(row, catchUp),
        seekToBar: seekVerticalToBar,
        selectBar: setVerticalCurrentBar,
    });
    const {
        verticalRowHeight,
        maximumVerticalStart,
        setVerticalScrollTop,
        cancelVerticalShuffleAnimation,
        beginVerticalFollow,
        followVerticalPlayback,
        scrollVerticalShuffleSystem,
    } = viewport;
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
        repeatVisible,
        playbackScrollTop,
        keepPlaybackVisible,
        cancelVerticalShuffleForUser,
        reflowDisplay,
        clearVerticalInput,
        resetVerticalFollow,
        refreshScore,
        positionScore,
    } = createDisplay(session, {
        svg,
        invalidate,
        measuresPerSystem,
        measure,
        paper,
        maximumVerticalStart,
        verticalWindowStep,
        cancelVerticalShuffleAnimation,
        draw,
        verticalRowHeight,
        setVerticalScrollTop,
        savePreferences,
        refreshControls,
        updateStatus,
        verticalMode,
        scrollHoldsEnabled,
        readingTop,
        beginVerticalFollow,
    });
    return {
        frames,
        viewport,
        beginVerticalFollow,
        followVerticalPlayback() {
            if (verticalMode() && repeatVisible()) {
                cancelVerticalShuffleAnimation();
                session.smartFollow = session.verticalShuffleTarget = session.verticalFollowStart = null;
                return;
            }
            followVerticalPlayback();
        },
        needsScrollHold,
        keepPlaybackVisible,
        cancelVerticalShuffleForUser,
        reflowDisplay,
        clearVerticalInput,
        resetVerticalFollow,
        refreshScore,
        positionScore,
    };
}
