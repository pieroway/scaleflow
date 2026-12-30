export function createHolds(session, api) {
    function scrollHoldsEnabled() {
        return (
            (api.v('mode') === 'vertical' || api.v('mode') === 'shuffle') &&
            !api.chordPractice() &&
            !api.pianoChords() &&
            ((session.M === 4 && session.durs.includes(4)) || api.n('restChance') > 0)
        );
    }
    function needsScrollHold(number) {
        if (!number || !scrollHoldsEnabled()) return false;
        const perSystem = api.measuresPerSystem();
        // Taller views can wait longer for a natural hold. Estimate row height
        // from the layout because bars are generated before the SVG is drawn.
        const row = (api.metrics().H * (api.paper.clientWidth || 360)) / api.targetWidth();
        const systems = 1 + Math.floor(api.paper.clientHeight / row / 4);
        const gap = Math.max(2, perSystem * systems);
        if (number < gap - 1) return false;
        for (let i = number - 1; i > number - gap; i--) {
            const first = session.bars.get(i)?.notes[0];
            if (first?.rest || first?.d === 4) return false;
        }
        return true;
    }
    return { scrollHoldsEnabled, needsScrollHold };
}

export function createFollow(session, api) {
    function smartScrollProgress(note, position) {
        if (note.chord && note.local + note.d < session.M) return null;
        if (!note.rest && !note.chord && note.d !== 4) return null;
        // Finish before the next attack. Musical time keeps the motion in sync with tempo changes.
        const t = Math.max(0, Math.min(1, (position - note.b) / (note.d * 0.9)));
        return t * t * (3 - 2 * t);
    }
    function readingTop(system, row) {
        // Place the center of the staff a third of the way down the viewport.
        return Math.max(0, system - Math.max(0, api.paper.clientHeight / row / 3 - 0.5));
    }
    function followSmartScroll(row, catchUp = false) {
        const note = session.events[session.active];
        const end = session.loop?.end ?? session.loadedSection?.bars.length ?? Infinity;
        const eligible = note && (!note.chord || (api.shuffleMode() && api.c('smartScroll')));
        const progress = eligible && note.measure + 1 < end ? smartScrollProgress(note, session.pos) : null;
        if (progress === null) {
            session.smartFollow = null;
            return false;
        }
        if (session.smartFollow?.note !== note) {
            // Decide once at the onset so a long shuffle cannot trigger a second move mid-hold.
            const start = api.paper.scrollTop / row;
            // A mid-system hold must leave the rest of that system visible.
            const nextSystem = Math.floor((note.measure + 1) / api.measuresPerSystem());
            const target = catchUp ? readingTop(nextSystem, row) : Math.min(start + 1, nextSystem);
            const skip = !!session.verticalShuffleAnimation || (target - start) * row < 1;
            session.smartFollow = { note, skip, start, target, lastTop: api.paper.scrollTop };
        }
        if (session.smartFollow.skip) return false;
        const top =
            session.smartFollow.start + (session.smartFollow.target - session.smartFollow.start) * progress;
        // Keep the rendered window around the playhead, including after a repeat wraps.
        if (
            top < session.verticalStartSystem ||
            top + api.paper.clientHeight / row >= session.verticalStartSystem + session.verticalRenderedRows - 1
        ) {
            const next = Math.min(
                api.maximumVerticalStart(),
                Math.max(0, Math.floor(top) - api.verticalWindowStep)
            );
            if (next !== session.verticalStartSystem) {
                session.verticalStartSystem = next;
                api.draw(true);
            }
        }
        const destination = top * api.verticalRowHeight();
        if (Math.abs(api.paper.scrollTop - destination) > 0.5) api.paper.scrollTop = destination;
        session.smartFollow.lastTop = api.paper.scrollTop;
        session.verticalLastScrollTop = api.paper.scrollTop;
        return true;
    }
    function followVerticalShuffle() {
        const row = api.verticalRowHeight();
        if (!row) return;
        const catchUp = api.scrollHoldsEnabled();
        if ((catchUp || api.c('smartScroll')) && followSmartScroll(row, catchUp)) return;
        const currentSystem = Math.floor(api.measure() / api.measuresPerSystem());
        const lastVisible = Math.floor((api.paper.scrollTop + api.paper.clientHeight) / row) - 1;
        const secondLastVisible = Math.max(0, lastVisible - 1);
        if (currentSystem < secondLastVisible) {
            session.verticalShuffleTarget = null;
            return;
        }
        if (session.verticalShuffleTarget === currentSystem) return;
        session.verticalShuffleTarget = currentSystem;
        api.scrollVerticalShuffleSystem(catchUp ? readingTop(currentSystem, row) : currentSystem);
    }
    return { readingTop, followSmartScroll, followVerticalShuffle, smartScrollProgress };
}

export function createDisplay(session, api) {
    function repeatVisible() {
        if (!session.repeatEnabled || !session.loop) return false;
        const perRow = api.measuresPerSystem();
        const first = Math.floor(session.loop.first / perRow) - session.verticalStartSystem;
        const end = Math.ceil(session.loop.end / perRow) - session.verticalStartSystem;
        if (first < 0 || end > session.verticalRenderedRows) return false;
        const row = api.verticalRowHeight();
        if (!row) return false;
        // The SVG starts inside the stage padding, even when the window shifts.
        const top =
            api.svg.getBoundingClientRect().top - api.paper.getBoundingClientRect().top - api.paper.clientTop;
        return top + first * row >= -0.5 && top + end * row <= api.paper.clientHeight + 0.5;
    }
    // Keep the whole current row and a complete row of lookahead visible.
    // Advance the lower bound through the beat so a slow shuffle cannot lag
    // behind playback. With only two rows of space, move at the row boundary.
    function playbackScrollTop(requested, row) {
        if (!row) return requested;
        const perSystem = api.measuresPerSystem();
        const system = Math.floor(api.measure() / perSystem);
        const progress = Math.min(1, Math.max(0, session.pos / (session.M * perSystem) - system));
        const latest = Math.floor(system * row);
        const earliest = Math.ceil((system + 2 + progress) * row - api.paper.clientHeight);
        return Math.max(0, Math.min(latest, Math.max(earliest, requested)));
    }
    function keepPlaybackVisible() {
        if (repeatVisible()) return;
        const system = Math.floor(api.measure() / api.measuresPerSystem());
        if (
            system < session.verticalStartSystem ||
            system + 1 >= session.verticalStartSystem + session.verticalRenderedRows
        ) {
            const start = Math.min(api.maximumVerticalStart(), Math.max(0, system - api.verticalWindowStep));
            if (start !== session.verticalStartSystem) {
                api.cancelVerticalShuffleAnimation();
                session.verticalStartSystem = start;
                api.draw(true);
            }
        }
        const top = playbackScrollTop(api.paper.scrollTop, api.verticalRowHeight());
        if (Math.abs(top - api.paper.scrollTop) > 0.5) {
            api.setVerticalScrollTop(top);
            if (session.smartFollow) session.smartFollow.lastTop = api.paper.scrollTop;
        }
    }
    function cancelVerticalShuffleForUser() {
        session.verticalShufflePreviewOrigin = null;
        api.cancelVerticalShuffleAnimation();
    }
    function reflowDisplay() {
        positionScore();
        api.savePreferences();
    }
    function clearVerticalInput() {
        session.verticalResumeBar = null;
        session.verticalTouchDown = session.verticalTouchTap = null;
        session.suppressVerticalTouchClick = false;
        clearTimeout(session.verticalTouchClickTimer);
    }
    function resetVerticalFollow() {
        cancelVerticalShuffleForUser();
        session.verticalUserScrollUntil = 0;
        session.smartFollow = null;
        session.verticalFollowStart = null;
        session.verticalFollowTop = 0;
        session.verticalShuffleTarget = null;
    }
    function refreshScore() {
        api.invalidate();
        api.refreshControls();
        api.updateStatus();
        api.draw(true);
    }
    function positionScore() {
        clearVerticalInput();
        session.verticalSelectedBar = null;
        resetVerticalFollow();

        // Render around the playhead before measuring the new rows. Scrolling
        // here must never seek playback or round the position to a barline.
        const system = api.verticalMode() ? Math.floor(api.measure() / api.measuresPerSystem()) : 0;
        if (!api.verticalMode() || !repeatVisible())
            session.verticalStartSystem = Math.min(
                api.maximumVerticalStart(),
                Math.max(0, system - api.verticalWindowStep)
            );
        refreshScore();
        if (api.verticalMode()) {
            const row = api.verticalRowHeight();
            const top = row && api.scrollHoldsEnabled() ? api.readingTop(system, row) : system;
            if (!repeatVisible()) api.setVerticalScrollTop(playbackScrollTop(top * row, row));
            api.beginVerticalFollow();
        }
    }
    return {
        repeatVisible,
        playbackScrollTop,
        keepPlaybackVisible,
        cancelVerticalShuffleForUser,
        reflowDisplay,
        clearVerticalInput,
        resetVerticalFollow,
        refreshScore,
        positionScore,
    };
}
