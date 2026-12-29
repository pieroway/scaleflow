import { patternSlots } from '../music/theory.mjs?v=1.36.10';

/** Score positions use beats. The audio clock and sync offset use seconds. */
export function createTimeline({ session, n }) {
    return {
        loopStart: () => (session.loop ? session.loop.first * session.M : 0),
        loopLength: () => (session.loop.end - session.loop.first) * session.M,
        measure: () => Math.max(session.loop?.first ?? 0, Math.floor(session.pos / session.M)),
        clock: () => (session.ac && session.ctx ? session.ctx.currentTime : performance.now() / 1000),
        offset: () => n('sync') / 1000,
    };
}

export function createPlaybackActions(api) {
    const { $, session, v, n, c, verticalMode, measure, barAt, eventAt } = api;
    async function enableAudio() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) throw Error();
            if (!session.ctx || session.ctx.state === 'closed') session.ctx = new AC();
            if (session.ctx.state !== 'running') await session.ctx.resume();
            if (v('source') === 'sample') await api.loadSamples();
            return session.ctx.state === 'running';
        } catch {
            return false;
        }
    }
    function stopSounds() {
        for (const o of session.voices) {
            try {
                o.stop();
            } catch {
                /* Continue stopping the remaining voices if one fails. */
            }
        }
        session.voices.clear();
        session.manual.clear();
    }
    function changeTempo(value) {
        const slider = $('tempo');
        const bpm = Math.max(Number(slider.min), Math.min(Number(slider.max), Math.round(Number(value) / 5) * 5));
        if (!Number.isFinite(bpm)) return;
        slider.value = bpm;
        $('bpm').textContent = bpm + ' BPM';
        api.setBeatDuration(60 / bpm);
        api.updateStatus();
        api.draw(true);
        api.savePreferences();
    }
    function setVerticalCurrentBar(barNumber) {
        const note = barAt(barNumber).notes[0];
        if (!note) return;
        session.verticalResumeBar = barNumber;
        api.seekToNote(note);
        session.smartFollow = null;
        session.verticalFollowStart = null;
        session.verticalFollowTop = 0;
        session.verticalShuffleTarget = null;
        session.verticalSelectedBar = null;
        api.updateStatus();
        api.draw(true);
    }

    function seekVerticalToBar(barNumber, force = false) {
        if (session.loadedSection && barNumber >= session.loadedSection.bars.length) return;
        const note = barAt(barNumber).notes[0];
        if (
            !note ||
            (!force && measure() === barNumber) ||
            (force && Math.abs(session.pos - barNumber * session.M) < 0.001)
        )
            return;
        const resume = session.running;
        if (resume) api.pause();
        else api.halt();
        if (session.repeatEnabled && !session.loadedSection) api.setRepeatMode(false);
        api.seekToNote(note);
        if (resume) api.resumeFromPosition();
        api.updateStatus();
        api.draw(true);
    }

    function onPositionChange() {
        api.updateStatus();
        api.draw(true);
    }

    // Follow before drawing so the right systems are mounted. Visibility checks need the new SVG dimensions.
    function onFrame() {
        api.followVerticalPlayback();
        api.updateStatus();
        api.draw();
        if (verticalMode()) api.keepPlaybackVisible();
    }
    async function previewEvent(i) {
        const e = eventAt(i),
            g = session.version;
        if (session.countIn || !e || e.rest || v('audio') === 'silent') return;
        if (!(await enableAudio()) || g !== session.version || session.countIn) return;
        const pattern = e.chord && !e.piano && v(e.mixed ? 'mixStrum' : 'chordStyle') !== 'together';
        if (pattern && !session.running) stopSounds();
        const seconds = session.beat,
            dur = pattern ? e.d * seconds : Math.min(1.5, e.d * seconds * 0.92);
        if (!api.sound(e, false, 0, false, dur)) return;
        const start = performance.now(),
            until = start + dur * 1000;
        session.manual.set(i, until);
        api.draw(true);
        if (pattern && (!e.mixed || c('mixDiagrams')) && !session.running) {
            const subdivisions = patternSlots(v(e.mixed ? 'mixStrum' : 'chordStyle'));
            for (let slot = 0; slot < e.d * subdivisions; slot++) {
                setTimeout(
                    () => {
                        if (session.manual.get(i) === until && !session.running)
                            api.highlightPattern(i, slot / subdivisions);
                    },
                    (slot * seconds * 1000) / subdivisions
                );
            }
        }
        setTimeout(
            () => {
                if (g !== session.version || session.manual.get(i) !== until) return;
                session.manual.delete(i);
                api.draw(pattern || c('largeHighlight'));
            },
            dur * 1000 + 15
        );
    }
    function setAudioSync(value) {
        $('sync').value = Math.max(-300, Math.min(300, value));
        const a = n('sync');
        $('syncval').textContent = (a < 0 ? '−' : a > 0 ? '+' : '') + Math.abs(a) + ' ms';
        if (session.running) {
            api.syncPosition();
            stopSounds();
            api.requeue();
        }
        api.savePreferences();
    }
    return {
        enableAudio,
        stopSounds,
        changeTempo,
        setVerticalCurrentBar,
        seekVerticalToBar,
        onPositionChange,
        onFrame,
        previewEvent,
        setAudioSync,
    };
}
