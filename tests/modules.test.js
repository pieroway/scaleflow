'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { connectModules } = require('../app/modules.mjs');
const { createSession } = require('../app/state.mjs');
const { createExercise } = require('../app/music/exercise.mjs');

test('a module can use a later callback to extend an exercise on demand', () => {
    const session = createSession();
    const api = connectModules(session, [
        createExercise,
        () => ({
            makeBar() {
                session.events.push({ i: session.events.length });
            },
        }),
    ]);
    assert.equal(api.eventAt(1), session.events[1]);
    assert.equal(session.events.length, 2);
    session.loadedSection = { bars: [{}] };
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
