export function bindControls(api) {
    const {
        $,
        session,
        v,
        n,
        c,
        loopStart,
        stopSounds,
        changeTempo,
        describe,
        hear,
        save,
        loadSamples,
        draw,
        requeue,
        reflowDisplay,
        refreshScore,
        pause,
        syncPosition,
    } = api;
    $('hear').addEventListener('click', () =>
        hear(
            session.loop && (session.active < 0 || session.active === session.loop.lastNote)
                ? session.loop.firstNote
                : Math.max(0, session.active + 1)
        )
    );
    $('tempo').addEventListener('input', () => changeTempo(n('tempo')));
    $('slower').addEventListener('click', () => changeTempo(n('tempo') - 5));
    $('faster').addEventListener('click', () => changeTempo(n('tempo') + 5));
    $('mode').addEventListener('change', () => {
        $('barsper').value = session.pageDisplaySettings.barsper;
        $('systems').value = session.pageDisplaySettings.systems;
        reflowDisplay();
    });
    $('barsper').addEventListener('change', reflowDisplay);
    for (const id of [
        'mixDiagrams',
        'notation',
        'spacing',
        'beams',
        'largeHighlight',
        'scoreLabels',
        'format',
        'bars',
        'numbers',
        'zoom',
        'systems',
    ])
        $(id).addEventListener('change', () => {
            refreshScore();
            save();
        });
    for (const id of ['audio', 'tone', 'source', 'trans', 'pianoPedal'])
        $(id).addEventListener('change', async () => {
            if (id === 'source') {
                $('tone').disabled = v('source') === 'sample';
                if (v('source') === 'sample') await loadSamples();
                else $('tone').value = 'pure';
            }
            describe();
            if (session.running) {
                syncPosition();
                stopSounds();
                requeue();
            } else if (!session.started) session.pos = loopStart();
            draw(true);
            save();
        });
    $('vol').addEventListener('input', () => {
        $('volval').textContent = v('vol') + '%';
        save();
    });
    $('metro').addEventListener('change', () => {
        $('accent').disabled = $('accent').parentElement.hidden = !c('metro');
        save();
    });
    $('accent').addEventListener('change', save);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            pause();
            save();
        }
    });
}
