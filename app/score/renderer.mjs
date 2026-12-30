import { patternSlots } from '../music/theory.mjs?v=1.36.10';

export function createHighlight(session) {
    return function isRed(event) {
        return event.i === session.active || (session.manual.get(event.i) || 0) > performance.now();
    };
}

// Keep the cue outside the SVG, which horizontal scroll mode rebuilds every frame.
export function createRenderer(
    session,
    {
        paper,
        svg,
        stage,
        playbackCue,
        countdown,
        verticalSystems,
        renderPage,
        renderScroll,
        page,
        section,
        verticalMode,
        horizontalScrollMode,
        v,
        c,
        eventAt,
        isRed,
        mixedPractice,
    }
) {
    let lastSection = -1,
        signature = '';
    // A different exercise can reuse the same page number, settings and viewport dimensions.
    function invalidate() {
        lastSection = -1;
        signature = '';
    }

    function renderVertical(width, height) {
        const sets = verticalSystems();
        session.verticalRenderedRows = sets.length;
        return renderPage(0, sets, true, { width, height });
    }
    function apply(data, width, height, inset) {
        const vertical = verticalMode();
        paper.classList.toggle('horizontalScroll', horizontalScrollMode());
        paper.classList.toggle('verticalScroll', vertical);
        svg.setAttribute('viewBox', `0 0 ${data.W} ${data.H}`);
        const rowHeight = vertical && session.verticalRenderedRows ? data.H / session.verticalRenderedRows : 0;
        const rowsToFit = Math.min(2, session.verticalRenderedRows);
        const fit = rowHeight
            ? Math.min(width / data.W, Math.max(1, height - 3) / (rowsToFit * rowHeight))
            : Math.min(width / data.W, height / data.H);
        const displayWidth = horizontalScrollMode() ? width : Math.min(width, data.W * fit);
        stage.style.width = displayWidth + inset + 'px';
        stage.style.marginLeft = Math.max(0, (width - displayWidth) / 2) + 'px';
        stage.style.marginTop =
            vertical && session.verticalRenderedRows
                ? ((session.verticalStartSystem * data.H) / session.verticalRenderedRows) * fit + 'px'
                : '0px';
        svg.innerHTML = data.s;
    }
    function highlightPattern(index, elapsedBeats) {
        const style = v(session.events[index]?.mixed ? 'mixStrum' : 'chordStyle');
        const slot = Math.floor(elapsedBeats * patternSlots(style));
        const selector = `[data-note="${index}"] .patternStep[data-slot="${slot}"]`;
        if (svg.querySelector(selector + '.current')) return;
        for (const step of svg.querySelectorAll('.patternStep.current')) step.classList.remove('current');
        for (const step of svg.querySelectorAll(selector)) step.classList.add('current');
    }
    let lastActive = -1;
    let redrawBars;
    function updateHighlight() {
        if (redrawBars) {
            const previous = session.events[lastActive]?.measure;
            const current = session.events[session.active]?.measure;
            for (const number of new Set([previous, current])) {
                const render = redrawBars.get(number);
                if (render) svg.querySelector(`[data-music-bar="${number}"]`).innerHTML = render();
            }
            return;
        }
        for (const el of svg.querySelectorAll('.red[data-note]')) el.classList.remove('red');
        for (const el of svg.querySelectorAll(`[data-note="${session.active}"]`)) el.classList.add('red');
    }
    function draw(force = false) {
        const p = section(),
            sig = [
                v('mode'),
                p,
                c('largeHighlight'),
                c('largeHighlight') && v('mode') !== 'vertical' ? session.active : '',
                paper.clientWidth,
                paper.clientHeight,
                v('spacing'),
                c('beams'),
                v('scoreLabels'),
                v('format'),
                c('bars'),
                c('numbers'),
                c('zoom'),
            ].join('|'),
            changed = p !== lastSection;
        if (horizontalScrollMode() || force || sig !== signature) {
            // The mobile breakpoint can change while the score is open.
            const inset = 2 * parseFloat(getComputedStyle(stage).paddingLeft);
            const width = Math.max(1, (paper.clientWidth || 360) - inset);
            const height = Math.max(1, (paper.clientHeight || 300) - inset);
            const data = page()
                ? renderPage(p)
                : verticalMode()
                  ? renderVertical(width, height)
                  : renderScroll(width, height);
            apply(data, width, height, inset);
            redrawBars = data.redrawBars;
            signature = sig;
            if (changed) {
                lastSection = p;
                if (!verticalMode()) paper.scrollLeft = paper.scrollTop = 0;
            }
        } else if (redrawBars || (session.running && !session.manual.size)) {
            if (lastActive !== session.active) updateHighlight();
        } else {
            for (const el of svg.querySelectorAll('[data-note]')) {
                const e = eventAt(Number(el.dataset.note));
                if (e) el.classList.toggle('red', isRed(e));
            }
        }
        lastActive = !redrawBars && session.manual.size ? null : session.active;
        const current = session.events[session.active];
        if (current?.chord && !current.piano && (!current.mixed || c('mixDiagrams'))) {
            highlightPattern(session.active, session.pos - current.b);
        } else if (mixedPractice()) {
            svg.querySelector('.patternStep.current')?.classList.remove('current');
        }
    }
    function hideCountIn() {
        countdown.hidden = true;
        playbackCue.hidden = true;
    }
    function updatePlaybackCue(progress) {
        if (!session.countIn.resume || session.active < 0) return;
        const current = svg.querySelector(`[data-note="${session.active}"]`);
        const symbol = current?.querySelector('ellipse') ?? current?.querySelector('rect');
        if (!symbol) {
            playbackCue.hidden = true;
            return;
        }
        const box = symbol.getBoundingClientRect(),
            origin = stage.getBoundingClientRect();
        const diameter = Math.max(34, box.width + 22);
        playbackCue.style.width = playbackCue.style.height = diameter + 'px';
        playbackCue.style.left = box.left - origin.left + box.width / 2 + 'px';
        playbackCue.style.top = box.top - origin.top + box.height / 2 + 'px';
        playbackCue.style.opacity = Math.min(1, (1 - progress) * 2);
        playbackCue.hidden = false;
    }
    return { draw, invalidate, highlightPattern, hideCountIn, updatePlaybackCue };
}
