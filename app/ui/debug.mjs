// Diagnostic reports stay local. GitHub receives only the text the tester chooses to submit.
export function createDebug(api) {
    const { $, app, session, svg, v, c } = api;
    function settingsSnapshot() {
        const controls = {};
        for (const control of document.querySelectorAll('#drawer input[id], #drawer select[id], #drawer textarea[id]')) {
            if (control.type === 'password') continue;
            controls[control.id] = control.type === 'checkbox' ? control.checked : control.value;
        }
        return { appVersion: app.dataset.version, capturedAt: new Date().toISOString(),
            viewport: { width: innerWidth, height: innerHeight, devicePixelRatio }, controls,
            playback: { running: session.running, position: session.pos, activeNote: session.active,
                repeat: session.loop ? { first: session.loop.first, end: session.loop.end } : null },
            theme: document.documentElement.dataset.theme || 'classic', mode: v('mode'),
            instrument: v('inst'), notation: v('notation'),
            flags: { largeHighlight: c('largeHighlight'), smartScroll: c('smartScroll') } };
    }
    function download(name, content, type) {
        const url = URL.createObjectURL(new Blob([content], { type }));
        const link = document.createElement('a'); link.href = url; link.download = name; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    async function copyReport(body) {
        try {
            await navigator.clipboard.writeText(body);
            return true;
        } catch {
            const output = $('debugOutput');
            output.focus(); output.select();
            return document.execCommand('copy');
        }
    }
    async function createReport() {
        const report = settingsSnapshot(), json = JSON.stringify(report, null, 2);
        const body = `## Diagnostic report\n\nPlease describe what happened and what you expected.\n\n### App state\n\n\`\`\`json\n${json}\n\`\`\``;
        $('debugOutput').value = body;
        $('debugOutput').hidden = false;
        $('debugCopy').hidden = false;
        $('debugCopy').onclick = async () => {
            $('debugStatus').textContent = (await copyReport(body)) ? 'Report copied' : 'Select and copy the report text';
        };
        // Keep the URL short for iOS. The full report is copied and downloaded for pasting into the issue.
        const url = `https://github.com/pieroway/scaleflow/issues/new?title=${encodeURIComponent(`[Bug] ScaleFlow ${report.appVersion}`)}`;
        // Open the complete URL during the tap. iOS may leave a deferred blank tab unchanged.
        const issueWindow = window.open(url, '_blank', 'noopener,noreferrer');
        download(`scaleflow-diagnostic-${Date.now()}.json`, json, 'application/json');
        const copy = svg.cloneNode(true); copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        download(`scaleflow-score-${Date.now()}.svg`, new XMLSerializer().serializeToString(copy), 'image/svg+xml');
        if (!issueWindow) {
            window.location.assign(url);
            return;
        }
        $('debugStatus').textContent = (await copyReport(body))
            ? 'Report copied. Paste it into the GitHub issue form.'
            : 'Select the report text below and copy it into the GitHub issue form.';
        issueWindow.focus?.();
    }
    $('debugReport').addEventListener('click', createReport);
    return { settingsSnapshot, createReport };
}
