// All score positions, including nextBeat, are in beats. Only the audio clock and its lookahead use seconds.
export function createScheduler(session, { clock, offset, eventAt, v, c, sound, playAlong, advanceAudio, held }) {
    function schedule() {
        if (session.countIn) {
            const now = clock();
            while (session.countIn.next < session.M) {
                const delay = session.countIn.start + session.countIn.next * session.beat - now;
                if (delay > 0.12) break;
                if (session.countIn.sound && delay >= -0.1) sound(null, true, delay, session.countIn.next === 0);
                session.countIn.next++;
            }
            return;
        }
        if (!session.running) return;
        const now = clock(),
            horizon = now + 0.12;
        if (v('audio') === 'along') {
            for (let guard = 0; guard < 128; guard++) {
                if (session.loadedSection && !session.loop && session.nextAudio >= session.events.length) break;
                const e = eventAt(session.nextAudio);
                const at = session.anchor + (e.b + session.audioShift) * session.beat + offset();
                if (at > horizon) break;
                if (!e.rest && !e.tieFrom && at >= now - 0.1) playAlong(e, at - now);
                advanceAudio();
            }
        }
        let bt = session.anchor + session.nextBeat * session.beat + offset(),
            guard = 0;
        while (bt <= horizon && guard++ < 128) {
            if (
                session.loadedSection &&
                !session.loop &&
                session.nextBeat >= session.loadedSection.bars.length * session.M
            )
                break;
            if (c('metro') && bt >= now - 0.1)
                sound(null, true, bt - now, c('accent') && session.nextBeat % session.M === 0);
            bt = session.anchor + ++session.nextBeat * session.beat + offset();
        }
    }
    function requeue() {
        const threshold = session.pos - offset() / session.beat;
        const first = session.loop ? session.loop.firstNote : 0;
        session.nextAudio = Math.max(first, session.active - 32);
        session.audioShift = 0;
        let previous = null,
            previousShift = 0;
        while (true) {
            const next = eventAt(session.nextAudio);
            if (!next || next.b + session.audioShift >= threshold - 0.00001) break;
            previous = next;
            previousShift = session.audioShift;
            advanceAudio();
        }
        session.nextBeat = Math.ceil(session.pos - offset() / session.beat - 0.00001);
        if (v('audio') === 'along' && previous) {
            while (previous.tieFrom && previous.i > first) previous = eventAt(previous.i - 1);
            const rem = (previous.b + previousShift + held(previous) - threshold) * session.beat;
            if (!previous.rest && rem > 0.025) playAlong(previous, 0, rem);
        }
        schedule();
    }
    return { schedule, requeue };
}
