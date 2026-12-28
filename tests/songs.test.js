'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const songs = fs.readFileSync('songs.js', 'utf8');
const part = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const { songBook, songMelody, positionsFor, keyAcc, midi } = vm.runInNewContext(
    songs +
        '\n' +
        part('const letters =', 'const tr =') +
        part('const guitarNames =', 'const presets =') +
        part('const rand =', 'const grandStaff =') +
        part('function keyAcc(', 'function name(') +
        '({songBook, songMelody, positionsFor, keyAcc, midi})',
    {}
);
assert.equal(new Set(songBook.map((s) => s.id)).size, 10);
for (const song of songBook) {
    for (const key of ['C', 'D', 'Eb', 'F', 'G', 'A', 'Bb']) {
        const pitch = (d) => midi(d) + keyAcc(d, key);
        const treble = songMelody(song, key, 'treble', pitch);
        const bass = songMelody(song, key, 'bass', pitch);
        let index = 0;
        assert.ok(treble.bars.length >= 8);
        for (const bar of treble.bars) {
            let beat = 0;
            for (const [j, note] of bar.notes.entries()) {
                assert.equal(note.i, index++);
                assert.equal(note.local, beat);
                assert.ok([0.5, 1, 2, 4].includes(note.d));
                assert.ok(positionsFor(note.p, 0, 19).length);
                assert.equal(note.p - bass.bars[bar.number].notes[j].p, 24);
                if (note.tieFrom) {
                    assert.equal(bar.notes[j - 1].p, note.p);
                    assert.ok(bar.notes[j - 1].tieTo);
                }
                beat += note.d;
            }
            assert.equal(beat, song.meter);
        }
    }
}
assert.ok(fs.readFileSync('sw.js', 'utf8').includes('songs.js?v=${APP_VERSION}'));
