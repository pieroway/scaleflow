// Layout and SVG drawing share the same measures. Keep bar lookup lazy because a page
// can extend beyond the end of the currently generated exercise.
export function createPages(session, api) {
    function systemWidth(group) {
        const widths = group.map(api.needed);
        return api.v('spacing') === 'traditional'
            ? widths.reduce((a, b) => a + b, 0)
            : group.length * Math.max(...widths);
    }
    function pageWidth(sets, vertical = false) {
        const base = api.v('systems') === 'fill' ? sets.slice(0, api.systemsPerPage()) : sets;
        if (!vertical && api.v('spacing') !== 'traditional') {
            const columns = sets[0]?.length || 1;
            const widest = Math.max(0, ...base.flat().map(api.needed));
            return Math.max(api.targetWidth(), api.prefixWidth(api.showKeySignature()) + 16 + columns * widest);
        }
        return Math.max(
            api.targetWidth(),
            ...base.map((group) => api.prefixWidth(api.showKeySignature()) + 16 + systemWidth(group))
        );
    }
    function packPage(first, index) {
        const initialRows = api.systemsPerPage();
        const sets = [],
            limit = api.measuresPerSystem();
        const barLimit = session.loadedSection ? session.loadedSection.bars.length : Infinity;
        let rows = session.loadedSection ? Math.min(initialRows, Math.max(0, barLimit - first)) : initialRows;
        let next = first;
        const equal = api.v('spacing') !== 'traditional';
        const available = api.c('zoom')
            ? api.targetWidth() - (api.prefixWidth(api.showKeySignature()) + 16)
            : Infinity;
        let columns = Math.min(limit, barLimit - first);
        if (equal && api.c('zoom')) {
            // A narrower grid changes which measures belong to this page. Check each
            // candidate against its own bars, without consuming the next page's music.
            for (; columns > 1; columns--) {
                const end = Math.min(barLimit, first + rows * columns);
                let i = first;
                while (i < end && api.needed(api.barAt(i)) * columns <= available) i++;
                if (i === end) break;
            }
        }
        let extraBarWidth = Infinity;
        for (let r = 0; r < rows && next < barLimit; r++) {
            const group = [api.barAt(next++)];
            while (group.length < columns && next < barLimit) {
                const bar = api.barAt(next);
                if (!equal && systemWidth([...group, bar]) > available) break;
                group.push(bar);
                next++;
            }
            if (r >= initialRows && equal && group.some((bar) => api.needed(bar) > extraBarWidth)) {
                next -= group.length;
                break;
            }
            sets.push(group);
            if (api.v('systems') === 'fill' && sets.length === initialRows) {
                // Lock the original staff size before using the remaining vertical space.
                const width = pageWidth(sets);
                extraBarWidth = (width - api.prefixWidth(api.showKeySignature()) - 16) / columns;
                const renderedHeight = (api.metrics().H * (api.paper.clientWidth || 360)) / width;
                rows = Math.max(1, Math.floor(api.paper.clientHeight / renderedHeight));
            }
        }
        return { first, next, index, sets };
    }
    function renderPage(p, overrideSets = null, vertical = false, viewport = null) {
        const sets = overrideSets ?? api.pageSystems(p),
            rows = sets.length;
        const equal = api.v('spacing') !== 'traditional';
        const width = api.paper.clientWidth || 360;
        const aligned = equal && !vertical;
        const { B, H } = api.metrics();
        // A moving window must not resize the visible music when a dense bar enters or leaves it.
        // A third row lets Continuous advance a full row while keeping two complete systems visible.
        const continuous = vertical && api.v('mode') === 'vertical';
        const redrawBars = continuous && api.c('largeHighlight') ? new Map() : null;
        const W = continuous
            ? Math.max(
                  api.targetWidth(),
                  (viewport.width * H * Math.min(3, rows)) / Math.max(1, viewport.height - 3)
              )
            : pageWidth(sets, vertical);
        const step =
            !vertical && api.v('systems') === 'fill'
                ? Math.max(H, (api.paper.clientHeight * W) / width / rows)
                : H;
        let s = '';
        for (let r = 0; r < rows; r++) {
            const group = sets[r],
                total = systemWidth(group);
            const showKey = api.showKeySignature(),
                L = api.prefixWidth(showKey);
            // A wide extra line must not reduce the size of the other systems.
            const lineWidth = aligned ? W : Math.max(W, L + 16 + total);
            const columnWidth = (lineWidth - 10 - L) / (aligned ? sets[0].length : group.length);
            const R = aligned ? L + columnWidth * group.length : lineWidth - 10;
            const scale = W / lineWidth;
            const y = B + r * step + (step - H) / 2;
            if (scale < 1) {
                const center = (r + 0.5) * step;
                s += `<g transform="translate(0 ${center * (1 - scale)}) scale(${scale})">`;
            }
            let x = L;
            s += api.drawStaves(R, y, r === 0 && (vertical || p === 0), showKey, api.ghostKeyEnabled() && showKey);
            for (const bar of group) {
                const w = equal ? columnWidth : ((R - L) * api.needed(bar)) / total;
                s += api.repeatMark(bar, x, w, y);
                if (api.c('numbers'))
                    s += api.text(x + 3, y - 72, bar.number + 1, 11, 'var(--measure-number)', 'start');
                const items = api.layout(bar, x, w);
                const labelY = y - B + H - 12;
                if (redrawBars) {
                    // Enlarging a head changes its geometry, but not the spacing of the surrounding music.
                    const render = () => api.drawBar(items, y, labelY);
                    redrawBars.set(bar.number, render);
                    s += `<g data-music-bar="${bar.number}">${render()}</g>`;
                } else s += api.drawBar(items, y, labelY);
                x += w;
                if (api.c('bars')) s += api.barline(x, y);
            }
            if (scale < 1) s += '</g>';
        }
        return { W, H: step * rows, s, redrawBars };
    }
    // Keep the last visible bar positions so the play marker can move across a stationary repeat.
    const visibleBars = new Map();
    function renderScroll(width, height) {
        const L = api.prefixWidth(api.showKeySignature()),
            { B, H } = api.metrics(),
            h = H + 20;
        // When height limits the scale, show more measures across the available width.
        const scale = Math.min(api.c('zoom') ? api.enlargement : 1, height / h);
        const W = Math.max(L + 145, width / scale);
        let marker = L + (W - L) * 0.35;
        const m = api.measure(),
            bar = api.barAt(m),
            local = session.pos - m * session.M;
        const ghost = api.ghostKeyEnabled(),
            showKey = api.showKeySignature();
        const w0 = api.scrollWidth(bar),
            its = api.layout(bar, 0, w0, true);
        let i = 0;
        while (i + 1 < its.length && its[i + 1].e.local <= local) i++;
        const a = its[i],
            b = its[i + 1];
        const nextX = b ? b.x : api.layout(api.barAt(m + 1), w0, api.scrollWidth(api.barAt(m + 1)), true)[0].x;
        const vx =
            local < 0
                ? a.x + local * 55
                : api.reduced()
                  ? a.x
                  : a.x + (nextX - a.x) * Math.max(0, Math.min(1, (local - a.e.local) / a.e.d));
        const loop = session.repeatEnabled && session.loop;
        if (loop && visibleBars.has(m) && visibleBars.has(loop.first) && visibleBars.has(loop.end - 1)) {
            marker = visibleBars.get(m) + vx;
        }
        visibleBars.clear();
        let s =
            `<defs><clipPath id='clip'><rect x='${L}' y='0' width='${W - L}' height='${h}'/></clipPath></defs><rect x='${marker - 12}' y='18' width='24' height='${h - 29}' rx='4' fill='var(--play-band)'/>` +
            api.drawStaves(W, B + 12, true, showKey, ghost && showKey) +
            api.line(marker, 19, marker, h - 11, 'var(--play-marker)') +
            api.text(marker, 12, 'PLAY', 10, 'var(--play-marker)') +
            `<g clip-path='url(#clip)'>`;
        let first = m,
            origin = 0;
        while (first > 0 && marker + origin - vx > L) {
            first--;
            origin -= api.scrollWidth(api.barAt(first));
        }
        for (let k = first; marker + origin - vx <= W + 40; k++) {
            const br = api.barAt(k),
                x = marker + origin - vx,
                w = api.scrollWidth(br);
            if (session.repeatEnabled && x >= L - 0.01 && x + w <= W + 0.01) visibleBars.set(k, x);
            if (x + w > L - 30) {
                s += api.repeatMark(br, x, w, B + 12);
                if (api.c('numbers')) s += api.text(x + 5, B - 60, k + 1, 11, 'var(--measure-number)', 'start');
                s += api.drawBar(api.layout(br, x, w, true, k), B + 12, h - 10);
                if (api.c('bars')) s += api.barline(x + w, B + 12);
            }
            origin += w;
        }
        return { W, H: h, s: s + '</g>' };
    }
    return { packPage, renderPage, renderScroll };
}
