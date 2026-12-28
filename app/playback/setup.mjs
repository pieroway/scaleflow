import { createScheduler } from './scheduler.mjs?v=1.36.16';
import { createAudio } from './audio.mjs?v=1.36.16';

export function createAudioPipeline(api) {
    const { session, v, n, c, loopLength, clock, offset, eventAt, updateHeading } = api;
    const { held, sampleInstrument, unavailableSamples, loadSamples, sound, playAlong, advanceAudio } =
        createAudio(session, { v, eventAt, updateHeading, n, loopLength });
    const { schedule, requeue } = createScheduler(session, {
        clock,
        offset,
        eventAt,
        v,
        c,
        sound,
        playAlong,
        advanceAudio,
        held,
    });
    return { sampleInstrument, unavailableSamples, loadSamples, sound, schedule, requeue };
}
