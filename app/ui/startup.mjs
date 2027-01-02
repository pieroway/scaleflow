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
    if (new URLSearchParams(location.search).get('layoutTest') === '1') {
        location.replace('./ScaleFlow-Layout-Map.html');
        return;
    }
    restoreSession();
    const playbackToolbar = $('playback-toolbar');
    const branding = $('branding');
    if (branding) {
        let actions = $('header-actions');
        if (!actions) {
            actions = document.createElement('div');
            actions.id = 'header-actions';
            actions.dataset.gridCell = 'header-actions';
        }
        actions.append($('help'), $('settings'));
        const appHeader = document.querySelector('#app-header, body > main > header');
        if (appHeader && actions.parentElement !== appHeader) appHeader.append(actions);
        const heading = $('heading');
        if (appHeader && heading && heading.parentElement !== appHeader) appHeader.insertBefore(heading, actions);
    }
    const footer = $('practice-footer');
    if (footer && !$('passage-actions')) {
        const actions = document.createElement('div');
        actions.id = 'passage-actions';
        actions.dataset.gridCell = 'passage-actions';
        actions.append($('repeat'), $('sectionsOpen'));
        const offline = $('offline');
        const status = document.createElement('div');
        status.id = 'offline-status';
        status.dataset.gridCell = 'offline-status';
        status.append(offline);
        footer.append(actions, status);
    }
    if (playbackToolbar) {
        const header = document.querySelector('#app-header');
        const transport = header.querySelector('.transport');
        const tempo = transport?.querySelector('.tempo') || header.querySelector('.tempo');
        const start = transport?.querySelector('#start') || header.querySelector('#start');
        const status = header.querySelector('.status');
        if (tempo) $('tempo-controls').append(tempo);
        if (start) $('transport-controls').append(start);
        if (status) $('playback-status').append(status);
        transport?.remove();
        header.querySelector('#pageNav')?.closest('.status')?.removeAttribute('style');
        header.classList.add('sf-structured-layout');
    }
    $('tone').disabled = v('source') === 'sample';
    $('bpm').textContent = v('tempo') + ' BPM';
    $('chanceval').textContent = v('chance') + '%';
    $('volval').textContent = v('vol') + '%';
    setAudioSync(n('sync'));
    applyRhythmSettings();
    showWhatsNew();
    if (new URLSearchParams(location.search).get('capture') === 'settings') {
        const app = $('app'), actions = $('header-actions');
        app.classList.add('side');
        actions?.append($('help'), $('settings'));
        $('settings')?.click();
    }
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
