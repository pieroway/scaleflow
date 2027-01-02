import { createTimeline } from '../playback/actions.mjs';
import { createAudioPipeline } from '../playback/setup.mjs';
import { createPlaybackStart, createTransport } from '../playback/transport.mjs';

/** Connect the original clock, scheduler, and audio engine to the standalone score. */
export function connectLayoutPlayback(api) {
    const { $, session, v, n, paper, svg } = api;
    Object.assign(api, createTimeline(api));
    Object.assign(api, createAudioPipeline(api));
    const frames = {
        requestAnimationFrame: window.requestAnimationFrame.bind(window),
        cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    };

    function updateStatus() {
        $('status').textContent = session.countIn
            ? session.countIn.visual ? `Count-in ${session.countIn.remaining}` : 'Count-in'
            : session.running ? 'Playing' : session.started ? 'Paused' : 'Ready';
        $('start').textContent = session.running || session.countIn ? 'Ⅱ Pause' : session.started ? '▶ Resume' : '▶ Start';
        $('start').disabled = session.starting || v('musicSource') !== 'generated';
        const bar = Math.max(0, Math.floor(session.pos / session.M));
        $('position').textContent = `Measure ${bar + 1} · Beat ${Math.floor(Math.max(0, session.pos) % session.M) + 1}`;
        $('countdown').hidden = !session.countIn?.visual;
        if (session.countIn?.visual) $('countdown').textContent = session.countIn.remaining;
    }

    /** The page renderer changes pages itself; scroll modes keep the current note in view. */
    function followScore() {
        if (api.verticalMode()) {
            const system = Math.floor(api.measure() / api.measuresPerSystem());
            if (system >= session.verticalStartSystem + api.verticalWindowSystems - 4) {
                session.verticalStartSystem = Math.max(0, system - 4);
                api.draw(true);
            }
        }
        const note = svg.querySelector(`[data-note="${session.active}"]`);
        if (!note || api.page()) return;
        const box = note.getBoundingClientRect();
        const view = paper.getBoundingClientRect();
        if (api.verticalMode()) {
            if (box.bottom > view.bottom - 24) paper.scrollTop += box.bottom - view.bottom + 48;
            else if (box.top < view.top + 24) paper.scrollTop += box.top - view.top - 48;
        } else if (box.right > view.right - 24) {
            paper.scrollLeft += box.right - view.right + 48;
        }
    }

    async function enableAudio() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            if (!session.ctx || session.ctx.state === 'closed') session.ctx = new AC();
            if (session.ctx.state !== 'running') await session.ctx.resume();
            if (v('source') === 'sample') await api.loadSamples();
            return session.ctx.state === 'running';
        } catch {
            return false;
        }
    }
    function stopSounds() {
        for (const voice of session.voices) {
            try { voice.stop(); } catch { /* A voice may already have ended. */ }
        }
        session.voices.clear();
        session.manual.clear();
    }
    const transport = createTransport(session, {
        ...api,
        ...frames,
        setInterval: window.setInterval.bind(window),
        clearInterval: window.clearInterval.bind(window),
        stopSounds,
        onFrame: () => { api.draw(); followScore(); updateStatus(); },
        onPositionChange: () => { api.draw(true); updateStatus(); },
        onPlaying: followScore,
        updateStatus,
        updatePlaybackCue: api.updatePlaybackCue,
        hideCountIn: api.hideCountIn,
    });
    const start = createPlaybackStart(session, {
        restorePreview: () => {},
        prepareResume: () => {},
        pause: transport.pause,
        enableAudio,
        stopSounds,
        updateActive: api.updateActive,
        positionScore: followScore,
        requestAnimationFrame: frames.requestAnimationFrame,
        blocked: () => document.hidden,
        updateStatus,
        v,
        clock: api.clock,
        updatePlaybackCue: api.updatePlaybackCue,
        schedule: api.schedule,
        startTimers: transport.startTimers,
    });
    $('start').addEventListener('click', start);
    $('tempo').addEventListener('input', () => {
        transport.setBeatDuration(60 / n('tempo'));
        updateStatus();
    });
    for (const button of [$('slower'), $('faster')]) {
        button.addEventListener('click', () => transport.setBeatDuration(60 / n('tempo')));
    }
    api.onScoreReset = () => {
        transport.resetScorePlayback();
        paper.scrollTop = paper.scrollLeft = 0;
        updateStatus();
    };
    api.updatePlaybackStatus = updateStatus;
    session.beat = 60 / n('tempo');
    updateStatus();
    return transport;
}
