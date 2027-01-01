// IDs are persisted in settings and match the CSS data-theme selectors.
export const themes = [
    { id: 'classic', label: 'Classic' },
    { id: 'grayscale', label: 'Grayscale' },
    { id: 'apple', label: 'Apple' },
    { id: 'professional', label: 'Professional' },
    { id: 'professional-desktop', label: 'Professional Desktop' },
];
export const themeOptions = themes.map(({ id, label }) => [id, label]);
export const defaultTheme = 'professional-desktop';

export function createTheme({ $, savePreferences }, doc = document) {
    const picker = $('theme');
    function applyTheme() {
        const selected = themes.some(({ id }) => id === picker.value) ? picker.value : defaultTheme;
        picker.value = selected;
        doc.documentElement.dataset.theme = selected;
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
