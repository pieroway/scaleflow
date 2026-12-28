import { letters } from '../music/theory.mjs?v=1.36.10';

export function createRanges(api) {
    const { $, v, tr, br, guitar, grandStaff } = api;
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
        const available = v('clef') === 'bass' ? br : tr;
        const min = Math.min(...available.map((p) => p[0])),
            max = Math.max(...available.map((p) => p[1]));
        let lo = wanted ? Number(wanted.split(',')[0]) : Number($('range').value.split(',')[0]);
        let hi = wanted ? Number(wanted.split(',')[1]) : Number($('range').value.split(',')[1]);
        let [limitMin, limitMax] =
            v('inst') === 'piano' || grandStaff() ? [5, 56] : preset ? [min, max] : customRange();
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
