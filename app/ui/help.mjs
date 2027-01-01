import {
    featureNames,
    historyVersion,
    validVersion,
    compareVersions,
    releasesBetween,
    changesBetween,
    minorHistory,
} from './releases.mjs?v=1.38.45';

export function createHelp(api) {
    const { $, appVersion, showZoomHint } = api;
    const guide = $('guide');
    const helpTabs = [...guide.querySelectorAll('[role="tab"]')];
    function selectHelpTab(selected) {
        for (const tab of helpTabs) {
            const active = tab === selected;
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            $(tab.getAttribute('aria-controls')).hidden = !active;
        }
    }
    for (const tab of helpTabs) {
        tab.addEventListener('click', () => selectHelpTab(tab));
        tab.addEventListener('keydown', (event) => {
            if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next =
                event.key === 'Home'
                    ? helpTabs[0]
                    : event.key === 'End'
                      ? helpTabs.at(-1)
                      : helpTabs[
                            (helpTabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + helpTabs.length) %
                                helpTabs.length
                        ];
            selectHelpTab(next);
            next.focus();
        });
    }
    $('help').addEventListener('click', () => {
        api.pause();
        showZoomHint(false);
        renderVersionHistory();
        $('help')?.focus({ preventScroll: true });
        guide.showModal();
        for (const panel of guide.querySelectorAll('[role="tabpanel"]')) panel.scrollTop = 0;
    });
    guide.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') e.stopPropagation();
    });
    function renderReleases(container, changes) {
        const list = document.createElement('ul');
        for (const change of changes) {
            const item = document.createElement('li');
            item.textContent = change;
            list.append(item);
        }
        container.append(list);
    }
    function showWhatsNew() {
        if (new URLSearchParams(location.search).has('capture')) return;
        renderVersionHistory();
        const key = 'scaleflow.whatsNewSeen.v1',
            dialog = $('whatsNewDialog');
        let seenVersion;
        try {
            seenVersion = localStorage.getItem(key);
        } catch (error) {
            console.error('Unable to check the last-seen app version', error);
            return;
        }
        if (validVersion(seenVersion)) {
            const updates = changesBetween(historyVersion(seenVersion), appVersion);
            if (!updates.length) return;
            $('updateIntro').textContent = 'Version ' + appVersion;
            renderReleases($('updateNotes'), updates);
        } else {
            $('whatsNewTitle').textContent = 'Welcome to ClefStride';
            $('updateIntro').textContent = 'Version ' + appVersion;
            $('welcomeHighlights').hidden = false;
        }
        dialog.addEventListener(
            'close',
            () => {
                try {
                    const latest = localStorage.getItem(key);
                    if (!validVersion(latest) || compareVersions(latest, appVersion) < 0)
                        localStorage.setItem(key, appVersion);
                } catch (error) {
                    console.error('Unable to save the last-seen app version', error);
                }
            },
            { once: true }
        );
        dialog.showModal();
    }
    function renderVersionHistory() {
        const history = $('versionHistory');
        history.replaceChildren();
        for (const [minor, changes] of minorHistory(releasesBetween(null, appVersion))) {
            const section = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = 'Version ' + minor + (featureNames[minor] ? ' — ' + featureNames[minor] : '');
            section.append(summary);
            renderReleases(section, changes);
            history.append(section);
        }
    }
    return { guide, showWhatsNew };
}
