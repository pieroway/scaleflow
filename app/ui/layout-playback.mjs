import { createTimeline } from '../playback/actions.mjs';
import { createAudioPipeline } from '../playback/setup.mjs';
import { createPlaybackStart, createTransport } from '../playback/transport.mjs';
import { createDisplayModes } from '../display/setup.mjs';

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
        $('shufflePreview').disabled = !api.shuffleMode() || v('musicSource') !== 'generated' || session.running || !!session.countIn;
        const bar = Math.max(0, Math.floor(session.pos / session.M));
        $('position').textContent = `Measure ${bar + 1} · Beat ${Math.floor(Math.max(0, session.pos) % session.M) + 1}`;
        $('countdown').hidden = !session.countIn?.visual;
        if (session.countIn?.visual) $('countdown').textContent = session.countIn.remaining;
    }

    /** Horizontal mode has a single system; vertical modes use the shared viewport. */
    function followHorizontal() {
        if (api.verticalMode()) return;
        const note = svg.querySelector(`[data-note="${session.active}"]`);
        if (!note || api.page()) return;
        const box = note.getBoundingClientRect();
        const view = paper.getBoundingClientRect();
        if (box.right > view.right - 24) {
            paper.scrollLeft += box.right - view.right + 48;
        } else if (box.left < view.left + 24) {
            paper.scrollLeft += box.left - view.left - 48;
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
        onFrame: () => {
            api.followVerticalPlayback();
            api.draw();
            if (api.verticalMode()) api.keepPlaybackVisible();
            else followHorizontal();
            updateStatus();
        },
        onPositionChange: () => { api.draw(true); updateStatus(); },
        onPlaying: () => { api.beginVerticalFollow(); followHorizontal(); },
        updateStatus,
        updatePlaybackCue: api.updatePlaybackCue,
        hideCountIn: api.hideCountIn,
    });
    function seekToBar(bar, force = false) {
        if (!Number.isInteger(bar) || bar < 0 || (!force && api.measure() === bar)) return;
        const note = api.barAt(bar).notes[0];
        if (!note || (force && Math.abs(session.pos - bar * session.M) < 0.001)) return;
        const resume = session.running;
        if (resume) transport.pause();
        else transport.halt();
        transport.seekToNote(note);
        api.resetVerticalFollow();
        if (resume) transport.resumeFromPosition();
        api.draw(true);
        updateStatus();
    }
    // The shared viewport owns system windowing and user scroll seeking. The
    // transport remains the only owner of the musical playback position.
    Object.assign(api, createDisplayModes({
        ...api,
        updateStatus,
        savePreferences: api.savePreferences,
        setVerticalCurrentBar: bar => seekToBar(bar, true),
        seekVerticalToBar: seekToBar,
    }));
    let viewKey;
    api.onScoreReflow = () => {
        const next = [v('mode'), paper.clientWidth, paper.clientHeight, v('barsper'), v('spacing')].join('|');
        if (next === viewKey) return;
        viewKey = next;
        api.positionScore();
    };
    paper.addEventListener('scroll', () => api.viewport.onScroll(), { passive: true });
    paper.addEventListener('wheel', event => {
        api.cancelVerticalShuffleForUser();
        if (api.verticalMode() && event.deltaY < 0) session.verticalUserScrollUntil = performance.now() + 300;
    }, { passive: true });
    paper.addEventListener('pointerdown', () => {
        api.cancelVerticalShuffleForUser();
        if (api.verticalMode()) session.verticalUserScrollUntil = performance.now() + 1200;
    });
    document.addEventListener('keydown', event => {
        if (!api.verticalMode() || !['PageUp', 'PageDown'].includes(event.key) ||
            event.altKey || event.ctrlKey || event.metaKey ||
            event.target.closest('input,select,textarea,[contenteditable]')) return;
        event.preventDefault();
        api.cancelVerticalShuffleForUser();
        session.verticalUserScrollUntil = performance.now() + 500;
        paper.scrollBy({ top: (event.key === 'PageDown' ? 1 : -1) * paper.clientHeight * 0.8, behavior: 'smooth' });
    });
    $('shufflePreview').addEventListener('click', () => api.viewport.previewShuffle());
    const start = createPlaybackStart(session, {
        restorePreview: api.viewport.restorePreview,
        prepareResume: api.viewport.prepareResume,
        pause: transport.pause,
        enableAudio,
        stopSounds,
        updateActive: api.updateActive,
        positionScore: api.positionScore,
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
        api.resetVerticalFollow();
        paper.scrollTop = paper.scrollLeft = 0;
        updateStatus();
    };
    api.updatePlaybackStatus = updateStatus;
    session.beat = 60 / n('tempo');
    updateStatus();
    return transport;
}
