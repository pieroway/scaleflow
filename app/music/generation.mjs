import {
    guitarNames,
    chordPitches,
    triads,
    semi,
    midi,
    letters,
    sym,
    positionsFor,
    keyAcc,
    accidentalFor,
    scaleRoot,
    inScale,
    fretCeiling,
    chordLength,
    chordSet,
    pianoSet,
} from './theory.mjs?v=1.36.10';

/** Shared by generated and restored scores. Append each returned chord to events before requesting the next. */
export function createChordBuilder({ inst, practice, clef, key, ghostKey, meter: M }, events) {
    const mixed = practice === 'mixed';
    function pianoEvent(symbol, measure, local, d, accidentals) {
        const { root, pc, quality } = triads.find((t) => t.symbol === symbol);
        const bass = clef === 'bass' || (clef === 'grand' && pc >= 7);
        const octave = bass ? (pc >= 7 ? 2 : 3) : 4;
        const first = octave * 7 + letters.indexOf(root[0]);
        // Spell the third and fifth by letter, including flats in minor triads.
        const pitches = [0, quality === 'minor' ? 3 : 4, 7].map((interval, i) => {
            const d = first + i * 2,
                m = (octave + 1) * 12 + pc + interval;
            const a = m - midi(d);
            if (mixed) return { d, m, a, accidental: accidentalFor(d, a, accidentals, key, ghostKey) };
            const before = accidentals.get(d) ?? 0;
            accidentals.set(d, a);
            return { d, m, a, accidental: before === a ? '' : sym(a) };
        });
        return {
            i: events.length,
            chord: symbol,
            piano: true,
            mixed: mixed,
            bass,
            pitches,
            d,
            b: measure * M + local,
            local,
            measure,
            slurEnd: null,
        };
    }
    function chordEvent(chord, measure, local, d) {
        return {
            i: events.length,
            chord,
            pitches: chordPitches(chord),
            d,
            b: measure * M + local,
            local,
            measure,
            slurEnd: null,
        };
    }
    function mixedChord(symbol, measure, local, d, accidentals) {
        const e = chordEvent(symbol, measure, local, d);
        e.mixed = true;
        for (const p of e.pitches) {
            // Open chord shapes use sharps except for the minor seventh of C7.
            const pc = p.m % 12;
            p.a = semi.includes(pc) ? 0 : symbol === 'C7' ? -1 : 1;
            p.d = (Math.floor(p.m / 12) - 1) * 7 + semi.indexOf(pc - p.a);
            p.accidental = accidentalFor(p.d, p.a, accidentals, key, ghostKey);
        }
        return e;
    }
    return inst === 'piano' ? pianoEvent : mixed ? mixedChord : chordEvent;
}

function createChordSequence(settings, rand) {
    const { inst } = settings;
    const set =
        inst === 'piano'
            ? pianoSet(settings.chordChoice).map((t) => t.symbol)
            : chordSet(
                  settings.chordChoice,
                  settings.chordKey,
                  settings.chordLevel,
                  settings.progression,
                  settings.customChords
              );
    const chordQueue = [];
    return function nextChord(index, previous) {
        const choice = settings.chordChoice;

        if (choice === 'progression' || settings.chordOrder !== 'random' || set.length === 1)
            return set[index % set.length];
        if (!chordQueue.length) {
            chordQueue.push(...set);
            for (let i = chordQueue.length - 1; i > 0; i--) {
                const j = rand(i + 1);
                [chordQueue[i], chordQueue[j]] = [chordQueue[j], chordQueue[i]];
            }
            const last = chordQueue.length - 1;
            if (chordQueue[last] === previous)
                [chordQueue[0], chordQueue[last]] = [chordQueue[last], chordQueue[0]];
        }
        return chordQueue.pop();
    };
}

// Scrolling may generate ahead of the playhead. Keep pattern and position cursors local to each exercise.
function createPitchPattern(settings, rand, random) {
    const { inst, practice } = settings;
    const guitar = Object.hasOwn(guitarNames, inst);
    const pentatonic =
        guitar &&
        practice !== 'chords' &&
        settings.key !== 'Chromatic' &&
        ['major', 'minor'].includes(settings.guitarScale);
    const highestFret = fretCeiling(Number(settings.minFret), Number(settings.maxFret), settings.fingering);
    const pool = [];
    let idx, dir, steps, limit;
    const positionCursor = new Map();
    function nextPosition(written) {
        const positions = positionsFor(written, Number(settings.minFret), highestFret);
        if (settings.fingering !== 'full') return positions[0];
        // Vary the first pass, then cover every position before repeating one.
        const index = positionCursor.get(written) ?? rand(positions.length);
        positionCursor.set(written, (index + 1) % positions.length);
        return positions[index];
    }
    function buildPool() {
        // Include written B6 (high E, fret 19) and its C-flat spelling.
        const [lo, hi] = guitar ? [22, 49] : settings.range.split(',').map(Number);
        const min = Number(settings.minFret),
            max = highestFret;
        function add(d, a) {
            if (!guitar || positionsFor(midi(d) + a, min, max).length) pool.push({ d, a });
        }
        for (let d = lo; d <= hi; d++) {
            if (inScale(d, settings.key, pentatonic ? settings.guitarScale : null))
                add(d, keyAcc(d, settings.key));
            if (settings.key === 'Chromatic' && d < hi && [0, 1, 3, 4, 5].includes(d % 7)) add(d, 1);
        }
        if (guitar) {
            // A single fret can have no pitches in the selected key.
            if (!pool.length)
                for (let d = lo; d <= hi; d++) {
                    add(d, 0);
                    if ([0, 1, 3, 4, 5].includes(d % 7)) add(d, 1);
                }
        }
    }
    function nextPitch() {
        const k = pool.length;
        if (k < 2) return pool[0];
        if (settings.pattern === 'random') {
            let j = rand(k - 1);
            if (j >= idx) j++;
            idx = j;
        } else if (settings.pattern === 'up') idx = (idx + 1) % k;
        else if (settings.pattern === 'down') idx = (idx + k - 1) % k;
        else {
            if (idx === k - 1) {
                dir = -1;
                steps = 0;
            } else if (idx === 0) {
                dir = 1;
                steps = 0;
            } else if (settings.pattern === 'walk' && steps >= limit) {
                dir = -dir;
                steps = 0;
                limit = 2 + rand(6);
            }
            idx += dir;
            steps++;
        }
        return pool[idx];
    }
    function initializePitchPattern() {
        idx = settings.pattern === 'down' ? pool.length - 1 : 0;
        if (pentatonic && ['up', 'down', 'scale'].includes(settings.pattern)) {
            const tonic = (p) => letters[p.d % 7] === scaleRoot(settings.key, settings.guitarScale)[0];
            const start = settings.pattern === 'down' ? pool.findLastIndex(tonic) : pool.findIndex(tonic);
            if (start >= 0) idx = start;
        }
        dir = settings.pattern === 'down' ? -1 : 1;
        steps = 0;
        limit = 2 + rand(6);
    }
    function melodyPitch(p, tie) {
        let a = p.a;
        if (
            !tie &&
            settings.key !== 'Chromatic' &&
            settings.accidentals &&
            random() < Number(settings.chance) / 100
        )
            a = a ? 0 : random() < 0.5 ? 1 : -1;
        if (guitar && a !== p.a && !positionsFor(midi(p.d) + a, Number(settings.minFret), highestFret).length)
            a = p.a;
        return { d: p.d, a, m: midi(p.d) + a };
    }

    /** Repeated sixteenths can extend the preceding event. Callers still advance by the requested duration. */
    buildPool();
    initializePitchPattern();
    return { pool, first: pool[idx], nextPitch, nextPosition, melodyPitch };
}

function createRhythmPlan(settings, rand) {
    const { meter: M, durations: durs } = settings;
    function chooseDuration(b, end) {
        const allowed = durs.filter((d) => d <= end - b && (d >= 1 ? b % 1 === 0 : b % d === 0));
        return allowed.length ? allowed[rand(allowed.length)] : [2, 1, 0.5, 0.25].find((d) => d <= end - b);
    }
    function mixedPlan(number) {
        const rate = Number(settings.mixFrequency);
        if (Math.floor(((number + 1) * rate) / 100) === Math.floor((number * rate) / 100)) return null;
        const placement = settings.mixPlacement;
        const count = Number(settings.mixCount) || 1;
        function pickSlots(length) {
            const available = Array.from({ length }, (_, i) => i);
            if (placement === 'start') return available.slice(0, count);
            if (placement === 'end') return available.slice(-count);
            return Array.from({ length: count }, () => available.splice(rand(available.length), 1)[0]).sort(
                (a, b) => a - b
            );
        }
        const slots = [];
        if (settings.mixLength === 'rhythm') {
            // Reserve whole beats for changes. Subdivide unselected beats for the melody.
            const shortest = Math.max(1, Math.min(...durs));
            const groups = [];
            for (let b = 0; b < M;) {
                const reserve = Math.max(0, count - groups.length - 1) * shortest;
                const d = Math.max(1, chooseDuration(b, M - reserve));
                groups.push({ b, d });
                b += d;
            }
            const chosen = pickSlots(groups.length);
            for (const [i, group] of groups.entries()) {
                if (chosen.includes(i)) slots.push({ ...group, chord: true });
                else
                    for (let b = group.b; b < group.b + group.d;) {
                        const d = chooseDuration(b, group.b + group.d);
                        slots.push({ b, d });
                        b += d;
                    }
            }
        } else {
            const length = settings.mixLength === 'bar' ? M : Number(settings.mixLength);
            // Choose distinct beats, then expand each chord to its requested length.
            const starts = pickSlots(M - count * (length - 1)).map((start, i) => start + i * (length - 1));
            for (let b = 0; b < M;) {
                const chord = starts.includes(b);
                const d = chord ? length : chooseDuration(b, starts.find((start) => start > b) ?? M);
                slots.push({ b, d, chord });
                b += d;
            }
        }
        return slots;
    }
    return { chooseDuration, mixedPlan };
}

function addSlurs(notes, clef, random) {
    for (let j = 0; j < notes.length - 1; j++) {
        if (random() > 0.32) continue;
        let k = j + 1;
        while (
            k < Math.min(notes.length, j + 3) &&
            notes[j].p &&
            notes[k].p &&
            (clef !== 'grand' || notes[k].p.d < 28 === notes[j].p.d < 28) &&
            !notes[k].tieFrom &&
            !notes[k].tieTo &&
            !notes[k - 1].tieFrom &&
            !notes[k - 1].tieTo &&
            notes[k].p.m !== notes[k - 1].p.m
        )
            k++;
        if (k - j >= 2) {
            notes[j].slurEnd = notes[k - 1].i;
            for (let q = j; q < k - 1; q++) notes[q].legato = true;
            j = k - 1;
        }
    }
}

/**
 * One generator per exercise. Each nextBar() appends the same note objects to events that it returns
 * in the bar. Pass a seeded random source for repeatable runs. Layout may request a whole-bar hold
 * without the generator needing to know the viewport or the current display mode.
 */
export function createGenerator(options, { random = Math.random, needsScrollHold = () => false } = {}) {
    const settings = {
        ...options,
        durations: [...options.durations],
        customChords: [...(options.customChords ?? [])],
    };
    const { meter: M, durations: durs, inst, practice } = settings;
    const guitar = Object.hasOwn(guitarNames, inst);
    const mixed = practice === 'mixed';
    const events = [];
    let generated = 0;
    const makeChord = createChordBuilder(settings, events);
    const rand = (k) => Math.floor(random() * k);
    const { pool, first, nextPitch, nextPosition, melodyPitch } = createPitchPattern(settings, rand, random);
    const { chooseDuration, mixedPlan } = createRhythmPlan(settings, rand);
    const nextChord = createChordSequence(settings, rand);
    let mixedChordIndex = 0,
        lastMixedChord = null,
        melodyStarted = false;
    function makeChordNotes(number) {
        const acc = new Map();
        const notes = [],
            duration = chordLength(settings.chordDuration, M);
        for (let local = 0; local < M; local += duration) {
            const event = makeChord(
                nextChord(events.length, events.at(-1)?.chord),
                number,
                local,
                Math.min(duration, M - local),
                acc
            );
            events.push(event);
            notes.push(event);
        }
        return notes;
    }

    function makeMelodyNotes(number) {
        const notes = [],
            acc = new Map();
        const plan = mixed ? mixedPlan(number) : null;
        // Start with a pitch. A rest occupies the whole measure without advancing the pitch pattern.
        const hold = !plan && needsScrollHold(number);
        const restChance = Number(settings.restChance);
        const requireRest = hold && !(M === 4 && durs.includes(4));
        if (!plan && number > 0 && restChance && (requireRest || random() < restChance / 100)) {
            const rest = { i: events.length, rest: true, d: M, b: number * M, local: 0, measure: number };
            events.push(rest);
            return [rest];
        }
        let b = 0;
        while (b < M) {
            const slot = plan?.find((item) => item.b === b);
            if (slot?.chord) {
                lastMixedChord = nextChord(mixedChordIndex++, lastMixedChord);
                const chord = makeChord(lastMixedChord, number, b, slot.d, acc);
                notes.push(chord);
                events.push(chord);
                b += slot.d;
                continue;
            }
            const d = hold ? M : (slot?.d ?? chooseDuration(b, M));
            appendMelodyNote(number, b, d, notes, acc);
            b += d;
        }
        if (settings.slurs) addSlurs(notes, settings.clef, random);
        return notes;
    }

    function appendMelodyNote(number, b, d, notes, acc) {
        const i = events.length;
        const prev = notes.at(-1);
        const tie = !!(
            settings.ties &&
            prev?.p &&
            !prev.tieFrom &&
            prev.d !== 0.25 &&
            d !== 0.25 &&
            random() < 0.18
        );
        const p = tie ? prev.p : i === 0 || (mixed && !melodyStarted) ? first : nextPitch();
        melodyStarted = true;
        const pitch = melodyPitch(p, tie);
        if (prev?.p && prev.d === 0.25 && d === 0.25 && prev.p.m === pitch.m) {
            prev.d = 0.5;
            prev.tieTo = false;
            acc.set(pitch.d, pitch.a);
            return;
        }
        if (guitar) Object.assign(pitch, tie ? prev.p : nextPosition(pitch.m));
        const e = {
            i,
            p: pitch,
            d,
            b: number * M + b,
            local: b,
            measure: number,
            accidental: accidentalFor(pitch.d, pitch.a, acc, settings.key, settings.ghostKey),
            tieFrom: tie,
            tieTo: false,
            slurEnd: null,
            legato: false,
            tenuto: !tie && settings.tenuto && random() < 0.25,
        };
        if (tie) {
            prev.tieTo = true;
            prev.tenuto = false;
        }
        notes.push(e);
        events.push(e);
    }

    function nextBar() {
        const number = generated++;
        const notes = practice === 'chords' ? makeChordNotes(number) : makeMelodyNotes(number);
        return { number, notes };
    }
    return { nextBar, events, pool };
}
