// Diagnostic reports stay local. GitHub receives only the text the tester chooses to submit.
export function createDebug(api) {
    const reportEndpoint = 'https://pieroway.com/scaleflow/report.php';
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
    function crc32(bytes) {
        let crc = 0xffffffff;
        for (const byte of bytes) {
            crc ^= byte;
            for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }
    function zipReport(files) {
        const encoder = new TextEncoder(), local = [], central = [];
        let offset = 0;
        const word = (value) => [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255];
        for (const [name, text] of files) {
            const filename = encoder.encode(name), data = encoder.encode(text), crc = crc32(data);
            const header = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...word(crc), ...word(data.length), ...word(data.length), filename.length & 255, filename.length >>> 8, 0, 0]);
            local.push(header, filename, data);
            const entry = new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 0, 0, 0, 0, 0, ...word(crc), ...word(data.length), ...word(data.length), filename.length & 255, filename.length >>> 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...word(offset)]);
            central.push(entry, filename);
            offset += header.length + filename.length + data.length;
        }
        const directory = central.reduce((size, part) => size + part.length, 0);
        const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, files.length & 255, files.length >>> 8, files.length & 255, files.length >>> 8, directory & 255, (directory >>> 8) & 255, (directory >>> 16) & 255, (directory >>> 24) & 255, offset & 255, (offset >>> 8) & 255, (offset >>> 16) & 255, (offset >>> 24) & 255, 0, 0]);
        return new Blob([...local, ...central, end], { type: 'application/zip' });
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
        const description = $('bugDescription').value.trim();
        if (!description) {
            $('debugStatus').textContent = 'Please describe the problem before submitting.';
            $('bugDescription').focus();
            return;
        }
        const report = settingsSnapshot();
        report.description = description;
        const json = JSON.stringify(report, null, 2);
        const body = `## Diagnostic report\n\nPlease describe what happened and what you expected.\n\n### App state\n\n\`\`\`json\n${json}\n\`\`\``;
        $('debugOutput').value = body;
        $('debugCopy').onclick = async () => {
            $('debugStatus').textContent = (await copyReport(body)) ? 'Report copied' : 'Select and copy the report text';
        };
        // Keep the URL short for iOS. The full report is copied and downloaded for pasting into the issue.
        const copy = svg.cloneNode(true); copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const score = new XMLSerializer().serializeToString(copy);
        const stamp = Date.now();
        const zip = zipReport([
            ['diagnostic.json', json],
            ['score.svg', score],
            ['README.txt', `ScaleFlow diagnostic report\n\nDescription:\n${description}\n`],
        ]);
        const form = new FormData();
        form.append('report', zip, `scaleflow-bug-report-${stamp}.zip`);
        form.append('version', report.appVersion);
        form.append('website', '');
        try {
            const response = await fetch(reportEndpoint, { method: 'POST', body: form });
            const result = await response.json();
            if (response.ok) {
                $('debugOutput').hidden = true;
                $('debugCopy').hidden = true;
                $('debugStatus').textContent = `Report sent. Reference ${result.id}.`;
                return;
            }
            throw Error(result.error || 'The report endpoint rejected the upload.');
        } catch (error) {
            const zipUrl = URL.createObjectURL(zip), link = document.createElement('a');
            link.href = zipUrl; link.download = `scaleflow-bug-report-${stamp}.zip`; link.click();
            setTimeout(() => URL.revokeObjectURL(zipUrl), 1000);
            $('debugOutput').hidden = false;
            $('debugCopy').hidden = false;
            $('debugStatus').textContent = `Report could not be sent (${error.message || 'network error'}). The ZIP was downloaded as a fallback.`;
        }
    }
    $('debugReport').addEventListener('click', createReport);
    return { settingsSnapshot, createReport };
}
