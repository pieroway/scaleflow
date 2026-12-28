import js from '@eslint/js';
import globals from 'globals';

export default [
    { ignores: ['docs/**', 'samples/**'] },
    js.configs.recommended,
    {
        files: ['**/*.js'],
        languageOptions: { sourceType: 'script' },
    },
    {
        files: ['app.js'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.browser,
        },
    },
    {
        files: ['app/**/*.mjs'],
        languageOptions: {
            globals: { fetch: 'readonly', performance: 'readonly', clearTimeout: 'readonly', console: 'readonly' },
        },
    },
    {
        files: ['sw.js'],
        languageOptions: { globals: globals.serviceworker },
    },
    {
        files: ['tests/**/*.js', 'eslint.config.mjs'],
        languageOptions: { globals: globals.node },
    },
];
