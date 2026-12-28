import { chordLength } from '../music/theory.mjs?v=1.36.10';

export function createPagination(api) {
    const { paper, session, v, n, c, chordPractice, tabMode, measure } = api;
    const page = () => v('mode') === 'page',
        verticalMode = () => ['vertical', 'shuffle'].includes(v('mode')),
        shuffleMode = () => v('mode') === 'shuffle',
        horizontalScrollMode = () => v('mode') === 'scroll',
        continuous = () => !page(),
        size = () => measuresPerSystem() * systemsPerPage(),
        section = () => (page() ? (adaptivePage() ? currentPage().index : Math.floor(measure() / size())) : 0);
    const enlargement = 1.2;
    function measuresPerSystem() {
        const limit = n('barsper');
        if (!chordPractice()) return limit;
        const changes = Math.ceil(session.M / chordLength(v('chordDuration'), session.M));
        const fit = Math.floor((paper.clientWidth || 360) / (changes * 138));
        return Math.max(1, Math.min(limit, fit));
    }
    const adaptivePage = () => c('zoom') || v('systems') === 'fill';
    // Keep one copy of each generated event. Pages reference the original bars, not SVG snapshots.
    function invalidatePages() {
        pageKey = '';
    }
    let pageKey = '',
        pageIndex = 0;
    const verticalWindowSystems = 24,
        verticalWindowStep = 8;
    const pages = [];
    function systemsPerPage() {
        if (!adaptivePage()) return n('systems');
        const scale = c('zoom') ? enlargement : 1;
        const fit = Math.max(1, Math.floor(paper.clientHeight / (api.metrics().H * scale)));
        return v('systems') === 'fill' ? fit : Math.min(fit, n('systems'));
    }
    function targetWidth() {
        const width = paper.clientWidth || 360;
        return c('zoom') ? width / enlargement : Math.max(280, width);
    }
    function packedAt(index) {
        while (pages.length <= index) {
            pages.push(api.packPage(pages.at(-1)?.next ?? 0, pages.length));
        }
        return pages[index];
    }
    function currentPage() {
        const key = [
            paper.clientWidth,
            paper.clientHeight,
            v('systems'),
            v('barsper'),
            v('spacing'),
            v('scoreLabels'),
            tabMode(),
            c('mixDiagrams'),
            c('zoom'),
        ].join('|');
        if (key !== pageKey) {
            pageKey = key;
            pages.length = pageIndex = 0;
        }
        const m = measure();
        while (pageIndex && m < packedAt(pageIndex).first) pageIndex--;
        while (m >= packedAt(pageIndex).next) pageIndex++;
        return packedAt(pageIndex);
    }
    function pageSystems(p) {
        if (adaptivePage()) return packedAt(p).sets;
        const bpr = measuresPerSystem(),
            rows = systemsPerPage(),
            first = p * bpr * rows;
        if (session.loadedSection) {
            const groups = [];
            for (let r = 0; r < rows && first + r * bpr < session.loadedSection.bars.length; r++) {
                const group = [];
                for (let j = 0; j < bpr && first + r * bpr + j < session.loadedSection.bars.length; j++) {
                    group.push(api.barAt(first + r * bpr + j));
                }
                groups.push(group);
            }
            return groups;
        }
        return Array.from({ length: rows }, (_, r) =>
            Array.from({ length: bpr }, (_, j) => api.barAt(first + r * bpr + j))
        );
    }
    function verticalSystems() {
        const bpr = measuresPerSystem(),
            first = session.verticalStartSystem * bpr;
        const end = session.loadedSection ? session.loadedSection.bars.length : Infinity,
            sets = [];
        for (let r = 0; r < verticalWindowSystems && first + r * bpr < end; r++) {
            const group = [];
            for (let j = 0; j < bpr && first + r * bpr + j < end; j++) group.push(api.barAt(first + r * bpr + j));
            if (group.length) sets.push(group);
        }
        return sets;
    }
    function resetScoreView() {
        api.resetVerticalFollow();
        session.verticalLastScrollTop = 0;
        session.verticalSelectedBar = null;
        pages.length = pageIndex = 0;
        session.verticalStartSystem = session.verticalRenderedRows = 0;
        paper.scrollTop = 0;
        pageKey = '';
        api.cancelPageSwipe();
    }
    return {
        page,
        verticalMode,
        shuffleMode,
        horizontalScrollMode,
        continuous,
        size,
        section,
        enlargement,
        measuresPerSystem,
        adaptivePage,
        invalidatePages,
        verticalWindowSystems,
        verticalWindowStep,
        systemsPerPage,
        targetWidth,
        packedAt,
        pageSystems,
        verticalSystems,
        resetScoreView,
    };
}
