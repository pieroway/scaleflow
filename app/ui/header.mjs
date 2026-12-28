export function createHeader(api) {
    const { $, session, loopStart, page, shuffleMode, continuous, measure, section, pageSystems } = api;
    function updateStatus() {
        const s = session.countIn
            ? session.countIn.visual
                ? 'Count-in ' + session.countIn.remaining
                : 'Count-in'
            : session.running
              ? 'Playing'
              : session.started
                ? 'Paused'
                : 'Ready';
        if ($('status').textContent !== s) $('status').textContent = s;
        $('start').textContent =
            session.running || session.countIn ? 'Ⅱ Pause' : session.started ? '▶ Resume' : '▶ Start';
        $('position').textContent =
            (continuous() ? '' : (page() ? 'Page ' : 'System ') + (section() + 1) + ' · ') +
            'Measure ' +
            (measure() + 1) +
            (session.pos >= loopStart() ? ' · Beat ' + (Math.floor(session.pos % session.M) + 1) : '');
        if (session.repeatEnabled && !session.loop) $('position').textContent = 'Tap a bar or drag across bars';
        if (session.countIn?.visual) {
            $('countdown').textContent = session.countIn.remaining;
            $('countdown').hidden = false;
        }
        $('start').disabled = session.starting || (session.repeatEnabled && !session.loop);
        $('repeat').disabled = session.starting || !!session.countIn;
        $('saveSection').disabled = session.starting || !session.savedSectionsReady || !session.loop;
        $('pageNav').hidden = !page();
        $('shufflePreview').disabled = !shuffleMode() || session.running || !!session.countIn;
        $('prevPage').disabled = session.starting || !page() || section() === 0;
        $('nextPage').disabled =
            session.starting || (!!session.loadedSection && page() && !pageSystems(section() + 1).length);
        const slider = $('tempo');
        const fraction = (slider.valueAsNumber - slider.min) / (slider.max - slider.min);
        slider.style.setProperty('--tempo-fill', fraction * 100 + '%');
        $('slower').disabled = fraction <= 0;
        $('faster').disabled = fraction >= 1;
    }
    return { updateStatus };
}
