import { chordSteps } from '../music/theory.mjs?v=1.36.10';

// The audio context is unlocked by user interaction, often after this module is initialized.
// Read it from the live session so voices always use the current context.
export function createAudio(session, api) {
    function audioSlur(note) {
        if (note?.p?.string) return false; // Re-pluck each guitar note except tied continuations.
        if (!note?.legato || api.v('inst') === 'piano') return false;
        const sampled = api.v('source') === 'sample' && session.sampleBank.has(sampleInstrument());
        return sampled || api.v('tone') !== 'piano';
    }
    function held(e) {
        let last = e;
        while (last.tieTo) last = api.eventAt(last.i + 1);
        return last.b - e.b + last.d * (audioSlur(last) ? 1 : last.tenuto ? 0.995 : 0.92);
    }
    const sampleInstrument = () =>
        ({ euphonium: 'trombone', alto: 'sax', tenor: 'sax', custom: 'flute' })[api.v('inst')] || api.v('inst');
    const unavailableSamples = new Set();
    const pendingSamples = new Map();
    async function loadSamples() {
        if (!session.ctx) return;
        const key = sampleInstrument();
        if (session.sampleBank.has(key)) return;
        if (!pendingSamples.has(key)) {
            pendingSamples.set(
                key,
                fetchSampleBank(key).finally(() => pendingSamples.delete(key))
            );
        }
        return pendingSamples.get(key);
    }
    async function fetchSampleBank(key) {
        try {
            if (!session.sampleManifest) {
                const response = await fetch('./samples/manifest.json');
                if (!response.ok) throw Error('Sample list unavailable');
                session.sampleManifest = await response.json();
            }
            const entries = await Promise.all(
                session.sampleManifest[key].map(async (item) => {
                    const response = await fetch('./samples/' + item.file);
                    if (!response.ok) throw Error('Sample unavailable');
                    return {
                        midi: item.midi,
                        buffer: await session.ctx.decodeAudioData(await response.arrayBuffer()),
                    };
                })
            );
            session.sampleBank.set(key, entries);
            unavailableSamples.delete(key);
        } catch {
            unavailableSamples.add(key);
        }
        if (sampleInstrument() === key) api.updateHeading();
    }
    function soundingMidi(e) {
        const concert = e.piano || (api.v('inst') === 'piano' && api.v('pianoPractice') === 'mixed');
        return e.p.m + (concert ? 0 : api.n('trans'));
    }
    function sampledSound(e, delay, remaining, playback, startTime, strings) {
        const entries = session.sampleBank.get(sampleInstrument());
        if (!entries || !e || e.rest || !api.n('vol')) return false;
        const midi = soundingMidi(e),
            item = entries.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a));
        const t = startTime ?? session.ctx.currentTime + Math.max(0.004, delay),
            dur = Math.max(0.025, remaining === null ? held(e) * session.beat : remaining);
        // Only Play along connects notes. A tap always starts a fresh attack.
        const incoming = playback && remaining === null && audioSlur(session.events[e.i - 1]);
        const outgoing = playback && audioSlur(e) && session.events[e.i + 1];
        const fade = Math.min(0.055, e.d * session.beat * 0.35);
        const overlap = outgoing ? Math.min(0.055, session.events[e.i + 1].d * session.beat * 0.35) : 0;
        const source = session.ctx.createBufferSource(),
            gain = session.ctx.createGain();
        source.buffer = item.buffer;
        source.playbackRate.value = 2 ** ((midi - item.midi) / 12);
        source.connect(gain);
        gain.connect(session.ctx.destination);
        const level = Math.max(0.0002, ((api.n('vol') / 100) * 0.75) / Math.sqrt(strings));
        // Enter the sustained part of the sample rather than repeating the tongued attack.
        const skip = incoming ? Math.min(0.12, item.buffer.duration * 0.2) : 0;
        const naturalEnd = t + (item.buffer.duration - skip) / source.playbackRate.value - 0.02;
        const sustainPedal = api.v('inst') === 'piano' && api.v('pianoPedal') === 'sustain';
        const boundary = t + (outgoing && remaining === null ? e.d * session.beat : dur);
        const end = Math.min(sustainPedal ? naturalEnd : boundary + overlap, naturalEnd);
        const attackEnd = t + Math.min(incoming ? fade : e.p.string ? 0.004 : 0.025, (end - t) * 0.45);
        const releaseStart =
            outgoing && !sustainPedal
                ? Math.max(attackEnd, end - overlap)
                : Math.max(attackEnd, end - (e.tenuto ? Math.min(0.04, dur * 0.1) : Math.max(0.06, dur * 0.2)));
        gain.gain.setValueAtTime(0, t);
        // Approximate an equal-power crossfade to reduce the dip between different pitches.
        if (incoming && !sustainPedal)
            gain.gain.linearRampToValueAtTime(level * Math.SQRT1_2, (t + attackEnd) / 2);
        gain.gain.linearRampToValueAtTime(level, attackEnd);
        gain.gain.setValueAtTime(level, releaseStart);
        if (outgoing && !sustainPedal)
            gain.gain.linearRampToValueAtTime(level * Math.SQRT1_2, (releaseStart + end) / 2);
        gain.gain.linearRampToValueAtTime(0, end);
        session.voices.add(source);
        source.onended = () => {
            session.voices.delete(source);
            source.disconnect();
            gain.disconnect();
        };
        source.start(t, skip);
        source.stop(end + 0.005);
        return true;
    }
    function playPattern(e, style, start, elapsed) {
        const steps = chordSteps(e, style);
        for (const [index, step] of steps.entries()) {
            const offset = step.at * session.beat - elapsed;
            if (offset < -0.025 || !step.pitches.length) continue;
            const up = step.action === 'U',
                picking = step.pitches.length === 1;
            const spread = Math.min(up ? 0.028 : 0.045, session.beat * 0.12);
            const onset = start + Math.max(0, offset);
            for (const [order, p] of step.pitches.entries()) {
                const sweep = picking ? 0 : (spread * order) / (step.pitches.length - 1);
                // Let picked notes ring until the string is used again or the chord changes.
                const next = steps.find((s, i) => i > index && s.pitches.some((q) => q.string === p.string));
                const length = ((next?.at ?? e.d) - step.at) * session.beat - sweep;
                const balance = picking ? 1.6 : step.pitches.length * (up ? 1.6 : 1);
                sound({ p, d: e.d }, false, 0, false, length * 0.96, false, onset + sweep, balance);
            }
        }
    }
    /**
     * Schedule an event or metronome click. Delay, remaining duration and start time are in seconds.
     * Playback follows slurs, accent changes the click and strings scales chord volume. Returns success.
     */
    function sound(
        e,
        click = false,
        delay = 0,
        accent = false,
        remaining = null,
        playback = false,
        startTime = null,
        strings = 1
    ) {
        if (!session.ctx || session.ctx.state !== 'running' || !api.n('vol') || (!click && (!e || e.rest)))
            return false;
        if (!click && e.pitches) return soundChord(e, delay, remaining, playback);
        if (
            !click &&
            api.v('source') === 'sample' &&
            sampledSound(e, delay, remaining, playback, startTime, strings)
        )
            return true;
        const t = startTime ?? session.ctx.currentTime + Math.max(0.004, delay);
        const hz = click ? (accent ? 1600 : 1000) : noteFrequency(e);
        const level = (api.n('vol') / 100) * (click ? (accent ? 0.16 : 0.08) : 0.19 / Math.sqrt(strings));
        const voice = synthVoice(!click && e.p.string, click);
        const phrase = synthPhrase(e, t, remaining, playback, click);
        const envelope = synthEnvelope(e, t, level, voice, phrase);
        scheduleHarmonics(t, hz, voice, phrase, envelope);
        return true;
    }

    function soundChord(e, delay, remaining, playback) {
        const start = session.ctx.currentTime + Math.max(0.004, delay);
        const style = e.piano ? 'together' : api.v(e.mixed ? 'mixStrum' : 'chordStyle') || 'together';
        if (style !== 'together') {
            const elapsed = playback && remaining !== null ? held(e) * session.beat - remaining : 0;
            playPattern(e, style, start, elapsed);
            return true;
        }
        for (const p of e.pitches) {
            sound({ ...e, pitches: null, p }, false, delay, false, remaining, playback, start, e.pitches.length);
        }
        return true;
    }

    function noteFrequency(note) {
        return 440 * 2 ** ((soundingMidi(note) - 69) / 12);
    }

    function synthVoice(pluck, click) {
        // Relative partial strengths and decay times for steel, nylon and clean pickup tones.
        const profile =
            pluck &&
            {
                acoustic: { decay: 1.1, partials: [1, 0.62, 0.38, 0.19, 0.08, 0.13, 0.08, 0.04] },
                classical: { decay: 0.85, partials: [1, 0.37, 0.16, 0.09, 0.035] },
                electric: { decay: 1.9, partials: [1, 0.25, 0.5, 0.18, 0.12, 0.03] },
            }[api.v('inst')];
        const kind = api.v('tone'),
            hs = profile
                ? profile.partials
                : click || kind === 'pure'
                  ? [1]
                  : kind === 'flute'
                    ? [1, 0.14, 0.05]
                    : kind === 'brass'
                      ? [1, 0.52, 0.32, 0.17, 0.1]
                      : [1, 0.35, 0.16, 0.08];
        return { profile, kind, partials: hs };
    }

    /** Call once per phrase. The scheduler must skip pitches already queued as part of the same slur. */
    function synthPhrase(e, t, remaining, playback, click) {
        const changes = [];
        let last = e,
            elapsed = 0;
        while (playback && audioSlur(last) && session.events[last.i + 1]) {
            elapsed += last === e && remaining !== null ? remaining : last.d * session.beat;
            // Consume each extra pitch once, including when resuming within a slur.
            advanceAudio();
            last = session.events[last.i + 1];
            changes.push({ at: t + elapsed, hz: noteFrequency(last) });
        }
        const finalDuration = click
            ? 0.045
            : changes.length
              ? held(last) * session.beat
              : (remaining ?? held(e) * session.beat);
        const dur = Math.max(0.025, elapsed + finalDuration);
        return { changes, elapsed, dur };
    }

    function synthEnvelope(e, t, level, { profile, kind }, { changes, elapsed, dur }) {
        const env = session.ctx.createGain();
        const release = changes.length
            ? dur - Math.min(0.045, (dur - elapsed) * 0.2)
            : dur * (e?.tenuto ? 0.95 : 0.85);
        const sustain = profile
            ? Math.exp(-release / profile.decay)
            : kind === 'piano' && !changes.length
              ? 0.25
              : 0.8;
        env.connect(session.ctx.destination);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(
            Math.max(0.0002, level),
            t + Math.min(profile ? 0.003 : 0.008, dur * 0.2)
        );
        env.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * sustain), t + release);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        return env;
    }

    function scheduleHarmonics(t, hz, { profile, partials: hs }, { changes, dur }, env) {
        const sum = hs.reduce((a, b) => a + b, 0);
        let left = hs.length;
        hs.forEach((a, j) => {
            const o = session.ctx.createOscillator(),
                g = session.ctx.createGain();
            o.frequency.value = hz * (j + 1);
            for (const change of changes) o.frequency.setValueAtTime(change.hz * (j + 1), change.at);
            g.gain.value = a / sum;
            if (profile && j) {
                g.gain.setValueAtTime(a / sum, t);
                g.gain.exponentialRampToValueAtTime(0.0001, t + (6 * profile.decay) / j);
            }
            o.connect(g);
            g.connect(env);
            session.voices.add(o);
            o.onended = () => {
                session.voices.delete(o);
                o.disconnect();
                g.disconnect();
                if (--left === 0) env.disconnect();
            };
            o.start(t);
            o.stop(t + dur + 0.005);
        });
    }
    function playAlong(e, delay, remaining = null) {
        sound(e, false, delay, false, remaining, true);
    }
    function advanceAudio() {
        session.nextAudio++;
        if (session.loop && session.nextAudio > session.loop.lastNote) {
            session.nextAudio = session.loop.firstNote;
            session.audioShift += api.loopLength();
        }
    }
    return { held, sampleInstrument, unavailableSamples, loadSamples, sound, playAlong, advanceAudio };
}
