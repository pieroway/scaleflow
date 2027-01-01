export function createDrawer(api) {
    const { $, app, drawer, v } = api;
    const workspace = $('app-workspace');
    workspace?.classList.add('closed');
    const zoomHelp = $('zoomHelp'),
        fitHint = $('fitHint');
    let hintPinned = false;
    function showZoomHint(show) {
        if (!show) hintPinned = false;
        fitHint.hidden = !show;
        zoomHelp.setAttribute('aria-expanded', String(show));
    }
    const zoomControlEl = zoomHelp.parentElement;
    zoomControlEl.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') showZoomHint(true);
    });
    zoomControlEl.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && !hintPinned && !zoomControlEl.matches(':focus-within'))
            showZoomHint(false);
    });
    zoomControlEl.addEventListener('focusin', (e) => {
        if (e.target.matches(':focus-visible')) showZoomHint(true);
    });
    zoomControlEl.addEventListener('focusout', (e) => {
        if (!zoomControlEl.contains(e.relatedTarget)) showZoomHint(false);
    });
    zoomHelp.addEventListener('click', () => {
        hintPinned = !hintPinned;
        showZoomHint(hintPinned);
        if (!fitHint.hidden) fitHint.scrollIntoView({ block: 'nearest' });
    });
    document.addEventListener('pointerdown', (e) => {
        if (!fitHint.hidden && !zoomControlEl.contains(e.target) && !fitHint.contains(e.target))
            showZoomHint(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !fitHint.hidden) {
            e.stopImmediatePropagation();
            showZoomHint(false);
        }
    });
    const checks = [...document.querySelectorAll('[data-d]')],
        reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sectionHeaders = [...document.querySelectorAll('.sectionHeader')];
    const visibleHeaders = () => sectionHeaders.filter((el) => !el.closest('section').hidden);
    const isExpanded = (el) => el.getAttribute('aria-expanded') === 'true';
    function updateSectionToggle() {
        const anyOpen = visibleHeaders().some(isExpanded);
        const label = anyOpen ? 'Collapse all sections' : 'Expand all sections';
        $('sectionToggle').setAttribute('aria-label', label);
        $('sectionToggle').title = label;
        $('sectionToggle').classList.toggle('anyOpen', anyOpen);
    }
    function setSection(header, open) {
        header.setAttribute('aria-expanded', String(open));
        $(header.getAttribute('aria-controls')).hidden = !open;
    }
    sectionHeaders.forEach((header) =>
        header.addEventListener('click', () => {
            setSection(header, !isExpanded(header));
            updateSectionToggle();
            api.savePreferences();
        })
    );
    $('sectionToggle').addEventListener('click', () => {
        const headers = visibleHeaders(),
            open = !headers.some(isExpanded);
        headers.forEach((header) => setSection(header, open));
        if (open) $('syncSettings').open = true;
        else $('fields').scrollTop = 0;
        updateSectionToggle();
        api.savePreferences();
    });
    $('syncSettings').addEventListener('toggle', () => api.savePreferences());
    $('chordTiming').addEventListener('click', () => {
        setSection($('sectionChords'), true);
        updateSectionToggle();
        $('whenToChange').focus();
        $('whenToChange').scrollIntoView({ block: 'center' });
        api.savePreferences();
    });
    const isPanelOpen = () => panelOpen;
    let panelOpen = false,
        side = false,
        drag = null;
    const orientationDialog = $('orientationDialog');
    orientationDialog.addEventListener('cancel', (e) => e.preventDefault());
    $('exitHorizontal').addEventListener('click', () => {
        orientationDialog.close();
        $('mode').value = 'page';
        $('mode').dispatchEvent(new Event('change', { bubbles: true }));
    });
    function updateOrientationPrompt() {
        if (v('mode') === 'scroll' && !side && !panelOpen) {
            if (!orientationDialog.open) {
                api.pause();
                orientationDialog.showModal();
            }
        } else if (orientationDialog.open) orientationDialog.close();
    }
    function updateOrientation() {
        const next =
            document.documentElement.dataset.theme === 'professional-desktop' && window.innerWidth >= 800
                ? true
                : matchMedia('(orientation: landscape)').matches;
        if (drag && (next !== side || !drag.target.offsetWidth)) endDrag(null, true);
        if (next !== side) {
            const controls =
                document.documentElement.dataset.theme === 'professional-desktop' && window.innerWidth >= 800
                    ? $('header-actions') || app.querySelector('.brand')
                    : next
                      ? $('start').parentElement
                      : app.querySelector('.brand');
            controls.append($('help'), $('settings'));
        }
        side = next;
        app.classList.toggle('side', side);
        app.classList.toggle(
            'portrait-mobile',
            !side && (window.innerWidth <= 767 || app.classList.contains('ios-standalone'))
        );
        app.style.setProperty('--top', $('practice').offsetTop + 'px');
        app.style.setProperty(
            '--drawerMax',
            Math.max(140, (app.clientHeight - $('practice').offsetTop) * 0.76) + 'px'
        );
        updateOrientationPrompt();
    }
    function panel(open, returnFocus = false) {
        if (!open) showZoomHint(false);
        panelOpen = open;
        app.classList.toggle('open', open);
        workspace?.classList.toggle('closed', !open);
        drawer.inert = !open;
        drawer.setAttribute('aria-hidden', String(!open));
        $('edge').inert = open;
        $('edge').setAttribute('aria-expanded', String(open));
        $('settings').setAttribute('aria-expanded', String(open));
        $('settings').textContent = open ? '⚙ Close' : '⚙ Settings';
        if (!open && returnFocus)
            ($('settings').offsetWidth ? $('settings') : $('edge')).focus({ preventScroll: true });
        if (!open) updateOrientationPrompt();
    }
    function mobileSettings() {
        return grip.offsetWidth > 0;
    }
    function closeDesktopSettings(returnFocus = false) {
        if (!mobileSettings()) panel(false, returnFocus);
    }
    const grip = $('grip');
    function beginDrag(e) {
        if (!panelOpen || !grip.offsetWidth || drag || !e.isPrimary || e.button !== 0) return;
        drag = {
            id: e.pointerId,
            target: grip,
            start: e.clientY,
            last: e.clientY,
            lastTime: performance.now(),
            velocity: 0,
            dim: Math.max(1, drawer.offsetHeight),
        };
        app.classList.add('dragging');
        grip.setPointerCapture(e.pointerId);
    }
    function moveDrag(e) {
        if (drag?.id !== e.pointerId) return;
        const now = performance.now();
        if (now > drag.lastTime) drag.velocity = (e.clientY - drag.last) / (now - drag.lastTime);
        drag.last = e.clientY;
        drag.lastTime = now;
        const shift = Math.max(0, Math.min(drag.dim, e.clientY - drag.start));
        app.style.setProperty('--travel', shift + 'px');
        app.style.setProperty('--shade', String(1 - shift / drag.dim));
    }
    function endDrag(e, cancel = false) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const delta = (e ? e.clientY : drag.last) - drag.start;
        const flick = performance.now() - drag.lastTime < 120 && drag.velocity > 0.45;
        const close = !cancel && (delta > Math.min(85, drag.dim * 0.26) || (delta > 12 && flick));
        drag = null;
        app.classList.remove('dragging');
        if (close) panel(false);
        app.style.removeProperty('--travel');
        app.style.removeProperty('--shade');
    }
    grip.addEventListener('pointerdown', beginDrag);
    grip.addEventListener('pointermove', moveDrag);
    grip.addEventListener('pointerup', endDrag);
    grip.addEventListener('pointercancel', (e) => endDrag(e, true));
    grip.addEventListener('lostpointercapture', (e) => endDrag(e, true));
    $('edge').addEventListener('click', () => panel(true));
    $('settings').addEventListener('click', () => panel(!panelOpen));
    $('close').addEventListener('click', () => closeDesktopSettings(true));
    $('shade').addEventListener('click', () => closeDesktopSettings());
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && panelOpen && !mobileSettings()) {
            e.preventDefault();
            panel(false, true);
        }
    });
    return {
        showZoomHint,
        checks,
        reduced,
        sectionHeaders,
        isExpanded,
        updateSectionToggle,
        setSection,
        isPanelOpen,
        updateOrientation,
        panel,
        closeDesktopSettings,
    };
}
