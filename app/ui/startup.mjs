/** Restore preferences after all factories connect. Applying the rhythm starts a fresh score and saves settings. */
export function startInterface(api) {
    const {
        $,
        app,
        paper,
        v,
        n,
        updateOrientation,
        updateStatus,
        applyRhythmSettings,
        setAudioSync,
        showWhatsNew,
        draw,
        restoreSession,
    } = api;
    restoreSession();
    $('tone').disabled = v('source') === 'sample';
    $('bpm').textContent = v('tempo') + ' BPM';
    $('chanceval').textContent = v('chance') + '%';
    $('volval').textContent = v('vol') + '%';
    setAudioSync(n('sync'));
    applyRhythmSettings();
    showWhatsNew();
    updateOrientation();
    let dimensions = '';
    if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
            updateOrientation();
            const key = paper.clientWidth + 'x' + paper.clientHeight;
            if (key !== dimensions) {
                dimensions = key;
                updateStatus();
                draw(true);
            }
        });
        ro.observe(app);
        ro.observe(paper);
    }
    window.addEventListener('resize', () => {
        updateOrientation();
        draw(true);
    });
}
