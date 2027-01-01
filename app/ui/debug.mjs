// Diagnostic reports stay local. GitHub receives only the text the tester chooses to submit.
export function createDebug(api) {
    const reportEndpoint = 'https://pieroway.com/scaleflow/report.php';
    const { $, app, session, svg, v, c, closeDesktopSettings } = api;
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
        const put16 = (view, at, value) => view.setUint16(at, value, true);
        const put32 = (view, at, value) => view.setUint32(at, value, true);
        for (const [name, text] of files) {
            const filename = encoder.encode(name), data = encoder.encode(text), crc = crc32(data);
            const header = new Uint8Array(30 + filename.length + data.length), headerView = new DataView(header.buffer);
            header.set([0x50, 0x4b, 3, 4]); put16(headerView, 4, 20); put32(headerView, 14, crc);
            put32(headerView, 18, data.length); put32(headerView, 22, data.length); put16(headerView, 26, filename.length);
            header.set(filename, 30); header.set(data, 30 + filename.length); local.push(header);
            const entry = new Uint8Array(46 + filename.length), entryView = new DataView(entry.buffer);
            entry.set([0x50, 0x4b, 1, 2]); put16(entryView, 4, 20); put16(entryView, 6, 20); put32(entryView, 16, crc);
            put32(entryView, 20, data.length); put32(entryView, 24, data.length); put16(entryView, 28, filename.length); put32(entryView, 42, offset);
            entry.set(filename, 46); central.push(entry); offset += header.length;
        }
        const directory = central.reduce((size, part) => size + part.length, 0), end = new Uint8Array(22), endView = new DataView(end.buffer);
        end.set([0x50, 0x4b, 5, 6]); put16(endView, 8, files.length); put16(endView, 10, files.length); put32(endView, 12, directory); put32(endView, 16, offset);
        return new Blob([...local, ...central, end], { type: 'application/zip' });
    }
    async function scoreSnapshot() {
        const copy = svg.cloneNode(true); copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const rootStyle = getComputedStyle(document.documentElement);
        let colors = '';
        for (let i = 0; i < rootStyle.length; i++) {
            const name = rootStyle[i];
            if (name.startsWith('--')) colors += `${name}:${rootStyle.getPropertyValue(name)};`;
        }
        const font = await fetch('./fonts/Bravura.woff2').then((response) => response.arrayBuffer());
        let binary = '';
        for (const byte of new Uint8Array(font)) binary += String.fromCharCode(byte);
        const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        style.textContent = `:root{${colors}}.barHit{fill:transparent;stroke:transparent}.selected{fill:var(--play-band,transparent)}@font-face{font-family:Bravura;src:url(data:font/woff2;base64,${btoa(binary)}) format('woff2');}`;
        copy.prepend(style);
        return new XMLSerializer().serializeToString(copy);
    }
    async function createReport() {
        const descriptionInput = $('bugDescription');
        const description = descriptionInput.value.trim();
        if (!description) {
            $('debugStatus').textContent = 'Please describe the problem before submitting.';
            $('bugDescription').focus();
            return;
        }
        descriptionInput.disabled = true;
        submit.hidden = true;
        $('debugStatus').textContent = 'Sending report…';
        const report = settingsSnapshot();
        report.description = description;
        const json = JSON.stringify(report, null, 2);
        // Keep the URL short for iOS. The full report is copied and downloaded for pasting into the issue.
        const score = await scoreSnapshot();
        const stamp = Date.now();
        const zip = zipReport([
            ['diagnostic.json', json],
            ['score.svg', score],
            ['README.txt', `ClefStride diagnostic report\n\nDescription:\n${description}\n`],
        ]);
        const form = new FormData();
        form.append('report', zip, `scaleflow-bug-report-${stamp}.zip`);
        form.append('version', report.appVersion);
        form.append('website', '');
        try {
            const response = await fetch(reportEndpoint, { method: 'POST', body: form });
            const result = await response.json();
            if (response.ok) {
                $('debugStatus').textContent = `Report sent. Reference ${result.id}.`;
                return;
            }
            throw Error(result.error || 'The report endpoint rejected the upload.');
        } catch (error) {
            $('debugStatus').textContent = `Report could not be sent (${error.message || 'network error'}).`;
        }
    }
    const dialog = $('bugReportDialog'), description = $('bugDescription'), submit = $('bugSubmit');
    $('debugReport').addEventListener('click', () => {
        closeDesktopSettings();
        $('debugStatus').textContent = '';
        description.value = '';
        description.disabled = false;
        submit.hidden = false;
        submit.disabled = true;
        dialog.showModal();
        description.focus();
    });
    description.addEventListener('input', () => { submit.disabled = !description.value.trim(); });
    submit.addEventListener('click', createReport);
    return { settingsSnapshot, createReport };
}
