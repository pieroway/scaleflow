import { letters } from '../music/theory.mjs?v=1.36.10';

export function createRanges(api) {
    const { $, v, guitar, grandStaff } = api;
    function rangeName(d) {
        return letters[d % 7] + Math.floor(d / 7);
    }
    const customRange = () => (v('clef') === 'bass' ? [7, 42] : [21, 49]);
    function positionRangeBubble(id) {
        const input = $(id),
            bubble = $(id + 'bubble');
        if (!input || !bubble) return;
        const min = Number(input.min),
            max = Number(input.max),
            value = Number(input.value);
        const fraction = max === min ? 0 : (value - min) / (max - min);
        bubble.textContent = rangeName(value);
        bubble.style.left = `calc(9px + ${fraction} * (100% - 18px))`;
    }
    function updateRangeControls(wanted, preset = false) {
        if (guitar()) {
            $('clef').value = 'treble';
            $('trans').value = '-12';
            return;
        }
        const presetLimits = v('clef') === 'bass' ? [7, 35] : [26, 49];
        const [limitMin, limitMax] =
            v('inst') === 'piano' || grandStaff() ? [5, 56] : preset ? presetLimits : customRange();
        let [lo, hi] = (wanted || v('range')).split(',').map(Number);
        lo = Math.max(limitMin, Math.min(limitMax, Number.isFinite(lo) ? lo : limitMin));
        hi = Math.max(lo, Math.min(limitMax, Number.isFinite(hi) ? hi : lo));
        $('lowerRange').min = String(limitMin);
        $('lowerRange').max = String(limitMax);
        $('lowerRange').value = String(lo);
        $('upperRange').min = String(limitMin);
        $('upperRange').max = String(limitMax);
        $('upperRange').value = String(hi);
        $('lowerRangeval').textContent = rangeName(lo);
        $('upperRangeval').textContent = rangeName(hi);
        positionRangeBubble('lowerRange');
        positionRangeBubble('upperRange');
        $('range').value = lo + ',' + hi;
    }
    return { rangeName, positionRangeBubble, updateRangeControls };
}
