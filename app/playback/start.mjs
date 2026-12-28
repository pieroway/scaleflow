import { createPlaybackStart, createTransport } from './transport.mjs?v=1.36.16';

export function createPlaybackControls(api) {
    const {
        $,
        session,
        v,
        loopStart,
        clock,
        verticalMode,
        enableAudio,
        stopSounds,
        onPositionChange,
        onFrame,
        updateStatus,
        guide,
        updateActive,
        hideCountIn,
        updatePlaybackCue,
        schedule,
        requeue,
        frames,
        viewport,
        beginVerticalFollow,
        positionScore,
    } = api;
    const {
        startTimers,
        halt,
        resetScorePlayback,
        pause,
        syncPosition,
        seekToNote,
        resumeFromPosition,
        setBeatDuration,
    } = createTransport(session, {
        clock,
        stopSounds,
        loopStart,
        schedule,
        requeue,
        updateActive,
        ...frames,
        setInterval: window.setInterval.bind(window),
        clearInterval: window.clearInterval.bind(window),
        onFrame,
        onPositionChange,
        onPlaying: () => {
            if (verticalMode()) beginVerticalFollow();
        },
        updateStatus,
        updatePlaybackCue,
        hideCountIn,
    });
    $('start').addEventListener(
        'click',
        createPlaybackStart(session, {
            restorePreview: viewport.restorePreview,
            prepareResume: viewport.prepareResume,
            pause,
            enableAudio,
            stopSounds,
            updateActive,
            positionScore,
            requestAnimationFrame: frames.requestAnimationFrame,
            blocked: () => guide.open || document.hidden,
            updateStatus,
            v,
            clock,
            updatePlaybackCue,
            schedule,
            startTimers,
        })
    );
    return { halt, resetScorePlayback, pause, syncPosition, seekToNote, resumeFromPosition, setBeatDuration };
}
