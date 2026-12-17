'use strict';
(() => {
    const $ = id => document.getElementById(id), app = $('app'), drawer = $('drawer'), paper = $('paper'), stage = $('stage'), svg = $('score');
    const v = id => $(id).value, n = id => Number(v(id)), c = id => $(id).checked;
    const letters = 'CDEFGAB', semi = [0, 2, 4, 5, 7, 9, 11], sh = 'FCGDAEB', fl = 'BEADGCF', sigs = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7, Chromatic: 0 };
    const tr = [[28, 35], [28, 42], [35, 42], [42, 49], [28, 49], [26, 40], [30, 40], [30, 44], [26, 44], [28, 45]], br = [[14, 21], [16, 23], [16, 30], [18, 25], [18, 32], [21, 28], [21, 35], [13, 28], [13, 32], [14, 28], [10, 24], [7, 21]];
    const presets = { flute: ['Flute', 'treble', '28,35', 0, 'flute'], piccolo: ['Piccolo', 'treble', '28,42', 12, 'flute'], trombone: ['Tenor trombone', 'bass', '16,30', 0, 'brass'], basstrombone: ['Bass trombone', 'bass', '13,28', 0, 'brass'], euphonium: ['Euphonium', 'bass', '16,30', 0, 'brass'], tuba: ['Tuba', 'bass', '10,24', 0, 'brass'], bassoon: ['Bassoon', 'bass', '13,32', 0, 'pure'], oboe: ['Oboe', 'treble', '26,40', 0, 'pure'], trumpet: ['B♭ trumpet', 'treble', '30,44', -2, 'brass'], clarinet: ['B♭ clarinet', 'treble', '26,44', -2, 'pure'], alto: ['E♭ alto sax', 'treble', '28,45', -9, 'pure'], tenor: ['B♭ tenor sax', 'treble', '28,45', -14, 'pure'], horn: ['F French horn', 'treble', '26,40', -7, 'brass'] };
    const opts = (arr, selected) => arr.map(q => { const [a, b] = Array.isArray(q) ? q : [q, q]; return `<option value='${a}'${String(a) === String(selected) ? ' selected' : ''}>${b}</option>`; }).join('');
    const select = (id, label, arr, def) => `<div><label for='${id}'>${label}</label><select id='${id}'>${opts(arr, def)}</select></div>`;
    const check = (id, label, on = false) => `<label class='check'><input type='checkbox' id='${id}'${on ? ' checked' : ''}> ${label}</label>`;
    const slider = (id, label, min, max, step, val, txt) => `<div><div class='sliderLabel'><label for='${id}'>${label}</label><strong id='${id}val'>${txt}</strong></div><input type='range' id='${id}' min='${min}' max='${max}' step='${step}' value='${val}'></div>`;
    const button = (id, label) => `<button type='button' id='${id}'>${label}</button>`, grid = (...children) => `<div class='grid2'>${children.join('')}</div>`;
    const zoomControl = `<div class="zoomControl">
        <label class="check"><input type="checkbox" id="zoom" aria-describedby="fitHint"> Larger notation</label>
        <button type="button" id="zoomHelp" aria-label="About larger notation" aria-describedby="fitHint" aria-controls="fitHint" aria-expanded="false">?</button>
    </div>`;
    const zoomHint = '<div id="fitHint" role="tooltip" hidden>Enlarges the music when space allows. In Page mode, fewer measures per system or fewer systems per page may appear so the whole page fits. Your saved counts stay the same.</div>';
    const groups = [
        ['Display', select('mode', 'Display mode', [['page', 'Page mode'], ['scroll', 'Scrolling mode']], 'page') + grid(select('barsper', 'Measures / system', [2, 3, 4], 2), select('systems', 'Systems / page', [2, 3, 4, 5, ['fill', 'Fill available height']], 3)) + select('transition', 'Page / system transition', [['flip', 'Page flip'], ['slide', 'Slide left'], ['instant', 'Instant'], ['continuous', 'Continuous scroll']], 'flip') + grid(select('speed', 'Transition speed', [[150, '150 ms'], [300, '300 ms'], [500, '500 ms'], [750, '750 ms']], 300), button('test', 'Preview')) + grid(zoomControl, check('bars', 'Barlines', true), zoomHint, check('numbers', 'Measure numbers', true), check('names', 'Note names')) + select('format', 'Name format', [['octave', 'C4, F♯4, A♭4'], ['pitch', 'C, F♯, A♭']], 'octave')],
        ['Instrument', select('inst', 'Instrument', [...Object.entries(presets).map(([k, p]) => [k, p[0]]), ['custom', 'Custom']], 'flute') + grid(select('clef', 'Clef', [['treble', '𝄞 Treble'], ['bass', '𝄢 Bass']], 'treble'), select('key', 'Key', Object.keys(sigs).map(k => [k, k === 'Chromatic' ? k : k.replace('#', '♯').replace('b', '♭') + ' major']), 'C')) + `<p id='sig'>No sharps or flats</p>` + select('range', 'Written range', [['28,35', 'C4 – C5']], '28,35') + select('pattern', 'Practice pattern', [['walk', 'Random ascending / descending steps'], ['scale', 'Continuous up and down'], ['random', 'Random notes and intervals'], ['up', 'Ascending scales'], ['down', 'Descending scales']], 'walk') + check('accidentals', 'Include accidentals outside the key') + slider('chance', 'Accidental frequency', 5, 40, 5, 15, '15%') + select('trans', 'Reference pitch', [[0, 'Concert pitch / as written'], [-2, 'B♭ instrument (−2)'], [-9, 'E♭ alto sax (−9)'], [-14, 'B♭ tenor sax (−14)'], [-7, 'F horn (−7)'], [12, 'Piccolo (+12)'], [-12, 'Octave lower']], 0)],
        ['Rhythm', select('meter', 'Time signature', [[4, '4/4'], [3, '3/4'], [2, '2/4']], 4) + `<p id='rhythmmsg'>4 beats per measure</p>` + grid(...[[4, '𝅝 Whole', 1], [2, '𝅗𝅥 Half', 0], [1, '♩ Quarter', 1], [.5, '♪ Eighth', 1], [.25, '𝅘𝅥𝅯 Sixteenth', 1]].map(([d, l, on]) => `<label class='check'><input type='checkbox' data-d='${d}'${on ? ' checked' : ''}> ${l}</label>`)) + grid(button('quarter', 'Quarter only'), button('all', 'Select all'))],
        ['Engraving', select('spacing', 'Measure spacing', [['traditional', 'Traditional'], ['equal', 'Equal measures'], ['proportional', 'Proportional']], 'traditional') + grid(check('beams', 'Beam short notes', true), check('ties', 'Ties'), check('slurs', 'Legato slurs')) + `<p>Ties sustain identical pitches. Slurs approximate legato playback. Both are generated within measures.</p>`],
        ['Audio', select('audio', 'Audio mode', [['along', 'Play along'], ['preview', 'Preview'], ['demand', 'On demand'], ['silent', 'Silent']], 'along') + grid(select('lead', 'Preview timing', [[.5, '½ beat ahead'], [1, '1 beat ahead'], [2, '2 beats ahead']], 1), select('tone', 'Reference sound', [['flute', 'Flute-like'], ['brass', 'Trombone-like'], ['piano', 'Piano-like'], ['pure', 'Pure tone']], 'flute')) + slider('vol', 'Volume', 0, 100, 1, 50, '50%') + grid(check('metro', 'Metronome'), check('accent', 'Accent first beat', true)) + button('hear', '♪ Hear next') + `<p>A = 440 Hz · Synthesized reference tones.</p>`],
        ['Sync', slider('sync', 'Timing adjustment', -300, 300, 5, -125, '−125 ms') + grid(button('earlier', '−5 ms'), button('later', '+5 ms')) + button('zero', 'Zero') + `<p>Negative values play the reference earlier. Tempo changes retain notes but may briefly interrupt a sounding tone.</p>`],
        ['Exercise', `<p>Generate fresh music using your current settings. The app saves your settings on this device, but a new session generates a fresh exercise.</p>` + button('reset', '↻ Generate new music') + `<p>ScaleFlow 1.1 · Works offline after initial load and caching. No account, microphone or external audio samples required.</p>`]];
    $('fields').innerHTML = groups.map(([title, html], i) => `<section class='settingSection'><h3><button type='button' class='sectionHeader' id='section${i}' aria-expanded='false' aria-controls='group${i}'><span>${title}</span><span class='chevron' aria-hidden='true'></span></button></h3><div id='group${i}' class='fields' role='region' aria-labelledby='section${i}' hidden>${html}</div></section>`).join('');
    const zoomHelp = $('zoomHelp'), fitHint = $('fitHint');
    let hintPinned = false;
    function showZoomHint(show) {
        if (!show) hintPinned = false;
        fitHint.hidden = !show;
        zoomHelp.setAttribute('aria-expanded', String(show));
    }
    const zoomControlEl = zoomHelp.parentElement;
    zoomControlEl.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') showZoomHint(true);
    });
    zoomControlEl.addEventListener('pointerleave', e => {
        if (e.pointerType === 'mouse' && !hintPinned && !zoomControlEl.matches(':focus-within')) showZoomHint(false);
    });
    zoomControlEl.addEventListener('focusin', e => {
        if (e.target.matches(':focus-visible')) showZoomHint(true);
    });
    zoomControlEl.addEventListener('focusout', e => {
        if (!zoomControlEl.contains(e.relatedTarget)) showZoomHint(false);
    });
    zoomHelp.addEventListener('click', () => {
        hintPinned = !hintPinned;
        showZoomHint(hintPinned);
        if (!fitHint.hidden) fitHint.scrollIntoView({ block: 'nearest' });
    });
    document.addEventListener('pointerdown', e => {
        if (!fitHint.hidden && !zoomControlEl.contains(e.target) && !fitHint.contains(e.target)) showZoomHint(false);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !fitHint.hidden) {
            e.stopImmediatePropagation();
            showZoomHint(false);
        }
    });
    const checks = [...document.querySelectorAll('[data-d]')], reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sectionHeaders = [...document.querySelectorAll('.sectionHeader')];
    function updateSectionToggle() { const allOpen = sectionHeaders.every(el => el.getAttribute('aria-expanded') === 'true'), label = allOpen ? 'Collapse all sections' : 'Expand all sections'; $('sectionToggle').setAttribute('aria-label', label); $('sectionToggle').title = label; $('sectionToggle').classList.toggle('allOpen', allOpen); }
    function setSection(i, open) { const header = sectionHeaders[i]; header.setAttribute('aria-expanded', String(open)); $('group' + i).hidden = !open; }
    sectionHeaders.forEach((header, i) => header.addEventListener('click', () => { setSection(i, header.getAttribute('aria-expanded') !== 'true'); updateSectionToggle(); save(); }));
    $('sectionToggle').addEventListener('click', () => { const open = !sectionHeaders.every(el => el.getAttribute('aria-expanded') === 'true'); sectionHeaders.forEach((_, i) => setSection(i, open)); if (!open) $('fields').scrollTop = 0; updateSectionToggle(); save(); });
    updateSectionToggle();
    let panelOpen = false, side = false, drag = null, blockClick = 0;
    function orient() { const next = matchMedia('(orientation: landscape)').matches; if (drag && (next !== side || !drag.target.offsetWidth)) endDrag(null, true); side = next; app.classList.toggle('side', side); app.style.setProperty('--top', $('practice').offsetTop + 'px'); app.style.setProperty('--drawerMax', Math.max(140, (app.clientHeight - $('practice').offsetTop) * .76) + 'px'); }
    function panel(open, returnFocus = false) { if (!open) showZoomHint(false); panelOpen = open; app.classList.toggle('open', open); drawer.inert = !open; drawer.setAttribute('aria-hidden', String(!open)); $('edge').inert = open; $('edge').setAttribute('aria-expanded', String(open)); $('settings').setAttribute('aria-expanded', String(open)); $('settings').textContent = open ? '⚙ Close' : '⚙ Settings'; if (!open && returnFocus) ($('settings').offsetWidth ? $('settings') : $('edge')).focus({ preventScroll: true }); }
    function mobileSettings() { return $('edge').offsetWidth > 0; }
    function closeDesktopSettings(returnFocus = false) {
        if (!mobileSettings()) panel(false, returnFocus);
    }
    function coord(e) { return side && !panelOpen ? e.clientX : e.clientY; }
    function beginDrag(e) { if (!e.currentTarget.offsetWidth || drag || !e.isPrimary || e.button !== 0) return; const target = e.currentTarget, fromOpen = panelOpen; if ((target === $('edge') && fromOpen) || (target === $('grip') && !fromOpen)) return; const dim = Math.max(1, side && !fromOpen ? drawer.offsetWidth : drawer.offsetHeight), a = coord(e); drag = { id: e.pointerId, target, fromOpen, start: a, last: a, lastTime: performance.now(), velocity: 0, dim, moved: false }; app.style.setProperty('--travel', (fromOpen ? 0 : dim) + 'px'); app.style.setProperty('--shade', fromOpen ? '1' : '0'); app.classList.add('dragging'); try { target.setPointerCapture(e.pointerId); } catch { } }
    function moveDrag(e) { if (!drag || drag.id !== e.pointerId) return; const a = coord(e), now = performance.now(), delta = a - drag.start; if (Math.abs(delta) > 7) drag.moved = true; if (now > drag.lastTime) { drag.velocity = (a - drag.last) / (now - drag.lastTime); drag.last = a; drag.lastTime = now; } const shift = Math.max(0, Math.min(drag.dim, (drag.fromOpen ? 0 : drag.dim) + delta)); app.style.setProperty('--travel', shift + 'px'); app.style.setProperty('--shade', String(1 - shift / drag.dim)); }
    function endDrag(e, cancel = false) { if (!drag || (e && e.pointerId !== drag.id)) return; const d = drag, delta = (e ? coord(e) : d.last) - d.start, now = performance.now(), velocity = now - d.lastTime < 120 ? d.velocity : 0; let open = d.fromOpen; if (!cancel && d.moved) { const distance = Math.min(85, d.dim * .26); if (d.fromOpen && (delta > distance || (delta > 12 && velocity > .45))) open = false; if (!d.fromOpen && (delta < -distance || (delta < -12 && velocity < -.45))) open = true; blockClick = now + 400; } drag = null; try { d.target.releasePointerCapture(d.id); } catch { } void drawer.offsetWidth; app.classList.remove('dragging'); void drawer.offsetWidth; panel(open); app.style.removeProperty('--travel'); app.style.removeProperty('--shade'); }
    for (const el of [$('edge'), $('grip')]) { el.addEventListener('pointerdown', beginDrag); el.addEventListener('pointermove', moveDrag); el.addEventListener('pointerup', e => endDrag(e)); el.addEventListener('pointercancel', e => endDrag(e, true)); el.addEventListener('lostpointercapture', e => endDrag(e, true)); }
    $('edge').addEventListener('click', () => { if (performance.now() >= blockClick) panel(true); }); $('settings').addEventListener('click', () => { if (!mobileSettings()) panel(!panelOpen); }); $('close').addEventListener('click', () => closeDesktopSettings(true)); $('shade').addEventListener('click', () => closeDesktopSettings()); document.addEventListener('keydown', e => { if (e.key === 'Escape' && panelOpen && !mobileSettings()) { e.preventDefault(); panel(false, true); } });
    const rand = k => Math.floor(Math.random() * k), midi = d => (Math.floor(d / 7) + 1) * 12 + semi[d % 7], sym = a => a === 1 ? '♯' : a === -1 ? '♭' : '♮', bottom = () => v('clef') === 'bass' ? 18 : 30;
    let ctx = null, ac = false, running = false, starting = false, started = false, anchor = 0, pos = -1, beat = 1, raf = 0, timer = 0, voices = new Set(), version = 0, lastFrame = 0;
    let pool = [], idx = 0, dir = 1, steps = 0, limit = 4, durs = [4, 1, .5, .25], M = 4, events = [], bars = new Map(), base = 0, generated = 0, active = -1, nextAudio = 0, nextBeat = 0, manual = new Map(), seen = -1, signature = '', old = null, animations = [], turnTimer = 0, testTimer = 0, testing = false;
    const clock = () => ac && ctx ? ctx.currentTime : performance.now() / 1000, offset = () => n('sync') / 1000, preview = () => v('audio') === 'preview' ? n('lead') : 0, initial = () => -Math.max(1, preview()) - .4 / beat;
    const page = () => v('mode') === 'page', continuous = () => !page() && v('transition') === 'continuous', size = () => n('barsper') * (page() ? systemsPerPage() : 1), measure = () => Math.max(0, Math.floor(pos / M)), section = () => page() && adaptivePage() ? currentPage().index : Math.floor(measure() / size());
    function keyAcc(d) { const k = sigs[v('key')], l = letters[d % 7]; return k > 0 && sh.slice(0, k).includes(l) ? 1 : k < 0 && fl.slice(0, -k).includes(l) ? -1 : 0; }
    function name(p) { return letters[p.d % 7] + (p.a ? sym(p.a) : '') + (v('format') === 'octave' ? Math.floor(p.d / 7) : ''); }
    function ranges(wanted) { $('range').innerHTML = opts((v('clef') === 'bass' ? br : tr).map(p => [p.join(','), p.map(d => letters[d % 7] + Math.floor(d / 7)).join(' – ')]), wanted); }
    function buildPool() { pool = []; const [lo, hi] = v('range').split(',').map(Number); for (let d = lo; d <= hi; d++) { pool.push({ d, a: keyAcc(d) }); if (v('key') === 'Chromatic' && d < hi && [0, 1, 3, 4, 5].includes(d % 7)) pool.push({ d, a: 1 }); } }
    function nextPitch() { const k = pool.length; if (k < 2) return pool[0]; if (v('pattern') === 'random') { let j = rand(k - 1); if (j >= idx) j++; idx = j; } else if (v('pattern') === 'up') idx = (idx + 1) % k; else if (v('pattern') === 'down') idx = (idx + k - 1) % k; else { if (idx === k - 1) { dir = -1; steps = 0; } else if (idx === 0) { dir = 1; steps = 0; } else if (v('pattern') === 'walk' && steps >= limit) { dir = -dir; steps = 0; limit = 2 + rand(6); } idx += dir; steps++; } return pool[idx]; }
    function makeBar() { const number = generated++, notes = [], acc = new Map(); let b = 0; while (b < M) { const allowed = durs.filter(d => d <= M - b && (d >= 1 ? b % 1 === 0 : b % d === 0)), d = allowed.length ? allowed[rand(allowed.length)] : Math.min(...durs), i = base + events.length, prev = notes.at(-1), tie = !!(c('ties') && prev && !prev.tieFrom && Math.random() < .18); const p = tie ? prev.p : i === 0 ? pool[idx] : nextPitch(); let a = p.a; if (!tie && v('key') !== 'Chromatic' && c('accidentals') && Math.random() < n('chance') / 100) a = a ? 0 : Math.random() < .5 ? 1 : -1; const pitch = { d: p.d, a, m: midi(p.d) + a }, before = acc.has(p.d) ? acc.get(p.d) : keyAcc(p.d), e = { i, p: pitch, d, b: number * M + b, local: b, measure: number, accidental: a === before ? '' : sym(a), tieFrom: tie, tieTo: false, slurEnd: null, legato: false }; if (tie) prev.tieTo = true; acc.set(p.d, a); notes.push(e); events.push(e); b += d; } if (c('slurs')) { for (let j = 0; j < notes.length - 1; j++) { if (Math.random() > .32) continue; let k = j + 1; while (k < Math.min(notes.length, j + 3) && !notes[k].tieFrom && !notes[k].tieTo && !notes[k - 1].tieFrom && !notes[k - 1].tieTo && notes[k].p.m !== notes[k - 1].p.m) k++; if (k - j >= 2) { notes[j].slurEnd = notes[k - 1].i; for (let q = j; q < k - 1; q++)notes[q].legato = true; j = k - 1; } } } bars.set(number, { number, notes }); }
    function barAt(m) { while (generated <= m) makeBar(); return bars.get(m); }
    function get(i) { if (i < base) return null; while (base + events.length <= i) makeBar(); return events[i - base]; }
    function updateActive() { let guard = 0; while (get(active + 1).b <= pos + .000001 && guard++ < 5000) active++; }
    function trim() { const keep = Math.max(0, measure() - Math.max(50, page() && adaptivePage() && packedPage ? packedPage.next - packedPage.first : size())), bar = barAt(keep); if (!bar) return; let k = Math.min(bar.notes[0].i, active - 40); if (['along', 'preview'].includes(v('audio'))) k = Math.min(k, nextAudio - 2); if (k > base) { events.splice(0, k - base); base = k; } for (const [m, b] of bars) if (m < keep && b.notes.at(-1).i < base) bars.delete(m); for (const [i, t] of manual) if (t < performance.now()) manual.delete(i); }
    async function enableAudio() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw Error(); if (!ctx || ctx.state === 'closed') ctx = new AC(); if (ctx.state !== 'running') await ctx.resume(); return ctx.state === 'running'; } catch { return false; } }
    function stopSounds() { for (const o of voices) { try { o.stop(); } catch { } } voices.clear(); manual.clear(); }
    function held(e) { let last = e; while (last.tieTo) last = get(last.i + 1); return last.b - e.b + last.d * (last.legato ? .995 : .92); }
    function sound(e, click = false, delay = 0, accent = false, remaining = null) { if (!ctx || ctx.state !== 'running' || !n('vol') || (!click && !e)) return false; const t = ctx.currentTime + Math.max(.004, delay), dur = click ? .045 : Math.max(.025, remaining === null ? held(e) * beat : remaining), hz = click ? (accent ? 1600 : 1000) : 440 * 2 ** ((e.p.m + n('trans') - 69) / 12), level = n('vol') / 100 * (click ? (accent ? .16 : .08) : .19), kind = v('tone'), hs = click || kind === 'pure' ? [1] : kind === 'flute' ? [1, .14, .05] : kind === 'brass' ? [1, .52, .32, .17, .1] : [1, .35, .16, .08]; const sum = hs.reduce((a, b) => a + b, 0), env = ctx.createGain(); env.connect(ctx.destination); env.gain.setValueAtTime(.0001, t); env.gain.exponentialRampToValueAtTime(Math.max(.0002, level), t + Math.min(.008, dur * .2)); env.gain.exponentialRampToValueAtTime(Math.max(.0001, level * (kind === 'piano' ? .25 : .8)), t + dur * .85); env.gain.exponentialRampToValueAtTime(.0001, t + dur); let left = hs.length; hs.forEach((a, j) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz * (j + 1); g.gain.value = a / sum; o.connect(g); g.connect(env); voices.add(o); o.onended = () => { voices.delete(o); o.disconnect(); g.disconnect(); if (--left === 0) env.disconnect(); }; o.start(t); o.stop(t + dur + .005); }); return true; }
    function schedule() { if (!running) return; const now = clock(), h = now + .12; if (['along', 'preview'].includes(v('audio'))) { let e = get(nextAudio), at = anchor + (e.b - preview()) * beat + offset(), guard = 0; while (at <= h && guard++ < 128) { if (!e.tieFrom && at >= now - .1) sound(e, false, at - now); e = get(++nextAudio); at = anchor + (e.b - preview()) * beat + offset(); } } let bt = anchor + nextBeat * beat + offset(), guard = 0; while (bt <= h && guard++ < 128) { if (c('metro') && bt >= now - .1) sound(null, true, bt - now, c('accent') && nextBeat % M === 0); bt = anchor + (++nextBeat) * beat + offset(); } }
    function requeue() { const threshold = pos + preview() - offset() / beat; nextAudio = Math.max(0, base, active - 32); while (get(nextAudio).b < threshold - .00001) nextAudio++; nextBeat = Math.ceil(pos - offset() / beat - .00001); if (['along', 'preview'].includes(v('audio')) && nextAudio > base) { let e = get(nextAudio - 1); while (e.tieFrom && e.i > base) e = get(e.i - 1); const rem = (e.b + held(e) - threshold) * beat; if (rem > .025) sound(e, false, 0, false, rem); } schedule(); }
    function changeTempo(value) { const bpm = Math.max(20, Math.min(240, Math.round(Number(value) / 5) * 5)); if (!Number.isFinite(bpm)) return; const nb = 60 / bpm; $('tempo').value = bpm; $('bpm').textContent = bpm + ' BPM'; if (nb !== beat) { if (running) { const now = clock(); pos = (now - anchor) / beat; updateActive(); stopSounds(); beat = nb; anchor = now - pos * beat; requeue(); } else { beat = nb; if (!started) pos = initial(); } } status(); draw(true); save(); }
    const line = (x, y, X, Y, col = '#303030', w = 1) => `<path d='M${x} ${y}L${X} ${Y}' stroke='${col}' stroke-width='${w}' fill='none'/>`, text = (x, y, t, s = 12, col = '#222', a = 'middle') => `<text x='${x}' y='${y}' font-size='${s}' text-anchor='${a}' fill='${col}'>${t}</text>`;
    function staff(x, X, B) { let s = ''; for (let j = 0; j < 5; j++)s += line(x, B - j * 12, X, B - j * 12); return s; }
    const prefixWidth = () => 96 + Math.abs(sigs[v('key')]) * 15;
    function prefix(B, meter = true) { let s = `<g transform='translate(0 ${B - 154})'>`; if (v('clef') === 'bass') s += `<path d='M19 118 C12 103 39 97 41 116 C43 130 29 143 16 149 C31 137 34 125 32 116 C30 107 21 108 22 117' fill='#222'/><circle cx='20' cy='118' r='5'/><circle cx='49' cy='112' r='2.5'/><circle cx='49' cy='124' r='2.5'/>`; else s += `<path d='M25 174 C39 184 45 168 41 153 L28 101 C23 83 34 67 39 78 C51 100 29 112 20 124 C7 144 30 163 47 147 C59 134 37 122 28 134 C23 141 27 149 34 150' stroke='#222' stroke-width='3' fill='none' stroke-linecap='round'/><circle cx='27' cy='174' r='4'/>`; const k = sigs[v('key')], bass = v('clef') === 'bass', ps = k > 0 ? (bass ? [6, 3, 7, 4, 8, 5, 2] : [8, 5, 9, 6, 3, 7, 4]) : (bass ? [2, 5, 1, 4, 0, 3, 6] : [4, 7, 3, 6, 2, 5, 1]); for (let j = 0; j < Math.abs(k); j++)s += text(63 + j * 15, 154 - ps[j] * 6 + 5, k > 0 ? '♯' : '♭', 23); if (meter) { const x = 73 + Math.abs(k) * 15; s += `<g font-weight='bold'>${text(x, 128, M, 27)}${text(x, 152, 4, 27)}</g>`; } return s + '</g>'; }
    function isRed(e) { return e.i === active || (running && v('audio') === 'preview' && pos >= e.b - preview() && pos < e.b - preview() + e.d * .92) || (manual.get(e.i) || 0) > performance.now(); }
    const pitchY = (e, B) => B - (e.p.d - bottom()) * 6;
    function weights(bar) { return bar.notes.map(e => Math.sqrt(e.d) * 34 + 13 + (e.accidental ? 14 : 0)); }
    function naturalWidth(bar) { return 28 + weights(bar).reduce((a, b) => a + b, 0); }
    function propWidth(bar) { let scale = 40; for (let j = 0; j < bar.notes.length; j++)scale = Math.max(scale, (bar.notes[j + 1]?.accidental ? 44 : 27) / bar.notes[j].d); return 48 + M * scale; }
    function needed(bar) { return v('spacing') === 'proportional' ? propWidth(bar) : naturalWidth(bar); }
    function layout(bar, x, w) { const prop = v('spacing') === 'proportional', ws = weights(bar), total = ws.reduce((a, b) => a + b, 0); let used = 0; return bar.notes.map((e, j) => { const px = prop ? x + 24 + (w - 48) * e.local / M : x + 14 + (w - 28) * (used + ws[j] * .5) / total; used += ws[j]; return { e, x: px }; }); }
    function scrollWidth(bar) { return v('spacing') === 'traditional' ? naturalWidth(bar) : v('spacing') === 'proportional' ? 48 + M * 176 : 28 + M * 4 * 44; }
    function head(item, B, nameY, stem) { const { e, x } = item, y = pitchY(e, B), step = e.p.d - bottom(), whole = e.d === 4, hollow = e.d >= 2, down = stem ? stem.down : step >= 4, sx = x + (down ? -6 : 6), tip = stem ? stem.y : y + (down ? 33 : -33); let s = `<g class='note${isRed(e) ? ' red' : ''}' data-note='${e.i}'><title>${name(e.p)}</title><rect x='${x - 12}' y='${y - 20}' width='24' height='40' fill='transparent'/>`; for (let j = -2; j >= step; j -= 2)s += line(x - 11, B - j * 6, x + 11, B - j * 6, 'currentColor', 1.3); for (let j = 10; j <= step; j += 2)s += line(x - 11, B - j * 6, x + 11, B - j * 6, 'currentColor', 1.3); if (e.accidental) s += text(x - 12, y + 5, e.accidental, 21, 'currentColor', 'end'); s += `<ellipse cx='${x}' cy='${y}' rx='${whole ? 8.5 : 7}' ry='4.7' transform='rotate(${whole ? 0 : -17} ${x} ${y})' fill='${hollow ? 'white' : 'currentColor'}' stroke='currentColor' stroke-width='${hollow ? 2 : 1}'/>`; if (!whole) { s += line(sx, y, sx, tip, 'currentColor', 1.6); if (!stem && e.d < 1) { const sign = down ? -1 : 1, flags = e.d === .25 ? 2 : 1; for (let f = 0; f < flags; f++) { const fy = tip + sign * f * 8; s += `<path d='M${sx} ${fy} Q${sx + 16} ${fy + sign * 10} ${sx + 8} ${fy + sign * 23} Q${sx + 11} ${fy + sign * 13} ${sx} ${fy + sign * 8}Z' fill='currentColor'/>`; } } } if (c('names')) s += text(x, nameY, name(e.p), 13, 'currentColor'); return s + '</g>'; }
    function drawBar(items, B, nameY) { let s = '', beams = '', stems = new Map(); if (c('beams')) { for (let j = 0; j < items.length;) { if (items[j].e.d >= 1) { j++; continue; } const start = j, b = Math.floor(items[j].e.local); while (j < items.length && items[j].e.d < 1 && Math.floor(items[j].e.local) === b) j++; const g = items.slice(start, j); if (g.length < 2) continue; const down = g.reduce((a, it) => a + it.e.p.d - bottom(), 0) / g.length >= 4, sign = down ? 1 : -1, ys = g.map(it => pitchY(it.e, B)), x0 = g[0].x + (down ? -6 : 6), x1 = g.at(-1).x + (down ? -6 : 6), slope = Math.max(-.22, Math.min(.22, (ys.at(-1) - ys[0]) / (x1 - x0))), raw = ys.map((y, k) => y - slope * (g[k].x - g[0].x)), y0 = (down ? Math.max(...raw) : Math.min(...raw)) + sign * 34, by = x => y0 + slope * (x - x0); g.forEach(it => stems.set(it.e.i, { down, y: by(it.x + (down ? -6 : 6)) })); beams += line(x0, by(x0), x1, by(x1), '#20242a', 4.2); for (let k = 0; k < g.length; k++) { if (g[k].e.d !== .25) continue; const x = g[k].x + (down ? -6 : 6); if (k + 1 < g.length && g[k + 1].e.d === .25) { const X = g[k + 1].x + (down ? -6 : 6); beams += line(x, by(x) - sign * 7, X, by(X) - sign * 7, '#20242a', 4); } else if (k === 0 || g[k - 1].e.d !== .25) { const X = x + (k === g.length - 1 ? -1 : 1) * Math.min(11, (x1 - x0) / 3); beams += line(x, by(x) - sign * 7, X, by(X) - sign * 7, '#20242a', 4); } } } } for (const it of items) s += head(it, B, nameY, stems.get(it.e.i)); s += beams; for (let j = 0; j < items.length; j++) { const it = items[j], e = it.e, y = pitchY(e, B); if (e.tieTo && j + 1 < items.length) { const X = items[j + 1].x - 8, x = it.x + 8, side = (stems.get(e.i)?.down ?? (e.p.d - bottom() >= 4)) ? -1 : 1, Y = y + side * 8; s += `<path d='M${x} ${Y} Q${(x + X) / 2} ${Y + side * 14} ${X} ${Y}' fill='none' stroke='#222' stroke-width='1.7'/>`; } if (e.slurEnd !== null) { const k = items.findIndex(q => q.e.i === e.slurEnd); if (k > j) { const end = items[k], top = Math.min(...items.slice(j, k + 1).map(q => pitchY(q.e, B))) - 44; s += `<path d='M${it.x} ${y - 15} Q${(it.x + end.x) / 2} ${top - 13} ${end.x} ${pitchY(end.e, B) - 15}' fill='none' stroke='#222' stroke-width='1.6'/>`; } } } return s; }
    function metrics() { const [lo, hi] = v('range').split(',').map(Number), B = Math.max(100, 60 + (hi - bottom()) * 6), H = B + Math.max(52, (bottom() - lo) * 6 + 36) + (c('names') ? 18 : 0); return { B, H }; }
    const enlargement = 1.2;
    const adaptivePage = () => c('zoom') || v('systems') === 'fill';
    let packedPage = null;
    function systemsPerPage() {
        if (!adaptivePage()) return n('systems');
        const scale = c('zoom') ? enlargement : 1;
        const fit = Math.max(1, Math.floor(paper.clientHeight / (metrics().H * scale)));
        return v('systems') === 'fill' ? fit : Math.min(fit, n('systems'));
    }
    function targetWidth() {
        const width = paper.clientWidth || 360;
        return c('zoom') ? width / enlargement : Math.max(280, width);
    }
    function systemWidth(group) {
        const widths = group.map(needed);
        return v('spacing') === 'traditional' ? widths.reduce((a, b) => a + b, 0)
            : group.length * Math.max(...widths);
    }
    function pageWidth(sets) {
        const base = v('systems') === 'fill' ? sets.slice(0, systemsPerPage()) : sets;
        return Math.max(targetWidth(), prefixWidth() + 16 + Math.max(...base.map(systemWidth)));
    }
    function packPage(first, index, key) {
        const margin = prefixWidth() + 16;
        const available = c('zoom') ? targetWidth() - margin : Infinity;
        const initialRows = systemsPerPage();
        const sets = [], limit = n('barsper');
        let rows = initialRows;
        let next = first;
        for (let r = 0; r < rows; r++) {
            const group = [barAt(next++)];
            while (group.length < limit) {
                const bar = barAt(next);
                if (systemWidth([...group, bar]) > available) break;
                group.push(bar);
                next++;
            }
            sets.push(group);
            if (v('systems') === 'fill' && sets.length === initialRows) {
                // Lock the original staff size before using the remaining vertical space.
                const renderedHeight = metrics().H * (paper.clientWidth || 360) / pageWidth(sets);
                rows = Math.max(1, Math.floor(paper.clientHeight / renderedHeight));
            }
        }
        return { first, next, index, key, sets };
    }
    function currentPage() {
        const key = [paper.clientWidth, paper.clientHeight, v('systems'), v('barsper'),
            v('spacing'), c('names'), c('zoom')].join('|');
        const m = measure();
        if (!packedPage || packedPage.key !== key || m < packedPage.first || !bars.has(packedPage.first)) {
            // A long exercise may have discarded earlier bars. Reflow from retained music.
            const first = bars.keys().next().value ?? 0;
            packedPage = packPage(first, Math.floor(first / size()), key);
        }
        while (m >= packedPage.next) {
            packedPage = packPage(packedPage.next, packedPage.index + 1, key);
        }
        return packedPage;
    }
    function pageSystems(p) {
        if (adaptivePage()) {
            const current = currentPage();
            // Preview the next page without advancing the playback cursor.
            return p === current.index ? current.sets
                : packPage(current.next, current.index + 1, current.key).sets;
        }
        const bpr = n('barsper'), capacity = systemsPerPage(), start = p * bpr * capacity;
        // After a large resize, the beginning of a longer page may have been trimmed.
        // Keep the next page boundary intact and show only retained measures.
        const first = Math.max(start, bars.keys().next().value ?? 0);
        const end = start + capacity * bpr;
        const rows = Math.ceil((end - first) / bpr);
        return Array.from({ length: rows }, (_, r) => {
            const from = first + r * bpr;
            return Array.from({ length: Math.min(bpr, end - from) }, (_, j) => barAt(from + j));
        });
    }
    function renderPage(p) {
        const sets = pageSystems(p), rows = sets.length;
        const L = prefixWidth(), equal = v('spacing') !== 'traditional';
        const width = paper.clientWidth || 360;
        const W = pageWidth(sets);
        const { B, H } = metrics();
        const step = v('systems') === 'fill' ? Math.max(H, paper.clientHeight * W / width / rows) : H;
        let s = '';
        for (let r = 0; r < rows; r++) {
            const group = sets[r], total = systemWidth(group);
            // A wide extra line must not reduce the size of the other systems.
            const lineWidth = Math.max(W, L + 16 + total), R = lineWidth - 10;
            const scale = W / lineWidth;
            const y = B + r * step + (step - H) / 2;
            if (scale < 1) {
                const center = (r + 0.5) * step;
                s += `<g transform="translate(0 ${center * (1 - scale)}) scale(${scale})">`;
            }
            let x = L;
            s += staff(10, R, y) + prefix(y, r === 0 && p === 0);
            for (const bar of group) {
                const w = equal ? (R - L) / group.length : (R - L) * needed(bar) / total;
                if (c('numbers')) s += text(x + 3, y - 72, bar.number + 1, 11, '#69727a', 'start');
                s += drawBar(layout(bar, x, w), y, y - B + H - 12);
                x += w;
                if (c('bars')) s += line(x, y - 48, x, y, '#222', 1.6);
            }
            if (scale < 1) s += '</g>';
        }
        return { W, H: step * rows, s };
    }
    function renderScroll(p, test = false) { const L = prefixWidth(), W = Math.max(L + 145, (paper.clientWidth || 360) / (c('zoom') ? enlargement : 1)), { B, H } = metrics(), h = H + 20, marker = L + 30, chunk = n('barsper'), m = test ? p * chunk : measure(), bar = barAt(m), local = test ? 0 : pos - m * M, w0 = scrollWidth(bar), its = layout(bar, 0, w0); let i = 0; while (i + 1 < its.length && its[i + 1].e.local <= local) i++; const a = its[i], b = its[i + 1], nextX = b ? b.x : layout(barAt(m + 1), w0, scrollWidth(barAt(m + 1)))[0].x, vx = local < 0 ? a.x + local * 55 : reduced() ? a.x : a.x + (nextX - a.x) * Math.max(0, Math.min(1, (local - a.e.local) / a.e.d)); let s = `<defs><clipPath id='clip'><rect x='${L}' y='0' width='${W - L}' height='${h}'/></clipPath></defs><rect x='${marker - 12}' y='18' width='24' height='${h - 29}' rx='4' fill='#e1f0ec'/>` + staff(10, W, B + 12) + prefix(B + 12) + line(marker, 19, marker, h - 11, '#23786e') + text(marker, 12, 'PLAY', 10, '#23786e') + `<g clip-path='url(#clip)'>`; const first = Math.max(0, m - 1, continuous() ? 0 : p * chunk), end = continuous() ? m + 12 : (p + 1) * chunk; let origin = first < m ? -scrollWidth(barAt(first)) : 0; for (let k = first; k < end; k++) { const br = barAt(k), x = marker + origin - vx, w = scrollWidth(br); if (x > W + 40) break; if (x + w > L - 30) { if (c('numbers')) s += text(x + 5, B - 60, k + 1, 11, '#69727a', 'start'); s += drawBar(layout(br, x, w), B + 12, h - 10); if (c('bars')) s += line(x + w, B - 36, x + w, B + 12, '#222', 1.6); } origin += w; } return { W, H: h, s: s + '</g>' }; }
    function apply(data) { svg.setAttribute('viewBox', `0 0 ${data.W} ${data.H}`); const width = paper.clientWidth || 360, height = paper.clientHeight || 300; const fit = Math.min(width / data.W, height / data.H); const displayWidth = Math.min(width, data.W * fit); stage.style.width = displayWidth + 'px'; stage.style.marginLeft = Math.max(0, (width - displayWidth) / 2) + 'px'; svg.innerHTML = data.s; }
    function clearAnimation() { clearTimeout(turnTimer); for (const a of animations) a.cancel(); animations = []; if (old) old.remove(); old = null; }
    function cancelTurn() { clearAnimation(); clearTimeout(testTimer); testing = false; }
    function canAnimate() { return ['flip', 'slide'].includes(v('transition')) && !reduced() && typeof svg.animate === 'function'; }
    function animateTurn(snapshot) { clearAnimation(); if (!canAnimate()) return; old = snapshot; old.removeAttribute('id'); old.classList.add('old'); old.setAttribute('aria-hidden', 'true'); const clip = old.querySelector('clipPath'); if (clip) { clip.id = 'oldclip'; for (const el of old.querySelectorAll('[clip-path]')) el.setAttribute('clip-path', 'url(#oldclip)'); } stage.appendChild(old); const opt = { duration: n('speed'), easing: 'ease-in-out', fill: 'both' }; if (v('transition') === 'slide') { animations.push(old.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], opt), svg.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], opt)); } else { old.style.transformOrigin = 'left center'; old.style.backfaceVisibility = 'hidden'; animations.push(old.animate([{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: 'rotateY(-65deg)', opacity: 1, offset: .65 }, { transform: 'rotateY(-95deg)', opacity: 0 }], opt)); } turnTimer = setTimeout(clearAnimation, n('speed') + 20); }
    function draw(force = false) { if (testing) return; const p = section(), sig = [p, paper.clientWidth, paper.clientHeight, v('spacing'), c('beams'), c('names'), v('format'), c('bars'), c('numbers'), c('zoom')].join('|'), changed = p !== seen; if (!page() || force || sig !== signature) { const snap = changed && seen >= 0 && p === seen + 1 && running && !continuous() && canAnimate() ? svg.cloneNode(true) : null; if (changed) cancelTurn(); apply(page() ? renderPage(p) : renderScroll(p)); signature = sig; if (changed) { seen = p; paper.scrollLeft = paper.scrollTop = 0; if (snap) animateTurn(snap); } } else { for (const el of svg.querySelectorAll('[data-note]')) { const e = get(Number(el.dataset.note)); if (e) el.classList.toggle('red', isRed(e)); } } }
    function describe() { const k = sigs[v('key')]; $('transition').querySelector('[value=continuous]').disabled = page(); if (page() && v('transition') === 'continuous') $('transition').value = 'flip'; $('heading').textContent = $('inst').selectedOptions[0].textContent + ' · ' + $('key').selectedOptions[0].textContent + ' · ' + M + '/4 · ' + (page() ? 'Page' : continuous() ? 'Continuous scroll' : 'Scroll'); $('sig').textContent = k === 0 ? 'No sharps or flats' : [...(k > 0 ? sh : fl).slice(0, Math.abs(k))].map(l => l + (k > 0 ? '♯' : '♭')).join(' · '); $('speed').disabled = !['flip', 'slide'].includes(v('transition')); $('systems').disabled = !page(); $('barsper').disabled = continuous(); $('lead').disabled = v('audio') !== 'preview'; $('hear').disabled = v('audio') === 'silent'; $('format').disabled = !c('names'); $('accent').disabled = !c('metro'); $('accidentals').disabled = v('key') === 'Chromatic'; $('chance').disabled = !c('accidentals') || v('key') === 'Chromatic'; }
    function status() { const s = running ? (pos < 0 ? 'Count-in' : 'Playing') : started ? 'Paused' : 'Ready'; if ($('status').textContent !== s) $('status').textContent = s; $('start').textContent = running ? 'Ⅱ Pause' : started ? '▶ Resume' : '▶ Start'; $('position').textContent = (continuous() ? '' : (page() ? 'Page ' : 'System ') + (section() + 1) + ' · ') + 'Measure ' + (measure() + 1) + (pos >= 0 ? ' · Beat ' + (Math.floor(pos % M) + 1) : ''); $('test').disabled = running || starting || continuous(); $('slower').disabled = n('tempo') <= 20; $('faster').disabled = n('tempo') >= 240; }
    function halt() { running = false; clearInterval(timer); cancelAnimationFrame(raf); stopSounds(); cancelTurn(); }
    function pause() { if (running) { pos = (clock() - anchor) / beat; updateActive(); halt(); status(); draw(true); } }
    function reset() { version++; starting = false; started = false; halt(); $('start').disabled = false; beat = 60 / n('tempo'); pos = initial(); active = -1; nextAudio = 0; base = 0; generated = 0; events = []; bars.clear(); packedPage = null; signature = ''; seen = -1; buildPool(); idx = v('pattern') === 'down' ? pool.length - 1 : 0; dir = v('pattern') === 'down' ? -1 : 1; steps = 0; limit = 2 + rand(6); get(0); describe(); status(); draw(true); }
    function tick(t) { if (!running) return; if (lastFrame && t - lastFrame > 3000) { halt(); status(); draw(true); return; } lastFrame = t; pos = (clock() - anchor) / beat; updateActive(); status(); draw(); trim(); raf = requestAnimationFrame(tick); }
    $('start').addEventListener('click', async () => { if (running) { pause(); return; } if (starting) return; cancelTurn(); draw(true); starting = true; $('start').disabled = true; status(); const g = version, ok = await enableAudio(); if (g !== version) return; starting = false; $('start').disabled = false; ac = ok; anchor = clock() - pos * beat; running = true; started = true; lastFrame = 0; requeue(); status(); if (!ok && v('audio') !== 'silent') $('status').textContent = 'Audio unavailable'; timer = setInterval(schedule, 25); raf = requestAnimationFrame(tick); });
    async function hear(i) { const e = get(i), g = version; if (!e || v('audio') === 'silent') return; const dur = Math.min(1.5, e.d * beat * .92); if (await enableAudio() && g === version && sound(e, false, 0, false, dur)) { const until = performance.now() + dur * 1000; manual.set(i, until); draw(true); setTimeout(() => { if (g !== version) return; if (manual.get(i) === until) manual.delete(i); draw(); }, dur * 1000 + 15); } }
    function rhythms() { M = n('meter'); let msg = ''; for (const el of checks) { el.disabled = Number(el.dataset.d) > M; if (el.disabled) el.checked = false; } let chosen = checks.filter(el => el.checked && !el.disabled); if (!chosen.length || M % Math.min(...chosen.map(el => Number(el.dataset.d))) !== 0) { checks[2].checked = true; chosen = checks.filter(el => el.checked && !el.disabled); msg = 'Quarters added. '; } durs = chosen.map(el => Number(el.dataset.d)); $('rhythmmsg').textContent = msg + M + ' beats / bar'; reset(); save(); }
    function sync(value) { $('sync').value = Math.max(-300, Math.min(300, value)); const a = n('sync'); $('syncval').textContent = (a < 0 ? '−' : a > 0 ? '+' : '') + Math.abs(a) + ' ms'; if (running) { pos = (clock() - anchor) / beat; updateActive(); stopSounds(); requeue(); } save(); }
    function save() { try { const values = {}; for (const el of document.querySelectorAll('input[id],select[id]')) values[el.id] = el.type === 'checkbox' ? el.checked : el.value; localStorage.setItem('scaleflow.settings.v1', JSON.stringify({ values, durations: checks.map(el => el.checked), expanded: sectionHeaders.map(el => el.getAttribute('aria-expanded') === 'true') })); } catch { } }
    function restore() { try { const s = JSON.parse(localStorage.getItem('scaleflow.settings.v1') || 'null'); if (!s) return; for (const [id, val] of Object.entries(s.values || {})) { const el = $(id); if (!el || id === 'range') continue; if (el.type === 'checkbox') el.checked = !!val; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(val))) el.value = val; } else el.value = val; } ranges(s.values?.range); if (Array.isArray(s.durations)) checks.forEach((el, i) => el.checked = !!s.durations[i]); if (Array.isArray(s.expanded)) sectionHeaders.forEach((_, i) => setSection(i, s.expanded[i] === true)); else if (Number.isInteger(s.tab) && s.tab >= 0 && s.tab < sectionHeaders.length) setSection(s.tab, true); updateSectionToggle(); } catch { } }
    $('reset').addEventListener('click', () => { reset(); closeDesktopSettings(); }); $('hear').addEventListener('click', () => hear(Math.max(0, active + 1))); svg.addEventListener('click', e => { if (testing || panelOpen) return; const el = e.target.closest('[data-note]'); if (el) hear(Number(el.dataset.note)); }); $('tempo').addEventListener('input', () => changeTempo(n('tempo'))); $('slower').addEventListener('click', () => changeTempo(n('tempo') - 5)); $('faster').addEventListener('click', () => changeTempo(n('tempo') + 5)); checks.forEach(el => el.addEventListener('change', rhythms)); $('meter').addEventListener('change', rhythms); $('quarter').addEventListener('click', () => { checks.forEach(el => el.checked = Number(el.dataset.d) === 1); rhythms(); }); $('all').addEventListener('click', () => { checks.forEach(el => el.checked = !el.disabled); rhythms(); }); $('sync').addEventListener('input', () => sync(n('sync'))); $('earlier').addEventListener('click', () => sync(n('sync') - 5)); $('later').addEventListener('click', () => sync(n('sync') + 5)); $('zero').addEventListener('click', () => sync(0));
    $('test').addEventListener('click', () => { if (running || starting || continuous()) return; closeDesktopSettings(); cancelTurn(); draw(true); const g = version; testing = true; testTimer = setTimeout(() => { if (g !== version || !testing) return; const snap = svg.cloneNode(true), p = section() + 1; apply(page() ? renderPage(p) : renderScroll(p, true)); animateTurn(snap); testTimer = setTimeout(() => { if (g !== version) return; cancelTurn(); signature = ''; draw(true); }, (canAnimate() ? n('speed') : 0) + 1000); }, reduced() ? 0 : 350); });
    $('inst').addEventListener('change', () => { const p = presets[v('inst')]; if (p) { $('clef').value = p[1]; ranges(p[2]); $('trans').value = String(p[3]); $('tone').value = p[4]; } reset(); save(); }); $('clef').addEventListener('change', () => { $('inst').value = 'custom'; ranges(); reset(); save(); }); $('chance').addEventListener('input', () => { $('chanceval').textContent = v('chance') + '%'; }); for (const id of ['key', 'range', 'pattern', 'accidentals', 'chance', 'ties', 'slurs']) $(id).addEventListener('change', () => { reset(); save(); });
    for (const id of ['spacing', 'beams', 'names', 'format', 'bars', 'numbers', 'zoom', 'transition', 'speed', 'mode', 'barsper', 'systems']) $(id).addEventListener('change', () => { cancelTurn(); seen = -1; signature = ''; describe(); status(); draw(true); save(); }); for (const id of ['audio', 'lead', 'tone', 'trans']) $(id).addEventListener('change', () => { describe(); if (running) { pos = (clock() - anchor) / beat; updateActive(); stopSounds(); requeue(); } else if (!started) pos = initial(); draw(true); save(); }); $('vol').addEventListener('input', () => { $('volval').textContent = v('vol') + '%'; save(); }); $('metro').addEventListener('change', () => { $('accent').disabled = !c('metro'); save(); }); $('accent').addEventListener('change', save); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); save(); } });
    ranges('28,35'); restore(); $('bpm').textContent = v('tempo') + ' BPM'; $('chanceval').textContent = v('chance') + '%'; $('volval').textContent = v('vol') + '%'; sync(n('sync')); rhythms(); orient(); let dimensions = ''; if (window.ResizeObserver) { const ro = new ResizeObserver(() => { orient(); const key = paper.clientWidth + 'x' + paper.clientHeight; if (key !== dimensions) { dimensions = key; status(); draw(true); } }); ro.observe(app); ro.observe(paper); } window.addEventListener('resize', () => { orient(); draw(true); });
})();
