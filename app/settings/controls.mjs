import { settingsLevels } from '../state.mjs?v=1.36.13';

export function createLevels({ session, $ }) {
    function updateChordChoices() {
        for (const option of $('chordChoice').options) {
            const advanced =
                option.value === 'custom'
                    ? session.settingsLevel !== 'Expert'
                    : ['key', 'progression'].includes(option.value) && session.settingsLevel === 'Beginner';
            option.hidden = advanced && !option.selected;
        }
    }
    function setSettingsLevel(level) {
        session.settingsLevel = settingsLevels.includes(level) ? level : settingsLevels[0];
        $('fields').dataset.level = session.settingsLevel;
        $('showHints').checked = session.hintsByLevel[session.settingsLevel];
        for (const button of $('settingsLevels').children) {
            button.setAttribute('aria-pressed', String(button.dataset.level === session.settingsLevel));
        }
        const next = settingsLevels[settingsLevels.indexOf(session.settingsLevel) + 1];
        const more = $('moreSettings');
        if (more) {
            more.hidden = !next;
            if (next) more.textContent = 'Show more settings → ' + next;
        }
        updateChordChoices();
    }
    return { updateChordChoices, setSettingsLevel };
}

export function createMixControls(session, api) {
    function mixedPreview() {
        const count = api.n('mixCount'),
            placement = api.v('mixPlacement'),
            length = api.v('mixLength');
        const rate = {
            10: 'every tenth measure',
            25: 'every fourth measure',
            50: 'every other measure',
            75: 'three out of four measures',
            100: 'every measure',
        }[api.v('mixFrequency')];
        const what = count + (count === 1 ? ' chord' : ' chords');
        const where = { start: 'at the start', end: 'at the end', random: 'at random positions' }[placement];
        if (length === 'rhythm')
            return 'In ' + rate + ', play ' + what + ' ' + where + ', following the selected rhythm.';
        const beats = length === 'bar' ? session.M : Number(length);
        const first = placement === 'end' ? session.M - beats * count + 1 : 1;
        const starts = Array.from({ length: count }, (_, i) => first + beats * i);
        const timing =
            placement === 'random' && count * beats < session.M
                ? where
                : 'on beat' + (count > 1 ? 's ' : ' ') + new Intl.ListFormat('en').format(starts.map(String));
        return (
            'In ' +
            rate +
            ', start ' +
            what +
            ' ' +
            timing +
            '. Hold each for ' +
            beats +
            (beats === 1 ? ' beat.' : ' beats.')
        );
    }
    function syncMixedOptions() {
        if (!api.mixedPractice()) return;
        for (const option of api.$('mixCount').options) option.disabled = Number(option.value) > session.M;
        const adjustments = [];
        if (api.n('mixCount') > session.M) {
            api.$('mixCount').value = String(session.M);
            adjustments.push('Reduced to ' + session.M + ' chords to fit ' + session.M + '/4.');
        }
        const count = api.n('mixCount');
        for (const option of api.$('mixLength').options) {
            const length =
                option.value === 'rhythm'
                    ? Math.min(...session.durs)
                    : option.value === 'bar'
                      ? session.M
                      : Number(option.value);
            option.disabled = count * length > session.M;
        }
        if (api.$('mixLength').selectedOptions[0].disabled) {
            api.$('mixLength').value = '1';
            adjustments.push('Duration changed to one beat so all chords fit in the measure.');
        }
        api.$('mixAdjustment').textContent = adjustments.join(' ');
    }
    return { mixedPreview, syncMixedOptions };
}

/** Controls hold live values. Keep the original exercise while songs temporarily override shared fields. */
export function createControls({ session, $ }) {
    const v = (id) => $(id).value,
        n = (id) => Number(v(id)),
        c = (id) => $(id).checked;
    function rememberExercise(checks) {
        if (!session.exerciseDefaults) {
            const ids = [
                'pianoPractice',
                'guitarPractice',
                'key',
                'meter',
                'range',
                'chordChoice',
                'fingering',
                'minFret',
                'maxFret',
                'guitarScale',
            ];
            session.exerciseDefaults = {
                values: Object.fromEntries(ids.map((id) => [id, v(id)])),
                durations: checks.map((box) => box.checked),
            };
        }
    }
    function restoreExercise(checks, updateRangeControls, presets) {
        if (session.exerciseDefaults) {
            for (const [id, value] of Object.entries(session.exerciseDefaults.values)) $(id).value = value;
            checks.forEach((box, i) => (box.checked = session.exerciseDefaults.durations[i]));
            updateRangeControls(v('range'), !!presets[v('inst')]);
            session.exerciseDefaults = null;
        }
    }
    return { v, n, c, rememberExercise, restoreExercise };
}
