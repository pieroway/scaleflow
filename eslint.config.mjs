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
        files: ['app/**/*.mjs'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.browser,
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
