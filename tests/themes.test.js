'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { createTheme, themes, defaultTheme } = require('../app/ui/theme.mjs');

test('restoring a theme updates the page and browser color without saving during startup', () => {
    const meta = {};
    const doc = { documentElement: { dataset: {} }, querySelector: () => meta };
    let saves = 0;
    const picker = new EventTarget();
    const { applyTheme } = createTheme({ $: () => picker, savePreferences: () => saves++ }, doc);
    picker.value = 'unknown';
    applyTheme();
    assert.equal(picker.value, defaultTheme);
    assert.equal(saves, 0);
    for (const theme of themes) {
        picker.value = theme.id;
        picker.dispatchEvent(new Event('change'));
        assert.equal(doc.documentElement.dataset.theme, theme.id);
        assert.equal(meta.content, theme.color);
    }
    assert.equal(saves, themes.length);
});

test('the default palette loads first and every theme and shared stylesheet is available offline', () => {
    const entry = fs.readFileSync('style.css', 'utf8');
    const worker = fs.readFileSync('sw.js', 'utf8');
    const imports = Array.from(entry.matchAll(/@import ['"]\.\/(styles\/[^'"]+)['"]/g), (m) => m[1]);
    const cached = Array.from(worker.matchAll(/['"]\.\/(styles\/[^'"]+)['"]/g), (m) => m[1]);
    assert.deepEqual(cached.sort(), [...imports].sort());
    const paths = imports.map((url) => url.split('?')[0]);
    assert.equal(paths[0], `styles/themes/${defaultTheme}.css`);
    for (const file of paths) assert.ok(fs.existsSync(file), file);
    for (const theme of themes) assert.ok(paths.includes(`styles/themes/${theme.id}.css`), theme.id);
});
