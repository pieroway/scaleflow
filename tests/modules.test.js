'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { connectModules } = require('../app/modules.mjs');
const { createSession } = require('../app/state.mjs');
const { createExercise } = require('../app/music/exercise.mjs');

test('layout and playback share generated bars and stop extending fixed passages', () => {
    const session = createSession();
    const api = connectModules(session, [createExercise]);
    session.generator = {
        nextBar() {
            const note = { i: session.events.length };
            session.events.push(note);
            return { number: note.i, notes: [note] };
        },
    };
    assert.equal(api.eventAt(1), session.events[1]);
    assert.equal(session.events.length, 2);
    assert.equal(api.barAt(1).notes[0], api.eventAt(1));
    session.loadedSection = { bars: [...session.bars.values()] };
    assert.equal(api.barAt(-1), api.barAt(1));
    assert.equal(api.eventAt(2), null);
    assert.equal(session.events.length, 2);
});

test('a later module cannot silently replace an existing callback', () => {
    function createDuplicate() {
        return { eventAt: () => null };
    }
    assert.throws(
        () => connectModules(createSession(), [createExercise, createDuplicate]),
        /createDuplicate.*eventAt/
    );
});
