import { createScheduler } from './scheduler.mjs?v=1.36.14';
import { createAudio } from './audio.mjs?v=1.36.14';

export function createSound(api) {
    const { session, v, n, c, loopLength, clock, offset, get, updateHeading } = api;
    const { held, sampleInstrument, unavailableSamples, loadSamples, sound, playAlong, advanceAudio } =
        createAudio(session, { v, get, updateHeading, n, loopLength });
    const { schedule, requeue } = createScheduler(session, {
        clock,
        offset,
        get,
        v,
        c,
        sound,
        playAlong,
        advanceAudio,
        held,
    });
    return { sampleInstrument, unavailableSamples, loadSamples, sound, schedule, requeue };
}
