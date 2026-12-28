// IDs are persisted in settings and match the CSS data-theme selectors.
export const themes = [
    { id: 'classic', label: 'Classic', color: '#153d49' },
    { id: 'grayscale', label: 'Grayscale', color: '#ededed' },
];
export const themeOptions = themes.map(({ id, label }) => [id, label]);
export const defaultTheme = themes[0].id;

export function createTheme({ $, savePreferences }, doc = document) {
    const picker = $('theme');
    function applyTheme() {
        const selected = themes.find(({ id }) => id === picker.value) ?? themes[0];
        picker.value = selected.id;
        doc.documentElement.dataset.theme = selected.id;
        doc.querySelector('meta[name="theme-color"]').content = selected.color;
    }
    picker.addEventListener('change', () => {
        applyTheme();
        savePreferences();
    });
    return { applyTheme };
}
