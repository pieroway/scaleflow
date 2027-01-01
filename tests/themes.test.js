'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { createTheme, themes, defaultTheme } = require('../app/ui/theme.mjs');

test('shared styles and score renderers use colors defined by the default palette', () => {
    const palette = fs.readFileSync('styles/themes/classic.css', 'utf8');
    const files = [
        ...fs
            .readdirSync('styles')
            .filter((name) => name.endsWith('.css'))
            .map((name) => 'styles/' + name),
        'app/display/navigation.mjs',
        'app/display/pages.mjs',
        'app/score/notation.mjs',
        'app/ui/theme.mjs',
    ];
    for (const file of files) {
        const source = fs.readFileSync(file, 'utf8');
        assert.doesNotMatch(source, /(?:#|%23)[a-f\d]{3,8}\b|\b(?:rgb|hsl)a?\(|\b(?:white|black)\b(?!-)/i, file);
        if (file.endsWith('.mjs')) {
            for (const [, token] of source.matchAll(/var\((--[\w-]+)\)/g)) {
                assert.ok(palette.includes(token + ':'), file + ' needs ' + token);
            }
        }
    }
});

test('restoring a theme updates the page and browser color without saving during startup', () => {
    const meta = {};
    const doc = {
        documentElement: { dataset: {} },
        querySelector: () => meta,
        defaultView: {
            getComputedStyle: (root) => ({
                getPropertyValue: (key) => (key === '--browser-color' ? root.dataset.theme + '-color' : ''),
            }),
        },
    };
    let saves = 0;
    const picker = new EventTarget();
    const { applyTheme } = createTheme({ $: () => picker, savePreferences: () => saves++ }, doc);
    picker.value = 'unknown';
    applyTheme();
    assert.equal(defaultTheme, 'professional-desktop');
    assert.equal(picker.value, defaultTheme);
    assert.ok(fs.readFileSync('index.html', 'utf8').includes('data-theme="' + defaultTheme + '"'));
    assert.equal(saves, 0);
    for (const theme of themes) {
        picker.value = theme.id;
        picker.dispatchEvent(new Event('change'));
        assert.equal(doc.documentElement.dataset.theme, theme.id);
        assert.equal(meta.content, theme.id + '-color');
    }
    assert.equal(saves, themes.length);
});

test('Apple follows system appearance without changing the saved theme', () => {
    const appearance = new EventTarget();
    const picker = new EventTarget();
    const meta = {};
    let color = '#f2f2f7';
    const doc = {
        documentElement: { dataset: {} },
        querySelector: () => meta,
        defaultView: {
            matchMedia: (query) => {
                assert.equal(query, '(prefers-color-scheme: dark)');
                return appearance;
            },
            getComputedStyle: () => ({ getPropertyValue: () => color }),
        },
    };
    picker.value = 'apple';
    createTheme({ $: () => picker, savePreferences: assert.fail }, doc).applyTheme();
    assert.equal(meta.content, color);
    color = '#101012';
    appearance.dispatchEvent(new Event('change'));
    assert.equal(meta.content, color);
    assert.equal(doc.documentElement.dataset.theme, 'apple');
});

test('the base palette loads first and every theme and shared stylesheet is available offline', () => {
    const entry = fs.readFileSync('style.css', 'utf8');
    const worker = fs.readFileSync('sw.js', 'utf8');
    const imports = Array.from(entry.matchAll(/@import ['"]\.\/(styles\/[^'"]+)['"]/g), (m) => m[1]);
    const cached = Array.from(worker.matchAll(/['"]\.\/(styles\/[^'"]+)['"]/g), (m) => m[1]);
    assert.deepEqual(cached.sort(), [...imports].sort());
    const paths = imports.map((url) => url.split('?')[0]);
    assert.equal(paths[0], 'styles/themes/classic.css');
    for (const file of paths) assert.ok(fs.existsSync(file), file);
    for (const theme of themes) assert.ok(paths.includes(`styles/themes/${theme.id}.css`), theme.id);
});
