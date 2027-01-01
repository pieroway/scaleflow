import { presets } from '../library/passages.mjs?v=1.38.3';
import { guitarNames } from '../music/theory.mjs?v=1.36.10';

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
    if (new URLSearchParams(location.search).get('layoutTest') === '1') {
        showLayoutTest($('app'), n('meter'), { ...api.session.hintsByLevel }, api);
        return;
    }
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

/** Keep the reference document's original IDs, styles and toggle script isolated. */
function showLayoutTest(app, beatsPerMeasure, hintsByLevel, api) {
    const hidden = document.createElement('div');
    hidden.id = 'layout-test-hidden';
    hidden.hidden = true;
    hidden.inert = true;
    app.before(hidden);
    hidden.append(app);
    const heading = hidden.querySelector('#heading');
    const help = hidden.querySelector('#help');
    // The renderer still resolves the original controls by ID when it reflows.
    function park(node) {
        node.replaceWith(document.createComment(node.outerHTML));
        hidden.append(node);
    }
    const tempo = hidden.querySelector('.tempo');
    park(tempo);
    const start = hidden.querySelector('#start');
    park(start);
    const position = hidden.querySelector('#position');
    const status = hidden.querySelector('#status');
    const repeat = hidden.querySelector('#repeat');
    const sections = hidden.querySelector('#sectionsOpen');
    const offline = hidden.querySelector('#offline');
    const drawerTitle = hidden.querySelector('.drawerTitle');
    const reset = hidden.querySelector('#reset');
    const report = hidden.querySelector('#debugReport');
    for (const button of [reset, report]) park(button);
    const accordions = [...hidden.querySelectorAll('#fields > section.settingSection')];
    for (const section of accordions) park(section);
    const levels = hidden.querySelector('#settingsLevels');
    const setup = [...levels.closest('.setupFields').children].filter(node => !node.contains(levels));
    for (const field of setup) park(field);
    const levelLabel = hidden.querySelector('#levelLabel');
    for (const node of [position, status, repeat, sections, offline, drawerTitle, levelLabel, levels]) {
        park(node);
    }
    // Keep the original header elements as comments only in the hidden test copy.
    for (const node of hidden.querySelectorAll('#branding .mark, #branding .app-title, #heading, #help, #settings')) {
        park(node);
    }
    const frame = document.createElement('iframe');
    frame.title = 'ClefStride layout map';
    frame.addEventListener('load', () => {
        frame.contentDocument.getElementById('session-metadata').replaceChildren(heading.cloneNode(true));
        const mapHelp = frame.contentDocument.getElementById('help');
        const header = frame.contentDocument.querySelector('.drawerTitle');
        const close = header.querySelector('#settings-close');
        const copy = drawerTitle.cloneNode(true);
        header.replaceChildren(...copy.children);
        const selector = levels.cloneNode(true);
        const fields = frame.contentDocument.getElementById('fields');
        fields.querySelector('#settings-level').replaceChildren(levelLabel.cloneNode(true), selector);
        const hints = header.querySelector('#showHints');
        const refreshSections = previewSections(fields, accordions, header.querySelector('#sectionToggle'));
        const refreshSetup = previewSetup(fields, setup, hints, refreshSections);
        fields.dataset.level = selector.querySelector('[aria-pressed="true"]').dataset.level;
        refreshSetup();
        hints.addEventListener('change', () => {
            hintsByLevel[fields.dataset.level] = hints.checked;
            refreshSetup();
        });
        selector.addEventListener('click', event => {
            const selected = event.target.closest('button[data-level]');
            if (!selected) return;
            fields.dataset.level = selected.dataset.level;
            hints.checked = hintsByLevel[fields.dataset.level];
            refreshSetup();
            for (const button of selector.children) button.setAttribute('aria-pressed', String(button === selected));
        });
        header.querySelector('#close').addEventListener('click', () => close.click());
        const actions = frame.contentDocument.getElementById('passage-actions');
        const mapOffline = offline.cloneNode(true);
        mapOffline.setAttribute('role', 'status');
        frame.contentDocument.getElementById('offline-status').replaceChildren(mapOffline);
        // The service worker updates the original element after the preview loads.
        new MutationObserver(() => {
            mapOffline.textContent = offline.textContent;
        }).observe(offline, { childList: true });
        const mapRepeat = repeat.cloneNode(true);
        const mapSections = sections.cloneNode(true);
        mapRepeat.setAttribute('aria-controls', 'score-viewport');
        mapSections.removeAttribute('aria-controls');
        actions.replaceChildren(mapRepeat, mapSections);
        mapRepeat.addEventListener('click', () => {
            mapRepeat.setAttribute('aria-pressed', String(mapRepeat.getAttribute('aria-pressed') !== 'true'));
        });
        mapSections.addEventListener('click', () => {
            if (playing) transport.click();
            const dialog = document.getElementById('sectionsDialog');
            dialog.querySelector('.guideBody').inert = true;
            dialog.querySelector('p').textContent = 'Layout preview only. Passage management is available in the main app.';
            dialog.addEventListener('close', () => mapSections.focus(), { once: true });
            dialog.showModal();
        });
        const controls = frame.contentDocument.getElementById('tempo-controls');
        controls.replaceChildren(tempo.cloneNode(true));
        const slider = controls.querySelector('#tempo');
        const slower = controls.querySelector('#slower');
        const faster = controls.querySelector('#faster');
        function refreshTempo() {
            controls.querySelector('#bpm').textContent = slider.value + ' BPM';
            slower.disabled = slider.value === slider.min;
            faster.disabled = slider.value === slider.max;
        }
        slider.addEventListener('input', refreshTempo);
        for (const [button, direction] of [[slower, -1], [faster, 1]]) {
            button.addEventListener('click', () => {
                slider.stepUp(direction);
                refreshTempo();
            });
        }
        refreshTempo();
        const transport = start.cloneNode(true);
        frame.contentDocument.getElementById('transport-controls').replaceChildren(transport);
        const readout = position.cloneNode(true);
        const state = status.cloneNode(true);
        frame.contentDocument.getElementById('playback-status').replaceChildren(readout, state);
        const viewport = frame.contentDocument.getElementById('score-viewport');
        api.paper.replaceWith(document.createComment(api.paper.outerHTML));
        viewport.replaceChildren(api.paper);
        api.applyRhythmSettings({ preview: true });
        const resizeScore = new ResizeObserver(() => api.draw(true));
        resizeScore.observe(api.paper);
        const newSession = reset.cloneNode(true);
        const reportBug = report.cloneNode(true);
        reportBug.removeAttribute('aria-describedby');
        reportBug.setAttribute('aria-haspopup', 'dialog');
        frame.contentDocument.getElementById('settings-footer').replaceChildren(newSession, reportBug);
        newSession.addEventListener('click', () => {
            clearInterval(timer);
            playing = false;
            beats = 0;
            showBeat();
            state.textContent = 'Ready';
            transport.textContent = '▶ Start';
            mapRepeat.setAttribute('aria-pressed', 'false');
            api.resetExercise();
        });
        reportBug.addEventListener('click', () => {
            if (playing) transport.click();
            close.click();
            // The preview dialog has no submission handlers.
            const original = document.getElementById('bugReportDialog');
            const preview = original.cloneNode(true);
            original.replaceWith(preview);
            preview.querySelector('#bugSubmit').disabled = true;
            preview.querySelector('#debugStatus').textContent = 'Layout preview only. Reports cannot be sent here.';
            preview.addEventListener('close', () => preview.replaceWith(original), { once: true });
            preview.showModal();
        });
        let playing = false;
        let beats = 0;
        let previousTime = 0;
        let timer;
        function showBeat() {
            const measure = Math.floor(beats / beatsPerMeasure) + 1;
            const beat = Math.floor(beats) % beatsPerMeasure + 1;
            readout.textContent = 'Measure ' + measure + ' · Beat ' + beat;
        }
        function tick() {
            const now = performance.now();
            const previousBeat = Math.floor(beats);
            beats += (now - previousTime) * slider.valueAsNumber / 60000;
            previousTime = now;
            if (Math.floor(beats) !== previousBeat) showBeat();
        }
        showBeat();
        transport.addEventListener('click', () => {
            playing = !playing;
            transport.textContent = playing ? 'Ⅱ Pause' : '▶ Resume';
            state.textContent = playing ? 'Playing' : 'Paused';
            if (playing) {
                previousTime = performance.now();
                timer = setInterval(tick, 50);
            } else {
                clearInterval(timer);
                tick();
            }
        });
        mapHelp.addEventListener('click', () => help.click());
        document.getElementById('guide').addEventListener('close', () => mapHelp.focus());
    });
    frame.src = './ScaleFlow-Layout-Map.html';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0';
    hidden.after(frame);
}

/** Preview the restored form without writing preferences or regenerating the hidden score. */
function previewSetup(fields, originals, hints, refreshSections) {
    const setup = fields.querySelector('#general-setup');
    setup.replaceChildren(...originals.map(field => field.cloneNode(true)));
    const control = id => setup.querySelector('#' + id);
    for (const field of originals) {
        for (const select of field.querySelectorAll('select')) control(select.id).value = select.value;
    }
    function refresh() {
        const instrument = control('inst').value;
        const guitar = Object.hasOwn(guitarNames, instrument);
        const library = control('musicSource').value === 'library';
        const beginner = fields.dataset.level === 'Beginner';
        control('libraryFields').hidden = !library;
        control('pianoSettings').hidden = library || instrument !== 'piano';
        control('guitarSettings').hidden = library || !guitar;
        const pedal = control('pianoPedal');
        pedal.disabled = instrument !== 'piano';
        pedal.parentElement.hidden = beginner || pedal.disabled;
        control('clef').parentElement.hidden = beginner || guitar;
        control('notation').parentElement.hidden = beginner || !guitar || (!library && control('guitarPractice').value === 'chords');
        for (const hint of setup.querySelectorAll('.settingHint')) hint.hidden = !hints.checked;
        const mode = guitar ? 'guitarPractice' : instrument === 'piano' ? 'pianoPractice' : null;
        refreshSections(guitar, library, mode && !library ? control(mode).value : 'notes');
    }
    setup.addEventListener('change', event => {
        if (event.target.id === 'inst') {
            const preset = presets[event.target.value];
            if (preset) control('clef').value = preset[1];
        }
        refresh();
    });
    return refresh;
}

/** Keep accordion state in the preview, independent of saved practice preferences. */
function previewSections(fields, originals, toggle) {
    const container = fields.querySelector('#settings-sections');
    container.replaceChildren(...originals.map(section => section.cloneNode(true)));
    const get = id => container.querySelector('#' + id);
    get('groupTheme').insertAdjacentHTML('beforeend', `
        <div>
            <label for="backgroundFade">Background fade</label>
            <output for="backgroundFade" id="backgroundFadeValue">50%</output>
            <input type="range" id="backgroundFade" min="0" max="100" value="50">
        </div>
    `);
    const fade = get('backgroundFade');
    fade.addEventListener('input', () => {
        const percent = fade.value + '%';
        get('backgroundFadeValue').value = percent;
        fade.setAttribute('aria-valuetext', percent);
        fields.ownerDocument.documentElement.style.setProperty('--background-fade', percent);
    });
    for (const section of originals) {
        for (const select of section.querySelectorAll('select[id]')) get(select.id).value = select.value;
    }
    const headers = [...container.querySelectorAll('.sectionHeader')];
    const visible = () => headers.filter(button => !button.closest('section').hidden);
    const expanded = button => button.getAttribute('aria-expanded') === 'true';
    function updateToggle() {
        const anyOpen = visible().some(expanded);
        toggle.classList.toggle('anyOpen', anyOpen);
        toggle.title = anyOpen ? 'Collapse all sections' : 'Expand all sections';
        toggle.setAttribute('aria-label', toggle.title);
    }
    function setOpen(button, open) {
        button.setAttribute('aria-expanded', String(open));
        get(button.getAttribute('aria-controls')).hidden = !open;
    }
    for (const button of headers) {
        button.addEventListener('click', () => {
            setOpen(button, !expanded(button));
            updateToggle();
        });
    }
    toggle.addEventListener('click', () => {
        const buttons = visible();
        const open = !buttons.some(expanded);
        for (const button of buttons) setOpen(button, open);
        container.scrollTop = 0;
        updateToggle();
    });
    return (guitar, library, mode) => {
        const chords = mode === 'chords';
        const mixed = mode === 'mixed';
        get('settingsMelody').hidden = library || chords;
        get('settingsRhythm').hidden = library;
        get('settingsChords').hidden = !chords && !mixed;
        get('pianoChordSettings').hidden = guitar || (!chords && !mixed);
        get('pianoDuration').parentElement.hidden = guitar || !chords;
        get('guitarOptions').hidden = get('guitarMixOptions').hidden = get('chordSettings').hidden = !guitar;
        get('guitarScale').parentElement.hidden = !guitar;
        get('melodyRange').hidden = guitar || chords;
        get('mixedSettings').hidden = !mixed;
        get('chordTiming').hidden = !chords;
        get('chordDuration').parentElement.hidden = !guitar || !chords;
        get('chordStyle').parentElement.hidden = mixed;
        get('noteRhythm').hidden = get('spacingSettings').hidden = get('beams').parentElement.hidden = chords;
        updateToggle();
    };
}
