export function createPlayhead(session, api) {
    function updateActive() {
        if (session.loop && session.pos >= session.loop.end * session.M) {
            // Shift the clock by complete cycles, preserving sub-beat timing and queued audio.
            const elapsed = Math.floor((session.pos - api.loopStart()) / api.loopLength()) * api.loopLength();
            session.pos -= elapsed;
            session.anchor += elapsed * session.beat;
            session.audioShift -= elapsed;
            session.nextBeat -= elapsed;
            if (api.shuffleMode() && api.c('smartScroll')) {
                api.cancelVerticalShuffleAnimation();
                session.smartFollow = null;
                session.verticalShuffleTarget = null;
                const first = Math.floor(session.loop.first / api.measuresPerSystem());
                if (first < session.verticalStartSystem) {
                    session.verticalStartSystem = first;
                    api.draw(true);
                }
                api.setVerticalScrollTop(Math.min(api.paper.scrollTop, first * api.verticalRowHeight()));
            }
            session.active = -1;
        }
        if (session.loop && session.active < 0) {
            if (session.pos < api.loopStart()) return;
            session.active = session.loop.firstNote - 1;
        }
        let guard = 0;
        while (guard++ < 5000) {
            const next = api.get(session.active + 1);
            if (!next || next.b > session.pos + 0.000001) break;
            session.active++;
        }
    }
    function isRed(e) {
        return e.i === session.active || (session.manual.get(e.i) || 0) > performance.now();
    }
    return { updateActive, isRed };
}

/** The returned click handler also handles pause. A score reset invalidates any pending audio startup. */
export function createPlaybackStart(session, api) {
    return async function startPlayback() {
        if (session.verticalShufflePreviewOrigin !== null) {
            api.cancelVerticalShuffleAnimation();
            api.paper.scrollTop = session.verticalShufflePreviewOrigin;
            session.verticalLastScrollTop = api.paper.scrollTop;
            session.verticalUserScrollUntil = 0;
            session.verticalShufflePreviewOrigin = null;
        }
        if (session.running || session.countIn) {
            api.pause();
            return;
        }
        if (session.starting) return;
        if (api.verticalMode() && session.verticalResumeBar !== null) {
            const selectedBar = session.verticalResumeBar;
            api.setVerticalCurrentBar(selectedBar);
            session.verticalResumeBar = null;
        }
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
        if (api.guide.open || api.document.hidden) {
            api.status();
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
        api.status();
        api.updatePlaybackCue(0);
        api.schedule();
        session.timer = api.setInterval(api.schedule, 25);
        session.raf = api.requestAnimationFrame(api.tick);
    };
}
