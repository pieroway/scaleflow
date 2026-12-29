export function createNavigation(api) {
    const {
        $,
        paper,
        svg,
        session,
        grandStaff,
        tabMode,
        stringGap,
        staffGap,
        isPanelOpen,
        loopStart,
        clock,
        page,
        verticalMode,
        size,
        measure,
        section,
        barAt,
        stopSounds,
        adaptivePage,
        packedAt,
        pageSystems,
        setVerticalCurrentBar,
        updateStatus,
        guide,
        previewEvent,
    } = api;
    // Anchor saved passages to the music, since resizing can change page numbers.
    const pageLoops = new Map();
    function clearPageLoops() {
        pageLoops.clear();
    }
    function repeatForPage() {
        if (!page()) return session.scrollLoop;
        const index = section();
        const first = adaptivePage() ? packedAt(index).first : index * size();
        const end = adaptivePage() ? packedAt(index).next : first + size();
        let match = null;
        for (const passage of pageLoops.values()) {
            if (passage.first >= first && passage.first < end) match = passage;
        }
        return match;
    }
    function repeatSign(x, y, direction, height = 48) {
        const label = direction === 1 ? 'Start repeat' : 'End repeat';
        const heavy = x + direction * 2,
            thin = x + direction * 7,
            dots = x + direction * 13;
        return (
            `<g class="repeatSign"><title>${label}</title>` +
            api.line(heavy, y - height, heavy, y, 'var(--repeat-line)', 4) +
            api.line(thin, y - height, thin, y, 'var(--repeat-line)', 1.5) +
            `<circle cx="${dots}" cy="${y - height / 2 - 6}" r="2.2"/><circle cx="${dots}" cy="${y - height / 2 + 6}" r="2.2"/></g>`
        );
    }
    function repeatMark(bar, x, w, bottomY) {
        const selected =
            session.repeatEnabled &&
            session.loop &&
            bar.number >= session.loop.first &&
            bar.number < session.loop.end;
        const hovered = !session.repeatEnabled && !session.running && session.verticalSelectedBar === bar.number;
        const signs = (at, direction) =>
            bar.notes[0].chord && !bar.notes[0].mixed && !bar.notes[0].piano
                ? repeatSign(at, bottomY + 55, direction, 98)
                : (tabMode() === 'tab' ? '' : repeatSign(at, bottomY, direction)) +
                  (grandStaff() ? repeatSign(at, bottomY + staffGap(), direction) : '') +
                  (tabMode() === 'standard' ? '' : repeatSign(at, bottomY + staffGap(), direction, 5 * stringGap));
        const markClass = session.repeatEnabled
            ? `repeatMark${selected ? ' selected' : ''}`
            : `barHit${hovered ? ' selectedBar' : ''}`;
        return (
            `<rect data-bar="${bar.number}" class="${markClass}" x="${x}" y="${bottomY - 62}" width="${w}" height="${bar.notes[0].chord && !bar.notes[0].mixed && !bar.notes[0].piano ? 154 : 88 + staffGap()}" rx="4"/>` +
            (session.repeatEnabled && bar.number === session.loop?.first ? signs(x, 1) : '') +
            (session.repeatEnabled && bar.number + 1 === session.loop?.end ? signs(x + w, -1) : '')
        );
    }
    let selection = null,
        keyboardAnchor = null,
        keyboardEnd = null;
    const repeatButton = $('repeat');
    function setRepeatMode(enabled) {
        session.repeatEnabled = enabled;
        selection = keyboardAnchor = keyboardEnd = null;
        session.loop = null;
        if (!enabled) session.verticalSelectedBar = null;
        api.clearVerticalInput();
        session.audioShift = 0;
        repeatButton.setAttribute('aria-pressed', String(enabled));
        repeatButton.textContent = '↻ Repeat';
        svg.classList.toggle('selectBars', enabled);
        if (enabled) {
            svg.setAttribute('tabindex', '0');
            svg.setAttribute('aria-label', 'Repeat bars. Use arrows to select and Shift plus arrows to extend.');
        } else {
            svg.removeAttribute('tabindex');
            svg.setAttribute('aria-label', 'Generated sheet music');
        }
    }
    repeatButton.addEventListener('click', () => {
        if (!session.repeatEnabled) api.pause();
        if (session.running) {
            api.syncPosition();
            stopSounds();
        }
        if (session.loop && session.pos < loopStart()) {
            session.pos = loopStart();
            if (session.running) session.anchor = clock() - session.pos * session.beat;
        }
        setRepeatMode(!session.repeatEnabled);
        const savedLoop = session.repeatEnabled && repeatForPage();
        if (savedLoop) {
            selectRange(savedLoop.first, savedLoop.end - 1, false);
            return;
        }
        if (!session.repeatEnabled && (session.started || session.pos > 0)) {
            session.active = barAt(measure()).notes[0].i - 1;
            api.updateActive();
            session.started = true;
        }
        updateStatus();
        api.draw(true);
        if (session.running) api.requeue();
    });
    function showRange(from, to) {
        const low = Math.min(from, to),
            high = Math.max(from, to);
        for (const rect of svg.querySelectorAll('[data-bar]')) {
            const bar = Number(rect.dataset.bar);
            rect.classList.toggle('selected', low <= bar && bar <= high);
        }
        repeatButton.textContent = '↻ Repeat ' + (low === high ? low + 1 : `${low + 1}–${high + 1}`);
    }
    function selectRange(from, to, remember = true) {
        const first = Math.min(from, to),
            end = Math.max(from, to) + 1;
        session.loop = { first, end, firstNote: barAt(first).notes[0].i, lastNote: barAt(end - 1).notes.at(-1).i };
        session.verticalSelectedBar = verticalMode() ? first : null;
        session.verticalResumeBar = session.verticalSelectedBar;
        if (remember && page()) {
            const previous = repeatForPage();
            if (previous) pageLoops.delete(previous.first);
            pageLoops.set(first, session.loop);
        } else if (remember) session.scrollLoop = session.loop;
        keyboardAnchor = from;
        keyboardEnd = to;
        session.audioShift = 0;
        session.started = false;
        session.pos = loopStart();
        session.active = -1;
        showRange(from, to);
        updateStatus();
        api.draw(true);
    }
    function barUnderPointer(e, nearest) {
        let hit = null,
            best = Infinity;
        for (const rect of svg.querySelectorAll('[data-bar]')) {
            const box = rect.getBoundingClientRect();
            const dx = Math.max(box.left - e.clientX, 0, e.clientX - box.right);
            const dy = Math.max(box.top - e.clientY, 0, e.clientY - box.bottom);
            const distance = dx * dx + dy * dy;
            if (distance < best) {
                best = distance;
                hit = Number(rect.dataset.bar);
            }
        }
        return nearest || best === 0 ? hit : null;
    }
    svg.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') {
            const bar =
                verticalMode() &&
                !session.repeatEnabled &&
                !session.running &&
                !session.countIn &&
                !session.starting &&
                !isPanelOpen()
                    ? barUnderPointer(e, false)
                    : null;
            session.verticalTouchDown =
                bar === null
                    ? null
                    : {
                          id: e.pointerId,
                          bar,
                          x: e.clientX,
                          y: e.clientY,
                          time: performance.now(),
                      };
            if (bar === null) session.verticalTouchTap = null;
        }
        if (
            !session.repeatEnabled ||
            session.countIn ||
            session.running ||
            session.starting ||
            isPanelOpen() ||
            !e.isPrimary ||
            e.button !== 0
        )
            return;
        const first = barUnderPointer(e, false);
        if (first === null) return;
        e.preventDefault();
        svg.setPointerCapture(e.pointerId);
        selection = { id: e.pointerId, first, last: first };
        showRange(first, first);
    });
    svg.addEventListener('pointerup', (e) => {
        const down = session.verticalTouchDown;
        if (e.pointerType !== 'touch' || !down || down.id !== e.pointerId) return;
        session.verticalTouchDown = null;
        const now = performance.now(),
            dx = e.clientX - down.x,
            dy = e.clientY - down.y;
        const bar =
            verticalMode() &&
            !session.repeatEnabled &&
            !session.running &&
            !session.countIn &&
            !session.starting &&
            !isPanelOpen()
                ? barUnderPointer(e, false)
                : null;
        if (bar !== down.bar || dx * dx + dy * dy > 625 || now - down.time > 600) {
            session.verticalTouchTap = null;
            return;
        }
        const previous = session.verticalTouchTap;
        if (
            previous &&
            previous.bar === bar &&
            now - previous.time <= 450 &&
            (e.clientX - previous.x) ** 2 + (e.clientY - previous.y) ** 2 <= 900
        ) {
            session.verticalTouchTap = null;
            session.suppressVerticalTouchClick = true;
            clearTimeout(session.verticalTouchClickTimer);
            session.verticalTouchClickTimer = setTimeout(() => {
                session.suppressVerticalTouchClick = false;
            }, 500);
            setVerticalCurrentBar(bar);
        } else {
            session.verticalTouchTap = { bar, x: e.clientX, y: e.clientY, time: now };
        }
    });
    svg.addEventListener('pointercancel', (e) => {
        if (session.verticalTouchDown?.id === e.pointerId) session.verticalTouchDown = null;
        session.verticalTouchTap = null;
    });
    svg.addEventListener('pointermove', (e) => {
        if (selection?.id !== e.pointerId) {
            if (
                e.pointerType === 'mouse' &&
                verticalMode() &&
                !session.repeatEnabled &&
                !session.running &&
                !session.countIn &&
                !session.starting &&
                !isPanelOpen()
            ) {
                const bar = barUnderPointer(e, false);
                if (bar !== null && bar !== session.verticalSelectedBar) {
                    session.verticalSelectedBar = bar;
                    api.draw(true);
                }
            }
            return;
        }
        const last = barUnderPointer(e, true);
        if (last === null || selection.last === last) return;
        selection.last = last;
        showRange(selection.first, last);
    });
    svg.addEventListener('pointerup', (e) => {
        if (selection?.id !== e.pointerId || session.running || session.starting) return;
        const { first, last } = selection;
        selection = null;
        selectRange(first, barUnderPointer(e, true) ?? last);
    });
    svg.addEventListener('dblclick', (e) => {
        if (
            !verticalMode() ||
            session.repeatEnabled ||
            session.running ||
            session.countIn ||
            session.starting ||
            isPanelOpen()
        )
            return;
        const bar = barUnderPointer(e, false);
        if (bar === null) return;
        e.preventDefault();
        setVerticalCurrentBar(bar);
    });
    svg.addEventListener('lostpointercapture', (e) => {
        if (selection?.id !== e.pointerId) return;
        selection = null;
        repeatButton.textContent = '↻ Repeat';
        if (session.loop) showRange(session.loop.first, session.loop.end - 1);
        else api.draw(true);
    });
    svg.addEventListener('keydown', (e) => {
        if (
            !session.repeatEnabled ||
            session.countIn ||
            session.running ||
            session.starting ||
            !['ArrowLeft', 'ArrowRight'].includes(e.key)
        )
            return;
        e.preventDefault();
        const bars = [...svg.querySelectorAll('[data-bar]')].map((el) => Number(el.dataset.bar));
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        const next = keyboardEnd === null ? measure() : keyboardEnd + delta;
        if (bars.includes(next)) selectRange(e.shiftKey ? (keyboardAnchor ?? next) : next, next);
    });
    function cancelPageSwipe() {
        pageSwipe = null;
    }
    let pageSwipe = null,
        ignoreNoteUntil = 0;
    function browsePage(delta) {
        if (!page() || session.starting || isPanelOpen() || guide.open || selection) return;
        const target = section() + delta;
        if (target < 0) return;
        if (session.loadedSection && !pageSystems(target).length) return;
        api.pause();
        api.halt();
        if (session.repeatEnabled && !session.loadedSection) setRepeatMode(false);
        const first = adaptivePage() ? packedAt(target).first : target * size();
        const note = barAt(first).notes[0];
        session.pos = first * session.M;
        session.active = note.i;
        session.started = true;
        session.nextAudio = session.active;
        session.audioShift = 0;
        updateStatus();
        api.draw(true);
    }
    $('prevPage').addEventListener('click', () => browsePage(-1));
    $('nextPage').addEventListener('click', () => browsePage(1));
    document.addEventListener('keydown', (e) => {
        if (
            isPanelOpen() ||
            guide.open ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey ||
            e.target.matches('input,select,textarea') ||
            !['PageUp', 'PageDown'].includes(e.key)
        )
            return;
        if (verticalMode()) {
            e.preventDefault();
            api.cancelVerticalShuffleForUser();
            session.verticalUserScrollUntil = performance.now() + 500;
            paper.scrollBy({
                top: (e.key === 'PageDown' ? 1 : -1) * paper.clientHeight * 0.8,
                behavior: 'smooth',
            });
            return;
        }
        if (!page()) return;
        e.preventDefault();
        browsePage(e.key === 'PageUp' ? -1 : 1);
    });
    paper.addEventListener('pointerdown', (e) => {
        api.cancelVerticalShuffleForUser();
        if (verticalMode()) session.verticalUserScrollUntil = performance.now() + 1200;
        if (!page() || selection || isPanelOpen() || session.starting || !e.isPrimary || e.button !== 0) return;
        pageSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
        ignoreNoteUntil = 0;
    });
    paper.addEventListener('pointermove', (e) => {
        if (verticalMode() && e.buttons) session.verticalUserScrollUntil = performance.now() + 500;
        if (pageSwipe?.id !== e.pointerId) return;
        if (Math.abs(e.clientX - pageSwipe.x) > 10 && !paper.hasPointerCapture(e.pointerId)) {
            paper.setPointerCapture(e.pointerId);
        }
    });
    paper.addEventListener('pointerup', (e) => {
        if (verticalMode()) session.verticalUserScrollUntil = performance.now() + 500;
        if (pageSwipe?.id !== e.pointerId) return;
        const dx = e.clientX - pageSwipe.x,
            dy = e.clientY - pageSwipe.y;
        pageSwipe = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        ignoreNoteUntil = performance.now() + 400;
        browsePage(dx > 0 ? -1 : 1);
    });
    paper.addEventListener('scroll', () => api.viewport.onScroll(), { passive: true });
    paper.addEventListener(
        'wheel',
        (e) => {
            api.cancelVerticalShuffleForUser();
            if (verticalMode() && e.deltaY < 0) session.verticalUserScrollUntil = performance.now() + 300;
        },
        { passive: true }
    );
    paper.addEventListener('pointercancel', () => {
        pageSwipe = null;
    });

    function selectPassageLoop(barCount) {
        session.loop = { first: 0, end: barCount, firstNote: 0, lastNote: session.events.length - 1 };
        keyboardAnchor = 0;
        keyboardEnd = barCount - 1;
        session.pos = loopStart();
        showRange(0, barCount - 1);
    }
    svg.addEventListener('click', (e) => {
        if (session.suppressVerticalTouchClick) {
            session.suppressVerticalTouchClick = false;
            clearTimeout(session.verticalTouchClickTimer);
            return;
        }
        if (isPanelOpen() || performance.now() < ignoreNoteUntil || (verticalMode() && e.detail > 1)) return;
        if (session.repeatEnabled) return;
        const el = e.target.closest('[data-note]');
        if (el) previewEvent(Number(el.dataset.note));
    });
    return { clearPageLoops, repeatMark, setRepeatMode, cancelPageSwipe, selectPassageLoop };
}
