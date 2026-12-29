// IDs are persisted in settings and match the CSS data-theme selectors.
export const themes = [
    { id: 'classic', label: 'Classic' },
    { id: 'grayscale', label: 'Grayscale' },
    { id: 'apple', label: 'Apple' },
    { id: 'professional', label: 'Professional' },
];
export const themeOptions = themes.map(({ id, label }) => [id, label]);
export const defaultTheme = themes[0].id;

export function createTheme({ $, savePreferences }, doc = document) {
    const picker = $('theme');
    function applyTheme() {
        const selected = themes.find(({ id }) => id === picker.value) ?? themes[0];
        picker.value = selected.id;
        doc.documentElement.dataset.theme = selected.id;
        updateBrowserColor();
    }
    function updateBrowserColor() {
        const color = doc.defaultView
            .getComputedStyle(doc.documentElement)
            .getPropertyValue('--browser-color')
            .trim();
        if (color) doc.querySelector('meta[name="theme-color"]').content = color;
    }
    doc.defaultView.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', updateBrowserColor);
    picker.addEventListener('change', () => {
        applyTheme();
        savePreferences();
    });
    return { applyTheme };
}
