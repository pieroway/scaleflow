// Scrolling can request a seek, but only the transport can move the playback clock.
export function createViewport(session, api) {
    const {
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
        requestAnimationFrame,
        cancelAnimationFrame,
        now,
        scrollHoldsEnabled,
    } = api;
    let verticalScrollAdjusting = false;
    let verticalShufflePreviewing = false;
    function verticalRowHeight() {
        return session.verticalRenderedRows
            ? svg.getBoundingClientRect().height / session.verticalRenderedRows
            : 0;
    }
    function maximumVerticalStart() {
        return session.loadedSection
            ? Math.max(
                  0,
                  Math.ceil(session.loadedSection.bars.length / measuresPerSystem()) - verticalWindowSystems
              )
            : Infinity;
    }
    function setVerticalScrollTop(value) {
        verticalScrollAdjusting = true;
        paper.scrollTop = Math.max(0, value);
        session.verticalLastScrollTop = paper.scrollTop;
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                verticalScrollAdjusting = false;
            })
        );
    }
    function cancelVerticalShuffleAnimation() {
        if (session.verticalShuffleAnimation) cancelAnimationFrame(session.verticalShuffleAnimation);
        session.verticalShuffleAnimation = 0;
        verticalShufflePreviewing = false;
    }
    function animateVerticalShuffle(target, preview = false) {
        cancelVerticalShuffleAnimation();
        const start = paper.scrollTop;
        const destination = Math.min(Math.max(0, target), Math.max(0, paper.scrollHeight - paper.clientHeight));
        if (Math.abs(destination - start) < 1) return;
        verticalShufflePreviewing = preview;
        const startedAt = now(),
            duration = n('shuffleDuration') * 1000;
        function step(now) {
            if (
                (!preview && !session.running) ||
                (preview && (session.running || session.countIn)) ||
                !shuffleMode()
            ) {
                session.verticalShuffleAnimation = 0;
                verticalShufflePreviewing = false;
                return;
            }
            const progress = Math.min(1, (now - startedAt) / duration);
            const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
            const next = start + (destination - start) * eased;
            paper.scrollTop = preview ? next : api.playbackScrollTop(next, verticalRowHeight());
            if (progress < 1) session.verticalShuffleAnimation = requestAnimationFrame(step);
            else {
                session.verticalShuffleAnimation = 0;
                verticalShufflePreviewing = false;
            }
        }
        session.verticalShuffleAnimation = requestAnimationFrame(step);
    }
    function shiftVerticalWindow(delta) {
        const row = verticalRowHeight();
        if (!row) return false;
        const globalTop = paper.scrollTop / row;
        const next = Math.max(
            0,
            Math.min(maximumVerticalStart(), Math.floor(globalTop), session.verticalStartSystem + delta)
        );
        if (next === session.verticalStartSystem) return false;
        session.verticalStartSystem = next;
        draw(true);
        setVerticalScrollTop(globalTop * (verticalRowHeight() || row));
        return true;
    }
    function topVisibleVerticalSystem() {
        const row = verticalRowHeight();
        return row ? Math.floor((paper.scrollTop + row - 1) / row) : 0;
    }
    function beginVerticalFollow() {
        session.verticalFollowStart = session.pos / (session.M * measuresPerSystem());
        const row = verticalRowHeight();
        session.verticalFollowTop = row ? paper.scrollTop / row : 0;
    }
    function alignVerticalPlayhead() {
        if (!verticalMode() || session.countIn) return;
        const topSystem = topVisibleVerticalSystem(),
            firstBar = topSystem * measuresPerSystem();
        const note = session.active >= 0 ? svg.querySelector(`[data-note="${session.active}"]`) : null;
        const noteAboveView = note && note.getBoundingClientRect().bottom < paper.getBoundingClientRect().top;
        const playheadAboveSystem =
            session.active >= 0 ? session.events[session.active]?.measure < topSystem : measure() < firstBar;
        if (
            (!noteAboveView && !playheadAboveSystem) ||
            (session.loadedSection && firstBar >= session.loadedSection.bars.length)
        )
            return;
        api.seekToBar(firstBar);
    }
    function followVerticalPlayback() {
        if (!verticalMode() || !session.running) return;
        if (shuffleMode()) {
            api.followVerticalShuffle();
            return;
        }
        const row = verticalRowHeight();
        if (!row) return;
        const systemPosition = session.pos / (session.M * measuresPerSystem());
        if (session.verticalFollowStart === null) beginVerticalFollow();
        if (systemPosition < session.verticalFollowStart) {
            beginVerticalFollow();
            return;
        }
        const catchUp = scrollHoldsEnabled();
        if (catchUp && api.followSmartScroll(row, true)) return;
        const movement = catchUp
            ? systemPosition - paper.clientHeight / row / 3 - session.verticalFollowTop
            : systemPosition - session.verticalFollowStart - 2;
        if (movement <= 0) return;
        const desiredTop = session.verticalFollowTop + movement;
        if (catchUp && desiredTop * row <= paper.scrollTop) return;
        const visibleRows = paper.clientHeight / row;
        const windowBuffer = Math.max(0, (session.verticalRenderedRows - visibleRows) / 2);
        const nextStart = Math.max(0, Math.min(maximumVerticalStart(), Math.floor(desiredTop - windowBuffer)));
        if (nextStart !== session.verticalStartSystem)
            shiftVerticalWindow(nextStart - session.verticalStartSystem);
        const scrollTop = Math.max(0, desiredTop * row);
        if (Math.abs(paper.scrollTop - scrollTop) > 0.5) paper.scrollTop = scrollTop;
    }
    function scrollVerticalShuffleSystem(system, preview = false) {
        const row = verticalRowHeight();
        if (!row) return;
        const visibleRows = paper.clientHeight / row;
        const requiredStart = Math.ceil(system - (session.verticalRenderedRows - visibleRows));
        const nextStart = Math.max(
            session.verticalStartSystem,
            Math.min(maximumVerticalStart(), Math.floor(paper.scrollTop / row), requiredStart)
        );
        if (nextStart > session.verticalStartSystem) shiftVerticalWindow(nextStart - session.verticalStartSystem);
        animateVerticalShuffle(system * row, preview);
    }
    function onScroll() {
        if (!verticalMode() || verticalScrollAdjusting) return;
        const scrollTop = paper.scrollTop;
        // An automatic move can carry the sounding note above the viewport. Never seek on that scroll.
        if (session.smartFollow && !session.smartFollow.skip) {
            if (scrollTop === session.smartFollow.lastTop) return;
            session.smartFollow = null;
        }
        const scrolledBack = scrollTop < session.verticalLastScrollTop - 1;
        session.verticalLastScrollTop = scrollTop;
        const row = verticalRowHeight();
        if (!row) return;
        const localTop = paper.scrollTop / row - session.verticalStartSystem;
        const nearTop = localTop < 2;
        const nearBottom = localTop + paper.clientHeight / row > session.verticalRenderedRows - 2;
        if (nearTop && session.verticalStartSystem > 0) shiftVerticalWindow(-verticalWindowStep);
        else if (nearBottom) shiftVerticalWindow(verticalWindowStep);
        if (!verticalShufflePreviewing) {
            if (scrolledBack && now() < session.verticalUserScrollUntil && !session.countIn) {
                const firstBar = topVisibleVerticalSystem() * measuresPerSystem();
                session.verticalSelectedBar = session.started && !session.running ? firstBar : null;
                api.seekToBar(firstBar, true);
            } else alignVerticalPlayhead();
        }
    }

    function restorePreview() {
        if (session.verticalShufflePreviewOrigin === null) return;
        cancelVerticalShuffleAnimation();
        paper.scrollTop = session.verticalShufflePreviewOrigin;
        session.verticalLastScrollTop = paper.scrollTop;
        session.verticalUserScrollUntil = 0;
        session.verticalShufflePreviewOrigin = null;
    }

    function previewShuffle() {
        if (session.running || session.countIn || !shuffleMode()) return;
        const row = verticalRowHeight();
        if (!row) return;
        const lastVisible = Math.floor((paper.scrollTop + paper.clientHeight - 1) / row);
        if (session.verticalShufflePreviewOrigin === null) session.verticalShufflePreviewOrigin = paper.scrollTop;
        scrollVerticalShuffleSystem(Math.max(0, lastVisible - 1), true);
        return true;
    }

    function onLoopWrap() {
        if (!shuffleMode() || !c('smartScroll')) return;
        cancelVerticalShuffleAnimation();
        session.smartFollow = null;
        session.verticalShuffleTarget = null;
        const first = Math.floor(session.loop.first / measuresPerSystem());
        if (first < session.verticalStartSystem) {
            session.verticalStartSystem = first;
            draw(true);
        }
        setVerticalScrollTop(Math.min(paper.scrollTop, first * verticalRowHeight()));
    }

    function prepareResume() {
        if (!verticalMode() || session.verticalResumeBar === null) return;
        api.selectBar(session.verticalResumeBar);
        session.verticalResumeBar = null;
    }
    return {
        verticalRowHeight,
        maximumVerticalStart,
        setVerticalScrollTop,
        cancelVerticalShuffleAnimation,
        beginVerticalFollow,
        followVerticalPlayback,
        scrollVerticalShuffleSystem,
        onScroll,
        restorePreview,
        previewShuffle,
        onLoopWrap,
        prepareResume,
    };
}
