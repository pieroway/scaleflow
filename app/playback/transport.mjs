export function createPlayhead(session, api) {
    function updateActive() {
        if (session.loop && session.pos >= session.loop.end * session.M) {
            // Shift the clock by complete cycles, preserving sub-beat timing and queued audio.
            const elapsed = Math.floor((session.pos - api.loopStart()) / api.loopLength()) * api.loopLength();
            session.pos -= elapsed;
            session.anchor += elapsed * session.beat;
            session.audioShift -= elapsed;
            session.nextBeat -= elapsed;
            api.onLoopWrap();
            session.active = -1;
        }
        if (session.loop && session.active < 0) {
            if (session.pos < api.loopStart()) return;
            session.active = session.loop.firstNote - 1;
        }
        let guard = 0;
        while (guard++ < 5000) {
            const next = api.eventAt(session.active + 1);
            if (!next || next.b > session.pos + 0.000001) break;
            session.active++;
        }
    }
    return { updateActive };
}

/** The returned click handler also handles pause. A score reset invalidates any pending audio startup. */
export function createPlaybackStart(session, api) {
    return async function startPlayback() {
        api.restorePreview();
        if (session.running || session.countIn) {
            api.pause();
            return;
        }
        if (session.starting) return;
        api.prepareResume();
        session.starting = true;
        const g = session.version,
            audioReady = api.enableAudio();
        api.stopSounds();
        api.updateActive();
        api.positionScore();
        // Let the browser paint the highlighted note at its final scroll offset
        // before starting the count-in clock, even when audio is already cached.
        const painted = new Promise((resolve) =>
            api.requestAnimationFrame(() => api.requestAnimationFrame(resolve))
        );
        const [ok] = await Promise.all([audioReady, painted]);
        if (g !== session.version) return;
        session.starting = false;
        if (api.blocked()) {
            api.updateStatus();
            return;
        }
        session.ac = ok;
        const mode = api.v('countInMode');
        session.countIn = {
            start: api.clock() + 0.04,
            next: 0,
            remaining: session.M,
            resume: session.started,
            sound: mode !== 'visual',
            visual: mode !== 'sound',
        };
        session.lastFrame = 0;
        api.updateStatus();
        api.updatePlaybackCue(0);
        api.schedule();
        api.startTimers();
    };
}

// The scheduler fills a short audio lookahead. Animation frames sample the same clock for the score.
// Both normal starts and seeks must use this timer pair so a seek cannot leave a second scheduler running.
export function createTransport(session, api) {
    const {
        clock,
        stopSounds,
        loopStart,
        schedule,
        requeue,
        updateActive,
        requestAnimationFrame,
        onFrame,
        onPositionChange,
        onPlaying,
        updateStatus,
        updatePlaybackCue,
    } = api;

    function startTimers() {
        session.timer = api.setInterval(schedule, 25);
        session.raf = requestAnimationFrame(tick);
    }

    function clearCountIn() {
        session.countIn = null;
        api.hideCountIn();
    }

    function halt() {
        clearCountIn();
        session.running = false;
        api.clearInterval(session.timer);
        api.cancelAnimationFrame(session.raf);
        stopSounds();
    }
    function resetScorePlayback() {
        session.version++;
        session.starting = session.started = false;
        halt();
        session.active = -1;
        session.nextAudio = session.nextBeat = 0;
    }

    function syncPosition(now = clock()) {
        session.pos = (now - session.anchor) / session.beat;
        updateActive();
    }

    function pause() {
        if (!session.running && !session.countIn) return;
        if (session.running) syncPosition();
        halt();
        onPositionChange();
    }

    function seekToNote(note) {
        session.pos = note.b;
        session.active = note.i;
        session.started = true;
        session.nextAudio = note.i;
        session.audioShift = 0;
    }

    function resumeFromPosition() {
        onPlaying();
        session.running = true;
        session.anchor = clock() - session.pos * session.beat;
        session.lastFrame = 0;
        requeue();
        startTimers();
    }

    function setBeatDuration(secondsPerBeat) {
        if (secondsPerBeat !== session.beat) {
            if (session.countIn) {
                const now = clock(),
                    elapsed = Math.max(0, (now - session.countIn.start) / session.beat);
                stopSounds();
                session.beat = secondsPerBeat;
                session.countIn.start = now - elapsed * session.beat;
                session.countIn.next = Math.ceil(elapsed);
                schedule();
            } else if (session.running) {
                const now = clock();
                syncPosition(now);
                stopSounds();
                session.beat = secondsPerBeat;
                session.anchor = now - session.pos * session.beat;
                requeue();
            } else {
                session.beat = secondsPerBeat;
                if (!session.started) session.pos = loopStart();
            }
        }
    }

    function advanceCountIn(now) {
        const elapsed = Math.max(0, (now - session.countIn.start) / session.beat);
        if (elapsed < session.M) {
            const remaining = session.M - Math.floor(elapsed);
            if (remaining !== session.countIn.remaining) {
                session.countIn.remaining = remaining;
                updateStatus();
            }
            updatePlaybackCue(elapsed / session.M);
            return false;
        }
        // Keep the playhead frozen until the last count-in beat has elapsed.
        session.anchor = session.countIn.start + session.M * session.beat - session.pos * session.beat;
        clearCountIn();
        session.running = session.started = true;
        requeue();
        onPlaying();
        return true;
    }

    function tick(t) {
        if (!session.running && !session.countIn) return;
        if (session.lastFrame && t - session.lastFrame > 3000) {
            halt();
            onPositionChange();
            return;
        }
        session.lastFrame = t;
        const now = clock();
        if (session.countIn && !advanceCountIn(now)) {
            session.raf = requestAnimationFrame(tick);
            return;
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
            onPositionChange();
            return;
        }
        updateActive();
        onFrame();
        session.raf = requestAnimationFrame(tick);
    }
    return {
        startTimers,
        halt,
        resetScorePlayback,
        pause,
        syncPosition,
        seekToNote,
        resumeFromPosition,
        setBeatDuration,
    };
}
