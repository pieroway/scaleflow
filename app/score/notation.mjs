import { sigs, chordSteps, chordLibrary, chordLength } from '../music/theory.mjs?v=1.36.10';

export function createSlurPath(api) {
    function slurPath(group, B, stems) {
        const first = group[0],
            last = group.at(-1);
        const down =
            group.filter((it) => stems.get(it.e.i)?.down ?? it.e.p.d - api.bottom(it.e) >= 4).length >=
            group.length / 2;
        const side = down ? -1 : 1;
        const x0 = first.x + 5,
            x1 = last.x - 5,
            span = x1 - x0;
        if (span <= 0) return '';
        const y0 = api.pitchY(first.e, B) + side * 11,
            y1 = api.pitchY(last.e, B) + side * 11;
        let control = side < 0 ? Math.min(y0, y1) - 17 : Math.max(y0, y1) + 17;
        for (const it of group.slice(1, -1)) {
            for (const edge of [-8, 0, 8]) {
                const t = Math.max(0.01, Math.min(0.99, (it.x + edge - x0) / span));
                const target = api.pitchY(it.e, B) + side * (it.e.tenuto ? 20 : 14);
                const needed = (target - (1 - t) ** 3 * y0 - t ** 3 * y1) / (3 * t * (1 - t));
                control = side < 0 ? Math.min(control, needed) : Math.max(control, needed);
            }
        }
        return `<path d='M${x0} ${y0} C${x0 + span / 3} ${control} ${x1 - span / 3} ${control} ${x1} ${y1}' fill='none' stroke='var(--score-ink)' stroke-width='1.6'/>`;
    }
    return slurPath;
}

function rhythmCount(e) {
    const beat = Math.floor(e.local) + 1;
    const subdivision = Math.round((e.local % 1) * 4);
    if (subdivision) return ['', 'e', '&amp;', 'a'][subdivision];
    if (e.rest) return Array.from({ length: e.d }, (_, i) => i + 1).join(' ');
    return Array.from({ length: Math.max(1, e.d) }, (_, i) => beat + i).join('\u2013');
}
export { rhythmCount };

export function createNotation(session, api) {
    const glyph = (x, y, char, size = 48, anchor = 'middle') =>
        `<text x='${x}' y='${y}' font-family='Bravura' font-size='${size}' text-anchor='${anchor}' fill='currentColor'>${char}</text>`;
    const line = (x, y, X, Y, col = 'var(--staff-line)', w = 1) =>
            `<path d='M${x} ${y}L${X} ${Y}' stroke='${col}' stroke-width='${w}' fill='none'/>`,
        text = (x, y, t, s = 12, col = 'var(--score-ink)', a = 'middle') =>
            `<text x='${x}' y='${y}' font-size='${s}' text-anchor='${a}' fill='${col}'>${t}</text>`;
    function staff(x, X, B) {
        const weight = api.tabMode() === 'both' ? 0.8 : 1;
        let s = '';
        for (let j = 0; j < 5; j++) s += line(x, B - j * 12, X, B - j * 12, 'var(--staff-line)', weight);
        return s;
    }
    const accidentalSize = 48 * 0.62;
    const braceSpacing = () => (api.grandStaff() ? 6 : 0);
    function staffOpening(showKey) {
        const grand = api.grandStaff(),
            step = grand ? 9 : 6;
        const keyX = grand ? 76 : 63;
        const meterX = keyX + (grand ? 14 : 10) + (showKey ? Math.abs(sigs[api.v('key')]) * step : 0);
        return {
            clefOffset: grand ? 10 : api.tabMode() === 'both' ? 6 : 0,
            keyX,
            step,
            meterX,
            width: meterX + (grand ? 23 : 17),
        };
    }
    // Single staves already start at x=10. TAB and the grand-staff brace start at the edge.
    const openingInset = () => (api.grandStaff() || ['tab', 'both'].includes(api.tabMode()) ? 10 : 0);
    const prefixWidth = (showKey = true) =>
        openingInset() +
        (api.tabMode() === 'chords'
            ? 10
            : api.tabMode() === 'tab'
              ? 85
              : braceSpacing() + staffOpening(showKey).width);
    function prefix(B, meter, showKey, ghost, bass) {
        const { clefOffset, keyX, step, meterX } = staffOpening(showKey);
        let s = `<g transform='translate(${braceSpacing()} ${B - 154})'>`;
        s += glyph(
            clefOffset + (bass ? 30 : 28),
            bass ? 118 : 142,
            bass ? '\uE062' : '\uE050',
            api.grandStaff() || api.tabMode() === 'both' ? 60 : 72
        );
        const k = sigs[api.v('key')],
            ps =
                k > 0
                    ? bass
                        ? [6, 3, 7, 4, 8, 5, 2]
                        : [8, 5, 9, 6, 3, 7, 4]
                    : bass
                      ? [2, 5, 1, 4, 0, 3, 6]
                      : [4, 7, 3, 6, 2, 5, 1];
        if (showKey) {
            s += ghost ? "<g opacity='.28'>" : '<g>';
            for (let j = 0; j < Math.abs(k); j++)
                s += `${glyph(keyX + j * step, 154 - ps[j] * 6, k > 0 ? '\uE262' : '\uE260', accidentalSize)}`;
            s += '</g>';
        }
        if (meter) {
            s += `<g font-weight='bold'>${text(meterX, 128, session.M, 27)}${text(meterX, 152, 4, 27)}</g>`;
        }
        return s + '</g>';
    }
    function tabStaff(right, B, meter) {
        const top = B + api.tabTop();
        let s = '<g class="tabStaff">';
        const base = top + 5 * api.stringGap;
        s += line(2, B - 48, 2, base, 'var(--score-symbol)', 4) + line(10, B - 48, 10, base);
        for (let i = 0; i < 6; i++)
            s += line(2, top + i * api.stringGap, right, top + i * api.stringGap, 'var(--staff-line)', 0.8);
        s += `<rect x="21" y="${top + 1}" width="${meter && api.tabMode() === 'tab' ? 50 : 26}" height="73" fill="var(--paper)"/>`;
        for (let i = 0; i < 3; i++) s += text(34, top + 22 + i * 24, 'TAB'[i], 26);
        if (meter && api.tabMode() === 'tab') s += text(57, top + 34, session.M, 22) + text(57, top + 57, 4, 22);
        return s + '</g>';
    }
    function barline(x, B) {
        if (api.tabMode() === 'chords') return line(x, B - 56, x, B + 82, 'var(--chord-divider)', 1);
        if (api.tabMode() !== 'both') return line(x, B - 48, x, B + api.staffGap(), 'var(--score-ink)', 1.6);
        return (
            line(x, B - 48, x, B, 'var(--score-ink)', 1.6) +
            line(x, B + api.tabTop(), x, B + api.staffGap(), 'var(--score-ink)', 1.6)
        );
    }
    function drawStaves(right, B, meter, showKey, ghost) {
        const inset = openingInset();
        const staves = staffContent(right - inset, B, meter, showKey, ghost);
        return inset ? `<g transform="translate(${inset} 0)">${staves}</g>` : staves;
    }
    function staffContent(right, B, meter, showKey, ghost) {
        if (api.tabMode() === 'chords') return '';
        if (api.tabMode() === 'tab') return tabStaff(right, B, meter);
        const left = api.tabMode() === 'both' ? 2 : 10 + braceSpacing();
        const row = (y, bass) => staff(left, right, y) + prefix(y, meter, showKey, ghost, bass);
        if (!api.grandStaff())
            return row(B, api.v('clef') === 'bass') + (api.tabMode() === 'both' ? tabStaff(right, B, false) : '');
        const brace = `<path transform='translate(0 ${B - 48})' fill='currentColor'
        d='M9 0 C-5 18 15 66 1 78 C15 90 -5 138 9 156 C-2 135 19 93 4 78 C19 63 -2 21 9 0Z'/>`;
        return (
            brace + line(left, B - 48, left, B + api.staffGap()) + row(B, false) + row(B + api.staffGap(), true)
        );
    }
    const pitchY = (e, B) => B + (api.lowerStaff(e) ? api.staffGap() : 0) - (e.p.d - api.bottom(e)) * 6;
    const slurPath = createSlurPath({ bottom: api.bottom, pitchY });
    const enlarged = (e) => api.c('largeHighlight') && api.isRed(e);
    const stemOffset = (down) => (down ? -6 : 6);
    function head(item, B, labelY, stem) {
        const { e, x } = item,
            y = pitchY(e, B),
            step = e.p.d - api.bottom(e);
        if (api.lowerStaff(e)) B += api.staffGap();
        const whole = e.d === 4,
            hollow = e.d >= 2;
        const down = stem ? stem.down : step >= 4;
        // Grow the head away from the fixed stem in every layout.
        const large = enlarged(e),
            scale = large ? 1.25 : 1;
        const sx = x + stemOffset(down);
        const headX = large && !whole ? sx - (down ? -8.54 : 8.54) : x;
        const tip = stem ? stem.y : y + (down ? 33 : -33);
        let s = `<g class='note${api.isRed(e) ? ' red' : ''}' data-note='${e.i}'><title>${api.name(e.p)}</title><rect x='${x - 12}' y='${y - 20}' width='24' height='40' fill='transparent'/>`;
        for (let j = -2; j >= step; j -= 2) s += line(x - 11, B - j * 6, x + 11, B - j * 6, 'currentColor', 1.3);
        for (let j = 10; j <= step; j += 2) s += line(x - 11, B - j * 6, x + 11, B - j * 6, 'currentColor', 1.3);
        if (e.accidental)
            s += glyph(
                x - 14,
                y,
                e.accidental === '\u266f' ? '\uE262' : e.accidental === '\u266d' ? '\uE260' : '\uE261',
                accidentalSize,
                'end'
            );
        s += `<ellipse class='${whole ? 'whole' : 'standard'}' cx='${headX}' cy='${y}' rx='${(whole ? 8.5 : 7) * scale}' ry='${4.7 * scale}' transform='rotate(${whole ? 0 : -17} ${headX} ${y})' fill='${hollow ? 'transparent' : 'currentColor'}' stroke='currentColor' stroke-width='${hollow ? 2 : 1}'/>`;
        if (!whole) {
            s += line(sx, y, sx, tip, 'currentColor', 1.6);
            if (!stem && e.d < 1) {
                const sign = down ? -1 : 1,
                    flags = e.d === 0.25 ? 2 : 1;
                for (let f = 0; f < flags; f++) {
                    const fy = tip + sign * f * 8;
                    s += `<path d='M${sx} ${fy} Q${sx + 16} ${fy + sign * 10} ${sx + 8} ${fy + sign * 23} Q${sx + 11} ${fy + sign * 13} ${sx} ${fy + sign * 8}Z' fill='currentColor'/>`;
                }
            }
        }
        if (e.tenuto) s += line(x - 5, y + (down ? -14 : 14), x + 5, y + (down ? -14 : 14), 'currentColor', 2);
        const labels = api.v('scoreLabels');
        if (labels !== 'none')
            s += text(x, labelY, labels === 'counts' ? rhythmCount(e) : api.name(e.p), 13, 'currentColor');
        return s + '</g>';
    }
    function mixedPatternHeight() {
        const style = api.v('mixStrum');
        if (!style || style === 'together') return 0;
        // Eight strokes fit across a diagram. Reserve the same space across
        // all systems, including melody-only bars and staggered diagram rows.
        const longest = Number(api.v('mixLength')) || session.M - (api.n('mixCount') - 1);
        return style === 'sixteenth' && longest > 2 ? 94 : 54;
    }
    function patternRow(e, style) {
        const steps = chordSteps(e, style);
        const columns = Math.min(8, steps.length);
        const width = Math.min(24, (e.mixed ? 120 : 144) / columns);
        const y = !e.mixed && api.v('scoreLabels') === 'names' ? 119 : 101;
        const markerWidth = Math.min(17, width - 1);
        return steps
            .map(({ at, action }, i) => {
                const x = ((i % columns) - (columns - 1) / 2) * width;
                const count = ['', 'e', '&amp;', 'a'][(at % 1) * 4] || e.local + at + 1;
                const icon =
                    action === 'D' || action === 'U'
                        ? `<path d="M0 -6V6 M-4 2L0 6L4 2" transform="translate(0 -6) scale(1 ${action === 'U' ? -1 : 1})"
                    fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
                        : text(0, 1, action === '-' ? '–' : action, 16, 'currentColor');
                return `<g class="patternStep" data-slot="${i}" transform="translate(${x} ${y + 40 * Math.floor(i / columns)})">
                <rect x="${-markerWidth / 2}" y="-15" width="${markerWidth}" height="36" rx="4"/>
                ${icon}
                ${text(0, 17, count, 12, 'currentColor')}</g>`;
            })
            .join('');
    }
    function chordDiagram({ e, x }, B, compactScale = 0) {
        const [frets, fingers] = chordLibrary[e.chord];
        const description = [...frets]
            .map(
                (fret, i) =>
                    'String ' +
                    (6 - i) +
                    ': ' +
                    (fret === 'x' ? 'mute' : fret === '0' ? 'open' : 'fret ' + fret + ', finger ' + fingers[i])
            )
            .join('. ');
        const scale = compactScale || (enlarged(e) ? 1.08 : 1);
        const hitRadius = compactScale ? 63 : 68;
        let s = `<g class="note chordDiagram${api.isRed(e) ? ' red' : ''}" data-note="${e.i}" transform="translate(${x} ${B}) scale(${scale})">
            <title>${e.chord}. ${description}</title><rect x="-${hitRadius}" y="${compactScale ? -37 : -72}" width="${2 * hitRadius}" height="${compactScale ? 123 : 171}" fill="transparent"/>`;
        if (!compactScale) s += text(0, -48, e.chord, 28, 'currentColor');
        for (let fret = 0; fret <= 4; fret++) {
            const y = -8 + fret * 21;
            s += line(-50, y, 50, y, 'var(--diagram-grid)', fret ? 1 : 4);
        }
        for (let i = 0; i < 6; i++) {
            const at = i * 20 - 50,
                fret = frets[i];
            s += line(at, -8, at, 76, 'var(--diagram-grid)', 1);
            if (fret === 'x') s += text(at, -19, '×', 19, 'currentColor');
            else if (fret === '0')
                s += `<circle cx="${at}" cy="-25" r="5" stroke="currentColor" stroke-width="1.8" fill="none"/>`;
            else {
                const y = -8 + (Number(fret) - 0.5) * 21;
                s +=
                    `<circle cx="${at}" cy="${y}" r="9" fill="currentColor"/>` +
                    text(at, y + 4.5, fingers[i], 13, 'var(--diagram-finger)');
            }
        }
        if (compactScale) {
            if (mixedPatternHeight()) s += patternRow(e, api.v('mixStrum'));
            return s + '</g>';
        }
        const style = api.v('chordStyle') || 'together';
        if (style !== 'together') s += patternRow(e, style);
        else if (api.v('scoreLabels') === 'counts')
            s += text(
                0,
                96,
                Array.from({ length: e.d }, (_, i) => e.local + i + 1).join('  '),
                14,
                'currentColor'
            );
        if (api.v('scoreLabels') === 'names')
            for (const p of e.pitches) {
                s += text(
                    70 - p.string * 20,
                    96,
                    'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[p.m % 12],
                    12,
                    'currentColor'
                );
            }
        return s + '</g>';
    }
    function chordStackSVG(e, x, B, labelY, diagramX, upper) {
        const mode = api.tabMode(),
            red = api.isRed(e) ? ' red' : '';
        const color = 'currentColor';
        const header = B - (e.piano ? 82 : mode === 'tab' ? 105 : 100);
        const diagramScale = diagramX === undefined ? 0.62 : 0.8;
        const diagrams = !e.piano && api.c('mixDiagrams');
        const patternHeight = diagrams ? mixedPatternHeight() * diagramScale : 0;
        // The diagram can shift or stagger. Keep its name on the note's beat.
        let s = '';
        if (diagrams) {
            const gap = diagramX === undefined ? 28 : 40;
            const diagramY = header - gap - 76 * diagramScale - patternHeight - (upper ? 104 + patternHeight : 0);
            s += chordDiagram({ e, x: diagramX ?? x }, diagramY, diagramScale);
            if (!upper && diagramX !== undefined && diagramX !== x)
                s += line(diagramX, header - 36, x, header - 21, 'var(--diagram-connector)');
        }
        s += `<g class="note chordSymbol${red}" data-note="${e.i}">${text(x, header, e.chord, 22, color)}</g>`;
        s += `<g class="note chordStack${red}" data-note="${e.i}"><title>${e.chord}</title>`;
        if (mode !== 'tab') {
            const base = e.bass && api.grandStaff() ? B + api.staffGap() : B;
            const yOf = (p) => base - (p.d - (e.bass ? 18 : 30)) * 6;
            const bottomY = yOf(e.pitches[0]),
                topY = yOf(e.pitches.at(-1));
            const hollow = e.d >= 2,
                whole = e.d === 4;
            for (let y = base + 12; y <= bottomY; y += 12) s += line(x - 12, y, x + 12, y, color, 1.3);
            for (let y = base - 60; y >= topY; y -= 12) s += line(x - 12, y, x + 12, y, color, 1.3);
            let last = Infinity,
                accidentalY = Infinity,
                column = 0;
            for (const p of e.pitches) {
                const y = yOf(p);
                const cx = last - y === 6 ? x + 12 : x;
                last = cx === x ? y : Infinity;
                if (p.accidental) {
                    column = accidentalY - y < 24 ? column + 1 : 0;
                    accidentalY = y;
                    s += glyph(
                        x - 11 - 10 * column,
                        y,
                        p.accidental === '♯' ? '\uE262' : p.accidental === '♭' ? '\uE260' : '\uE261',
                        accidentalSize,
                        'end'
                    );
                }
                s += `<ellipse cx="${cx}" cy="${y}" rx="${whole ? 8.5 : 7}" ry="4.7" transform="rotate(${whole ? 0 : -17} ${cx} ${y})" fill="${hollow ? 'transparent' : color}" stroke="currentColor" stroke-width="${hollow ? 2 : 1}"/>`;
                if (e.d === 3)
                    s += `<circle cx="${x + 16}" cy="${y - (p.d % 2 ? 0 : 6)}" r="2" fill="currentColor"/>`;
            }
            if (!whole && e.piano && (topY + bottomY) / 2 <= base - 24) {
                s += line(x - 6, topY, x - 6, bottomY + 33, color, 1.6);
            } else if (!whole) {
                const tip = topY - 33;
                s += line(x + 6, bottomY, x + 6, tip, color, 1.6);
                if (e.d < 1) s += glyph(x + 6, tip, e.d === 0.25 ? '\uE242' : '\uE240', 48, 'start');
            }
        }
        if (mode !== 'standard') {
            const top = B + api.tabTop();
            if (e.chord && !e.piano) {
                const [frets] = chordLibrary[e.chord];
                for (let i = 0; i < 6; i++) {
                    const y = top + (5 - i) * api.stringGap,
                        fret = frets[i];
                    s += `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="var(--paper)"/>` +
                        text(x, y + 5, fret === 'x' ? '×' : fret, 16, color);
                }
            } else for (const p of e.pitches) {
                const y = top + (p.string - 1) * api.stringGap;
                s += `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="var(--paper)"/>` + text(x, y + 5, p.fret, 16, color);
            }
            if (mode === 'tab') {
                s += glyph(x, top - 15, rhythmGlyphs[e.d === 3 ? 2 : e.d], 25);
                if (e.d === 3) s += `<circle cx="${x + 9}" cy="${top - 15}" r="1.7" fill="currentColor"/>`;
            }
        }
        if (api.v('scoreLabels') === 'counts') s += text(x, labelY, rhythmCount(e), 13, color);
        if (e.piano && api.v('scoreLabels') === 'names')
            s += text(x, labelY, e.pitches.map(api.name).join(' '), 13, color);
        return s + '</g>';
    }
    const rhythmGlyphs = { 4: '\uE1D2', 2: '\uE1D3', 1: '\uE1D5', 0.5: '\uE1D7', 0.25: '\uE1D9' };
    function drawBar(items, B, labelY) {
        if (items[0].e.piano && !items[0].e.mixed)
            return items.map(({ e, x }) => chordStackSVG(e, x, B, labelY)).join('');
        if (items.some((item) => item.e.mixed)) {
            // Keep beams, ties and slurs within each uninterrupted melody run.
            let s = '',
                start = 0;
            for (const [i, item] of items.entries()) {
                if (!item.e.mixed) continue;
                if (start < i) s += drawBar(items.slice(start, i), B, labelY);
                s += chordStackSVG(item.e, item.x, B, labelY, item.diagramX, item.upper);
                start = i + 1;
            }
            return start < items.length ? s + drawBar(items.slice(start), B, labelY) : s;
        }
        if (items[0].e.chord) return items.map((item) => chordDiagram(item, B)).join('');
        const mode = api.tabMode();
        if (mode === 'standard') return standardBar(items, B, labelY);
        const combined = mode === 'both';
        let s = combined ? standardBar(items, B, labelY) : '';
        const top = B + api.tabTop();
        for (const { e, x, tabSize = Infinity } of items) {
            const y = top + (e.rest ? 2 : e.p.string - 1) * api.stringGap;
            const title = e.rest
                ? 'Whole-bar rest'
                : api.name(e.p) + ', string ' + e.p.string + ', fret ' + e.p.fret;
            s += `<g class="${e.rest ? 'rest' : 'note'} tabNote${api.isRed(e) ? ' red' : ''}" data-note="${e.i}"><title>${title}</title>`;
            if (e.rest) {
                s += `<rect x="${x - 8}" y="${y}" width="16" height="6" fill="currentColor"/>`;
            } else {
                const size = Math.min(enlarged(e) ? 22 : 18, e.p.fret >= 10 ? tabSize : tabSize * 1.55);
                const width = e.p.fret >= 10 ? size * 1.35 : size * 0.85;
                s += `<rect x="${x - width / 2}" y="${y - 7}" width="${width}" height="14" fill="var(--paper)"/>`;
                s += text(x, y + size * 0.35, e.p.fret, size, 'currentColor');
                if (!combined) {
                    s += glyph(x, top - 15, rhythmGlyphs[e.d], 25);
                    if (e.tieTo) {
                        const next = items.find((item) => item.e.i === e.i + 1);
                        if (next)
                            s += `<path d="M${x + 5} ${y + 7} Q${(x + next.x) / 2} ${y + 17} ${next.x - 5} ${y + 7}" stroke="currentColor" fill="none"/>`;
                    }
                }
            }
            if (!combined && api.v('scoreLabels') === 'counts')
                s += text(x, labelY, rhythmCount(e), 13, 'currentColor');
            if (!combined && !e.rest && api.v('scoreLabels') === 'names')
                s += text(x, labelY, api.name(e.p), 13, 'currentColor');
            s += '</g>';
        }
        return s;
    }
    function standardBar(items, B, labelY) {
        const { e: first, x: center } = items[0];
        if (first.rest) {
            // A whole-bar rest hangs from the fourth staff line in every meter.
            const counts =
                api.v('scoreLabels') === 'counts'
                    ? text(center, labelY, rhythmCount(first), 13, 'currentColor')
                    : '';
            return `<g class='rest${api.isRed(first) ? ' red' : ''}' data-note='${first.i}'><title>Whole-bar rest (${session.M} beats)</title><rect x='${center - 8}' y='${B - 36}' width='16' height='6' fill='currentColor'/>${api.grandStaff() ? `<rect x='${center - 8}' y='${B + api.staffGap() - 36}' width='16' height='6' fill='currentColor'/>` : ''}${counts}</g>`;
        }
        let s = '',
            beams = '',
            stems = new Map();
        if (api.c('beams')) {
            for (let j = 0; j < items.length;) {
                if (items[j].e.d >= 1) {
                    j++;
                    continue;
                }
                const start = j,
                    b = Math.floor(items[j].e.local);
                while (
                    j < items.length &&
                    items[j].e.d < 1 &&
                    Math.floor(items[j].e.local) === b &&
                    api.bottom(items[j].e) === api.bottom(items[start].e)
                )
                    j++;
                const g = items.slice(start, j);
                if (g.length < 2) continue;
                const down = g.reduce((a, it) => a + it.e.p.d - api.bottom(it.e), 0) / g.length >= 4,
                    sign = down ? 1 : -1,
                    ys = g.map((it) => pitchY(it.e, B)),
                    x0 = g[0].x + (down ? -6 : 6),
                    x1 = g.at(-1).x + (down ? -6 : 6),
                    slope = Math.max(-0.22, Math.min(0.22, (ys.at(-1) - ys[0]) / (x1 - x0))),
                    raw = ys.map((y, k) => y - slope * (g[k].x - g[0].x)),
                    y0 = (down ? Math.max(...raw) : Math.min(...raw)) + sign * 34,
                    by = (x) => y0 + slope * (x - x0);
                const xs = g.map((it) => it.x + stemOffset(down));
                g.forEach((it, k) => stems.set(it.e.i, { down, y: by(xs[k]) }));
                beams += line(xs[0], by(xs[0]), xs.at(-1), by(xs.at(-1)), 'var(--beam)', 4.2);
                for (let k = 0; k < g.length; k++) {
                    if (g[k].e.d !== 0.25) continue;
                    const x = xs[k];
                    if (k + 1 < g.length && g[k + 1].e.d === 0.25) {
                        const X = xs[k + 1];
                        beams += line(x, by(x) - sign * 7, X, by(X) - sign * 7, 'var(--beam)', 4);
                    } else if (k === 0 || g[k - 1].e.d !== 0.25) {
                        const X = x + (k === g.length - 1 ? -1 : 1) * Math.min(11, (x1 - x0) / 3);
                        beams += line(x, by(x) - sign * 7, X, by(X) - sign * 7, 'var(--beam)', 4);
                    }
                }
            }
        }
        for (const it of items) s += head(it, B, labelY, stems.get(it.e.i));
        s += beams;
        for (let j = 0; j < items.length; j++) {
            const it = items[j],
                e = it.e,
                y = pitchY(e, B);
            if (e.tieTo && j + 1 < items.length) {
                const X = items[j + 1].x - 8,
                    x = it.x + 8,
                    side = (stems.get(e.i)?.down ?? e.p.d - api.bottom(e) >= 4) ? -1 : 1,
                    Y = y + side * 8;
                s += `<path d='M${x} ${Y} Q${(x + X) / 2} ${Y + side * 14} ${X} ${Y}' fill='none' stroke='var(--score-ink)' stroke-width='1.7'/>`;
            }
            if (e.slurEnd !== null) {
                const k = items.findIndex((q) => q.e.i === e.slurEnd);
                if (k > j) s += slurPath(items.slice(j, k + 1), B, stems);
            }
        }
        return s;
    }
    function metrics() {
        if (api.v('inst') === 'piano' && api.pianoChords()) return { B: 118, H: 166 + api.staffGap() };
        if (api.tabMode() === 'chords') {
            const pattern = api.v('chordStyle') !== 'together';
            const labels = api.v('scoreLabels');
            const extraRow =
                api.v('chordStyle') === 'sixteenth' && chordLength(api.v('chordDuration'), session.M) > 2 ? 40 : 0;
            return {
                B: 90,
                H: pattern ? (labels === 'names' ? 254 : 236) + extraRow : labels === 'none' ? 184 : 204,
            };
        }
        const [lo, hi] = api.v('range').split(',').map(Number);
        const mixed = api.v('guitarPractice') === 'mixed' && api.guitar();
        const diagrams = mixed && api.c('mixDiagrams');
        const scrollingDiagrams = diagrams && api.horizontalScrollMode() && api.v('spacing') === 'proportional';
        const stagger = scrollingDiagrams && api.staggerDiagrams(api.scrollWidth());
        const patternHeight = diagrams ? mixedPatternHeight() * (scrollingDiagrams ? 0.8 : 0.62) : 0;
        const diagramSpace = scrollingDiagrams ? 138 : 106;
        const extra =
            api.v('inst') === 'piano' && api.pianoMixed()
                ? 18
                : diagrams
                  ? diagramSpace + patternHeight + (stagger ? 104 + patternHeight : 0)
                  : mixed
                    ? 32
                    : 0;
        const B = Math.max(
            extra + (api.tabMode() === 'tab' ? 108 : 100),
            api.tabMode() === 'tab' ? 0 : 60 + (hi - api.bottom()) * 6
        );
        const below =
            api.tabMode() === 'standard'
                ? Math.max(52, ((api.grandStaff() ? 18 : api.bottom()) - (mixed ? Math.min(lo, 23) : lo)) * 6 + 36)
                : 32;
        const H = B + api.staffGap() + below + (api.v('scoreLabels') !== 'none' ? 18 : 0);
        return { B, H };
    }
    return { line, text, prefixWidth, barline, drawStaves, pitchY, drawBar, metrics };
}
