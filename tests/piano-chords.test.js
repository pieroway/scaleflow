'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');
const part = (a,b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const settings = { inst:'piano', pianoPractice:'chords', pianoChoice:'all', pianoOrder:'cycle',
    pianoDuration:'beat', scoreLabels:'names', key:'C', clef:'treble' };
const state = { v: id => settings[id], c: () => false, presets: { piano:true }, active:0,
    manual:new Map(), performance, M:4, bars:new Map(), events:[], generated:0 };
const { makeBar, drawBar, layout, needed, midi, validSavedSection } = vm.runInNewContext(
    part('const letters =','const tr =') + part('const guitarNames =','const presets =') +
    part('const rand =','let ctx =') + part('function name(', 'function rangeName(') +
    part('function makeBar()', 'function barAt(') + part('const glyph =','const enlargement =') +
    part('function validSavedSection(', 'function refreshSavedSections(') +
    '({makeBar,drawBar,layout,needed,midi,validSavedSection})', state);
for (const clef of ['treble','bass','grand']) {
    settings.clef = clef;
    Object.assign(state, { generated:0, events:[] });
    for (let i=0; i<6; i++) {
        makeBar();
        const bar = state.bars.get(i);
        const svg = drawBar(layout(bar,0,needed(bar)),118,245);
        assert.equal(svg.match(/<ellipse/g).length,12);
        assert.doesNotMatch(svg,/NaN|undefined|chordDiagram/);
    }
    assert.equal(new Set(state.events.map(e => e.chord)).size,24);
    for (const [i,e] of state.events.entries()) {
        const [root,third,fifth] = e.pitches;
        assert.equal(root.m % 12, i % 12);
        assert.equal(third.m-root.m, i<12 ? 4 : 3);
        assert.equal(fifth.m-root.m,7);
        assert.equal(e.bass, clef === 'bass' || (clef === 'grand' && i%12 >= 7));
        e.pitches.forEach((p,j) => {
            assert.equal(p.d,root.d + 2*j);
            assert.equal(midi(p.d)+p.a,p.m);
            assert.ok(Math.abs(p.a)<=1);
        });
    }
}
Object.assign(settings, { pianoChoice:'minor', pianoOrder:'random', pianoDuration:'two' });
Object.assign(state, { generated:0, events:[], M:3 });
for (let i=0;i<12;i++) makeBar();
for (const start of [0,12]) assert.equal(new Set(state.events.slice(start,start+12).map(e=>e.chord)).size,12);
assert.notEqual(state.events[11].chord,state.events[12].chord);
const saved = {id:'test',name:'Piano',settings:{...settings,instrument:'piano',meter:3,range:'21,35',trans:0,tempo:90,durations:[1]},bars:[state.bars.get(0)]};
assert.ok(validSavedSection(saved));
saved.bars[0].notes[1].chord = 'C7';
assert.ok(!validSavedSection(saved));
