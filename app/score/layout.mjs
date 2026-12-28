import { chordLength } from '../music/theory.mjs?v=1.36.10';

export function createLayout(session, api) {
    function weights(bar) {
        return bar.notes.map((e) => Math.sqrt(e.d) * 34 + 13 + (e.accidental ? 14 : 0));
    }
    function naturalWidth(bar) {
        return 28 + weights(bar).reduce((a, b) => a + b, 0);
    }
    function propWidth(bar) {
        let scale = 40;
        for (let j = 0; j < bar.notes.length; j++)
            scale = Math.max(scale, (bar.notes[j + 1]?.accidental ? 44 : 27) / bar.notes[j].d);
        return 48 + session.M * scale;
    }
    function mixedWidths(bar) {
        return bar.notes.map((e) =>
            e.piano ? 108 : e.mixed ? (api.c('mixDiagrams') ? 96 : 80) : e.accidental ? 50 : 36
        );
    }
    function needed(bar) {
        if (bar.notes[0].piano && !bar.notes[0].mixed) return (108 * session.M) / bar.notes.at(-1).d;
        if (bar.notes.some((e) => e.mixed)) {
            const widths = mixedWidths(bar);
            if (api.v('spacing') === 'proportional') {
                const beatWidth = Math.max(
                    ...bar.notes.map((e, i) => {
                        const next = bar.notes[i + 1];
                        const chordGap = e.piano && api.v('scoreLabels') !== 'names' ? 68 : widths[i];
                        const gap = e.mixed ? chordGap : next?.mixed ? 54 : next?.accidental ? 44 : 27;
                        return gap / e.d;
                    })
                );
                return 80 + session.M * beatWidth;
            }
            return 28 + widths.reduce((a, b) => a + b, 0);
        }
        return bar.notes[0].chord
            ? 166 * bar.notes.length
            : api.v('spacing') === 'proportional'
              ? propWidth(bar)
              : naturalWidth(bar);
    }
    function staggerDiagrams(w) {
        if (!api.mixedPractice() || api.v('inst') === 'piano' || !api.c('mixDiagrams')) return false;
        return w < 102 || (api.n('mixCount') > 1 && w / session.M < 102);
    }
    function layout(bar, x, w, scrolling = false, measureIndex = bar.number) {
        const first = bar.notes[0];
        if (first.piano && !first.mixed) {
            const inset = (w * bar.notes.at(-1).d) / (2 * session.M);
            return bar.notes.map((e) => ({ e, x: x + inset + (w * e.local) / session.M }));
        }
        if (first.chord && !first.mixed) {
            if (scrolling) return bar.notes.map((e) => ({ e, x: x + 83 + (w * e.local) / session.M }));
            return bar.notes.map((e, i) => ({ e, x: x + (w * (i + 0.5)) / bar.notes.length }));
        }
        if (scrolling && api.v('spacing') === 'proportional') {
            // A fixed lead-in keeps beat one clear of the barline without shortening the last beat.
            const slot = (w / session.M) * Math.min(...session.durs, api.mixedPractice() ? 1 : session.M);
            const diagrams = api.mixedPractice() && api.v('inst') !== 'piano' && api.c('mixDiagrams');
            if (api.mixedPractice() && api.v('inst') === 'piano') {
                return bar.notes.map((e) => ({ e, x: x + 44 + (w * e.local) / session.M }));
            }
            const normalInset = diagrams ? 48 : api.mixedPractice() ? 36 : 30;
            const centerSlot =
                (diagrams && api.v('mixLength') === 'rhythm') || (slot < 32 && api.tabMode() === 'tab');
            const inset = Math.min(normalInset, slot - Math.min(16, slot * 0.4), centerSlot ? slot / 2 : Infinity);
            const tabSize = Math.min(inset, slot - inset) * 1.35;
            const stagger = diagrams && staggerDiagrams(w);
            const margin = stagger ? 34 : 51;
            let chordIndex = measureIndex * api.n('mixCount');
            return bar.notes.map((e) => {
                const onset = x + inset + (w * e.local) / session.M;
                // Shift fixed-duration chords together so the first diagram cannot crowd the next.
                const anchor = onset + Math.max(0, margin - inset);
                const diagramX =
                    diagrams && e.mixed ? Math.max(x + margin, Math.min(anchor, x + w - margin)) : undefined;
                const upper = stagger && e.mixed && chordIndex++ % 2 === 1;
                return { e, x: onset, diagramX, upper, tabSize };
            });
        }
        if (first.rest) return [{ e: first, x: x + w / 2 }];
        if (api.v('spacing') === 'proportional' && api.mixedPractice()) {
            // Use the same beat origins in melody-only bars and bars with stacked chords.
            return bar.notes.map((e) => ({ e, x: x + 54 + ((w - 80) * e.local) / session.M }));
        }
        // Keep the rest centered and reserve space for inward-facing repeat dots.
        if (bar.number === session.loop?.first) {
            x += 14;
            w -= 14;
        }
        if (bar.number + 1 === session.loop?.end) w -= 14;
        if (bar.notes.some((e) => e.mixed)) {
            const widths = mixedWidths(bar);
            const extra = (w - widths.reduce((sum, width) => sum + width, 0)) / session.M;
            let left = x;
            return bar.notes.map((e, j) => {
                const width = widths[j] + extra * e.d;
                const center = left + width / 2;
                left += width;
                return { e, x: center };
            });
        }
        if (first.d === 4) return [{ e: first, x: x + (first.accidental ? 34 : 24) }];
        // Center equal durations in their beat slots so spacing continues across barlines.
        if (api.tabMode() !== 'standard' && bar.notes.every((e) => e.d === first.d)) {
            const slot = w / bar.notes.length;
            const inset = Math.max(slot / 2, first.accidental ? 26 : 16);
            if (inset <= slot - 14) return bar.notes.map((e, j) => ({ e, x: x + inset + j * slot }));
        }
        const prop = api.v('spacing') === 'proportional',
            ws = weights(bar),
            total = ws.reduce((a, b) => a + b, 0);
        let used = 0;
        return bar.notes.map((e, j) => {
            const px = prop
                ? x + 24 + ((w - 48) * e.local) / session.M
                : x + 14 + ((w - 28) * (used + ws[j] * 0.5)) / total;
            used += ws[j];
            return { e, x: px };
        });
    }
    function scrollWidth(bar) {
        if (bar?.notes?.[0]?.piano && !bar.notes[0].mixed) return needed(bar);
        if (api.chordPractice()) {
            // The final chord can be shorter, e.g. beats 1 and 3 in 3/4.
            const duration = chordLength(api.v('chordDuration'), session.M);
            return (166 * session.M) / (session.M % duration || duration);
        }
        if (api.v('spacing') === 'proportional') {
            // Use one scale for the entire exercise, including bars without a chord.
            const mixed = api.mixedPractice(),
                diagrams = mixed && api.v('inst') !== 'piano' && api.c('mixDiagrams');
            const shortest = Math.min(...session.durs, mixed ? 1 : session.M);
            if (mixed && api.v('inst') === 'piano') {
                return session.M * Math.max(96, 62 / shortest) * (1 + (api.n('scrollSpacing') - 30) / 160);
            }
            const chordSlot = diagrams ? 96 : 72;
            const noteSlot = diagrams ? 66 : mixed ? 54 : 48;
            const preferred = Math.max(72, (1.25 * noteSlot) / shortest, mixed ? 1.25 * chordSlot : 0);
            const percent = api.n('scrollSpacing');
            const multiple = mixed && api.n('mixCount') > 1;
            const required = multiple ? session.M * (diagrams ? 102 : 64) : diagrams ? 102 : 0;
            if (percent >= 80) return Math.max(required, (session.M * preferred * percent) / 100);
            // Below the original range, interpolate toward a legible compact layout.
            // TAB needs room for two digits, standard notation also needs accidentals.
            const compactSlot = diagrams ? 64 : mixed ? 44 : api.tabMode() === 'tab' ? 32 : 42;
            const compact = (Math.max(32, compactSlot / shortest) * 2) / 3;
            const width = session.M * (compact + ((0.8 * preferred - compact) * (percent - 30)) / 50);
            const fraction = (percent - 30) / 50;
            return (Math.max(required, width) * (2 + fraction)) / 3;
        }
        if (bar.notes.some((e) => e.chord)) return needed(bar);
        return api.v('spacing') === 'traditional' ? naturalWidth(bar) : 28 + session.M * 4 * 44;
    }
    return { needed, staggerDiagrams, layout, scrollWidth };
}
