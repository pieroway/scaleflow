import { presets } from '../library/passages.mjs?v=1.38.3';
import { guitarNames } from '../music/theory.mjs?v=1.36.10';
import { settingsMarkup } from '../settings/form.mjs';
import { describeSettings } from '../settings/hints.mjs';
import { createSession } from '../state.mjs';
import { createStorage } from '../settings/storage.mjs';
import { createRanges } from '../settings/ranges.mjs';
import { createControls, createLevels, createMixControls } from '../settings/controls.mjs';
import { createPractice } from '../music/practice.mjs';
import { createVisibility } from '../settings/visibility.mjs';
import { createTheme } from './theme.mjs';
import { connectLayoutScore } from './layout-score.mjs';
import { connectLayoutPlayback } from './layout-playback.mjs';

const $ = id => document.getElementById(id);
const { levels, setup, sections } = settingsMarkup();
$('settings-level').innerHTML = levels;
$('groupInstrument').innerHTML = setup;
$('settings-sections').insertAdjacentHTML('beforeend', sections);
const hintNodes = describeSettings($);

const fields = $('fields');
const hints = $('showHints');
const session = createSession();
const { hintsByLevel } = session;
const refreshSections = previewSections(fields, $('sectionToggle'));
const refreshSetup = previewSetup(fields, hints, refreshSections);

function selectLevel(level) {
    fields.dataset.level = level;
    hints.checked = hintsByLevel[level];
    for (const button of $('settingsLevels').children) {
        button.setAttribute('aria-pressed', String(button.dataset.level === level));
    }
    refreshSetup();
}
$('settingsLevels').addEventListener('click', event => {
    if (event.target.dataset.level) selectLevel(event.target.dataset.level);
});
hints.addEventListener('change', () => {
    hintsByLevel[fields.dataset.level] = hints.checked;
    refreshSetup();
});
selectLevel('Beginner');
const v = id => $(id).value;
const ranges = createRanges({ $, v, guitar: () => Object.hasOwn(guitarNames, v('inst')), grandStaff: () => v('clef') === 'grand' });
const headers = [...fields.querySelectorAll('button.sectionHeader')];
const api = { $, session, ...hintNodes, ...ranges };
Object.assign(api, createControls(api), createLevels(api));
Object.assign(api, createPractice(api));
Object.assign(api, createMixControls(session, api), {
    checks: [...fields.querySelectorAll('[data-d]')],
    page: () => v('mode') === 'page',
    verticalMode: () => ['vertical', 'shuffle'].includes(v('mode')),
    shuffleMode: () => v('mode') === 'shuffle',
    horizontalScrollMode: () => v('mode') === 'scroll',
    updateSectionToggle: () => refreshSections(),
    sampleInstrument: () => v('inst'),
    unavailableSamples: new Set(),
});
const visibility = createVisibility(api);
Object.assign(api, visibility);
let renderScore;
function refreshState() {
    session.M = Number(v('meter'));
    for (const box of api.checks) {
        box.disabled = Number(box.dataset.d) > session.M;
        if (box.disabled) box.checked = false;
    }
    session.durs = api.checks.filter(box => box.checked).map(box => Number(box.dataset.d));
    if (!session.durs.length || session.M % Math.min(...session.durs)) {
        api.checks.find(box => box.dataset.d === '1').checked = true;
        session.durs.push(1);
    }
    session.loadedSection = v('musicSource') === 'library'
        ? { library: true, name: $('songId').selectedOptions[0].textContent } : null;
    api.syncMixedOptions();
    visibility.refreshControls();
    const source = v('musicSource');
    const mode = v('inst') === 'piano' ? 'pianoPractice' : Object.hasOwn(guitarNames, v('inst')) ? 'guitarPractice' : null;
    $('summaryInstrument').textContent = [
        $('inst').selectedOptions[0].textContent,
        $('musicSource').selectedOptions[0].textContent,
        source === 'library' ? $('songId').selectedOptions[0].textContent : mode && source === 'generated' ? $(mode).selectedOptions[0].textContent : null,
    ].filter(Boolean).join(' · ');
    $('summaryTheme').textContent = $('theme').selectedOptions[0].textContent;
    $('shufflePreview').disabled = !api.shuffleMode() || v('musicSource') !== 'generated' || session.running || !!session.countIn;
    $('rhythmmsg').textContent = session.M + ' beats / bar';
    for (const id of ['chance', 'vol', 'sync']) {
        $(id + 'val').textContent = v(id) + (id === 'sync' ? ' ms' : '%');
    }
    renderScore?.();
}
const storage = createStorage(session, {
    $, v,
    page: () => v('mode') === 'page',
    verticalMode: () => ['vertical', 'shuffle'].includes(v('mode')),
    checks: [...fields.querySelectorAll('[data-d]')],
    sectionHeaders: headers,
    isExpanded: button => button.getAttribute('aria-expanded') === 'true',
    setSection: (button, open) => {
        button.setAttribute('aria-expanded', String(open));
        $(button.getAttribute('aria-controls')).hidden = !open;
    },
    setSettingsLevel: level => { session.settingsLevel = level; selectLevel(level); },
    updateRangeControls: ranges.updateRangeControls,
    updateSectionToggle: refreshSetup,
    hasOption: (id, value) => [...$(id).options].some(option => option.value === String(value)),
    controls: () => document.querySelectorAll('input[id]:not(#showHints),select[id]'),
    readStorage: key => localStorage.getItem(key + '.layout') ?? localStorage.getItem(key),
    writeStorage: (key, value) => localStorage.setItem(key + '.layout', value),
});
storage.restorePreferences();
api.savePreferences = () => storage.saveSettings();
const { applyTheme } = createTheme({ $, savePreferences: () => storage.saveSettings() });
applyTheme();
refreshSetup();
$('backgroundFade').dispatchEvent(new Event('input'));
document.addEventListener('change', () => { refreshState(); storage.saveSettings(); });
document.addEventListener('click', event => {
    if (event.target.closest('#settingsLevels,button.sectionHeader,#sectionToggle,#slower,#faster')) {
        session.settingsLevel = fields.dataset.level;
        refreshState();
        storage.saveSettings();
    }
});
fields.addEventListener('input', event => {
    const id = event.target.id;
    if (id === 'lowerRange' || id === 'upperRange') {
        let lo = Number(v('lowerRange')), hi = Number(v('upperRange'));
        if (lo > hi) {
            if (id === 'lowerRange') hi = lo;
            else lo = hi;
        }
        ranges.updateRangeControls(lo + ',' + hi);
    }
    const output = $(id + 'val');
    if (output && !['lowerRange', 'upperRange'].includes(id)) output.textContent = v(id);
    refreshState();
});
fields.addEventListener('change', event => {
    if (event.target.id === 'inst') {
        const preset = presets[v('inst')];
        if (preset) {
            $('trans').value = preset[3];
            $('tone').value = preset[4];
        }
        ranges.updateRangeControls(preset?.[2], !!preset);
    }
    if (event.target.id === 'clef') ranges.updateRangeControls(v('range'));
    const id = event.target.id;
    if (['minFret', 'maxFret'].includes(id) && Number(v('minFret')) > Number(v('maxFret'))) {
        $(id === 'minFret' ? 'maxFret' : 'minFret').value = v(id);
    }
});
for (const [id, delta] of [['earlier', -5], ['later', 5], ['zero', 0]]) {
    $(id).addEventListener('click', () => {
        $('sync').value = delta ? Number(v('sync')) + delta : 0;
        refreshState();
        storage.saveSettings();
    });
}
$('syncSettings').addEventListener('toggle', () => storage.saveSettings());
for (const id of ['quarter', 'all']) {
    $(id).addEventListener('click', () => {
        api.checks.forEach(box => { box.checked = id === 'all' || box.dataset.d === '1'; });
        refreshState();
        storage.saveSettings();
    });
}

refreshState();

function setupTempo() {
    const controls = $('tempo-controls');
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
}
setupTempo();

function setupDrawer() {

    const workspace = document.getElementById('app-workspace');
    const toggle = document.getElementById('settings');
    const close = document.getElementById('close');
    const drawer = document.getElementById('drawer');
    const grip = document.getElementById('grip');
    let hoverTimer;
    let activePointerId = null;
    function setSettingsOpen(open) {
      workspace.classList.toggle('settings-closed', !open);
      toggle.setAttribute('aria-expanded', String(open));
      drawer.setAttribute('aria-hidden', String(!open));
      if (!open) {
        clearTimeout(hoverTimer);
        activePointerId = null;
        grip.classList.remove('is-ready', 'is-dragging');
      }
    }
    toggle.addEventListener('click', () => setSettingsOpen(workspace.classList.contains('settings-closed')));
    close.addEventListener('click', () => { setSettingsOpen(false); toggle.focus(); });
    function resizeDrawer(width) {
      const total = workspace.clientWidth;
      const percent = Math.min(64, Math.max(300 / total * 100, width / total * 100));
      workspace.style.setProperty('--settings-width', percent + '%');
    }
    let offset;
    // Delay mouse resizing so a pointer crossing the narrow grid seam cannot move the panel accidentally.
    grip.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => grip.classList.add('is-ready'), 500);
    });
    grip.addEventListener('pointerleave', () => {
      clearTimeout(hoverTimer);
      if (!grip.classList.contains('is-dragging')) grip.classList.remove('is-ready');
    });
    grip.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 ||
          (event.pointerType === 'mouse' && !grip.classList.contains('is-ready'))) return;
      offset = drawer.getBoundingClientRect().left - event.clientX;
      activePointerId = event.pointerId;
      grip.classList.add('is-dragging');
    });
    // Window listeners keep the drag active after the pointer leaves the narrow handle.
    window.addEventListener('pointermove', event => {
      if (event.pointerId === activePointerId) {
        resizeDrawer(workspace.getBoundingClientRect().right - event.clientX - offset);
      }
    });
    function finishDrag(event) {
      if (event && event.pointerId !== activePointerId) return;
      activePointerId = null;
      grip.classList.remove('is-dragging');
      if (!grip.matches(':hover')) grip.classList.remove('is-ready');
    }
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', () => finishDrag());
    grip.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      resizeDrawer(drawer.offsetWidth + (event.key === 'ArrowLeft' ? 16 : -16));
    });
    new ResizeObserver(() => {
        if (!grip.offsetWidth) return;
        grip.setAttribute('aria-valuemin', Math.round(30000 / workspace.clientWidth));
        grip.setAttribute('aria-valuemax', 64);
        grip.setAttribute('aria-valuenow', Math.round(drawer.offsetWidth / workspace.clientWidth * 100));
    }).observe(drawer);
    setSettingsOpen(true);
}
setupDrawer();
renderScore = connectLayoutScore(api);
connectLayoutPlayback(api);
renderScore();

/** Preview the restored form without writing preferences or regenerating the hidden score. */
function previewSetup(fields, hints, refreshSections) {
    const setup = fields.querySelector('#general-setup');
    const control = id => setup.querySelector('#' + id);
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
function previewSections(fields, toggle) {
    const container = fields.querySelector('#settings-sections');
    const get = id => fields.querySelector('#' + id);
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
    // Only buttons participate in section toggling; Instrument & source stays visible.
    const headers = [...fields.querySelectorAll('button.sectionHeader')];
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
    return updateToggle;
}
