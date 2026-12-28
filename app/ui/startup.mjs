export function startInterface(api) {
    const { $, app, paper, v, n, orient, status, rhythms, sync, showWhatsNew, draw, restoreSession } = api;
    restoreSession();
    $('tone').disabled = v('source') === 'sample';
    $('bpm').textContent = v('tempo') + ' BPM';
    $('chanceval').textContent = v('chance') + '%';
    $('volval').textContent = v('vol') + '%';
    sync(n('sync'));
    rhythms();
    showWhatsNew();
    orient();
    let dimensions = '';
    if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
            orient();
            const key = paper.clientWidth + 'x' + paper.clientHeight;
            if (key !== dimensions) {
                dimensions = key;
                status();
                draw(true);
            }
        });
        ro.observe(app);
        ro.observe(paper);
    }
    window.addEventListener('resize', () => {
        orient();
        draw(true);
    });
}
