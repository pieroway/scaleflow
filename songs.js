// Public-domain melody studies, Alfred Moffat, Our Old Nursery Rhymes (Augener, 1911).
// Source pages are the song IDs. https://www.gutenberg.org/ebooks/61009
// Uppercase = octave 4, lowercase = octave 5, digit = eighths. Spaces separate bars.
// The upper voice is extracted from the printed settings. 2/4 and 6/8 use doubled
// note values (4/4 and paired 3/4 bars). Sustain through short phrase-end rests.
/* exported songBook, songMelody */
const songBook = [
    {
        id: 29,
        title: 'Baa, Baa, Black Sheep',
        key: 'Eb',
        meter: 4,
        notes: 'E4E4 B4B4 c2d2e2c2 B8 A4A2A2 G4G4 F4F4 E8 B4B2B2 A4A2A2 G4G2G2 F6F2 B4B2B2 A2B2c2A2 G4F2F2 E8',
    },
    {
        id: 39,
        title: 'Dickory, Dickory Dock',
        key: 'D',
        meter: 3,
        notes: 'F2G2A2 A2B2c2 d6 d4F2 F2G2A2 A2B2c2 d6 d4A2 d4d2 c4c2 B4B2 A6 A2B2A2 G2F2E2 D6 D6',
    },
    {
        id: 17,
        title: 'Here We Go Round the Mulberry Bush',
        key: 'G',
        meter: 3,
        notes: 'G2G2G2 G4B2 d4B2 G4G2 A4A2 A4G2 F4E2 D6 G2G2G2 G4B2 d4B2 G4G1G1 A4A2 D2E2F2 G6 G6',
    },
    {
        id: 31,
        title: 'Humpty Dumpty',
        key: 'C',
        meter: 3,
        notes: 'E4G2 F4A2 G2A2B2 c6 E4G2 F4A2 G2E2C2 D6 E2E2G2 F2F2A2 G2A2B2 c4c1c1 e2d2c2 G2c2c2 d2c2B2 c6',
    },
    {
        id: 43,
        title: 'Jack and Jill',
        key: 'C',
        meter: 3,
        notes: 'G4G2 G4G2 c4c2 c4c2 d4d2 d4d2 e6 c6 G4G2 G4G2 A4A2 A4A2 G4F2 E4D2 C6 C6',
    },
    {
        id: 23,
        title: 'Mary, Mary, Quite Contrary',
        key: 'G',
        meter: 4,
        notes: 'd2d2B2B2 c2B1c1A2A2 B2B1B1d2B2 A6D2 E2F2G2D2 E2F2G2c2 B1B1B2A2A1A1 G8',
    },
    {
        id: 61,
        title: 'Polly Put the Kettle On',
        key: 'G',
        meter: 4,
        notes: 'd2e2d2c2 B2G2G4 A2B2A2G2 F2D2D4 d2e2d2c2 B2G2G2B2 E4F4 G8 B2G2c2A2 B2G2G4 c2E2A2G2 F2D2D4 B2G2c2A2 B2G2G2B2 E4F3F1 G8',
    },
    {
        id: 15,
        title: 'Three Blind Mice',
        key: 'D',
        meter: 3,
        notes: 'F6 E6 D6 D6 A6 G4G2 F6 F4A2 d4d2 c2B2c2 d4A2 A4A2 d2d2d2 c2B2c2 d4A2 A4A2 d2d2d2 c2B2c2 d2A2A2 A4G2 F6 E6 D6 D6',
    },
    {
        id: 47,
        title: 'Twinkle, Twinkle, Little Star (1911 tune)',
        key: 'G',
        meter: 4,
        notes: 'G3G1F2G2 E2G2D4 B2G2c2A2 G2F2G4 G3G1F2G2 E2G2D4 B2G2c2A2 G2F2G4 B3B1A2B2 c2B2A4 B3B1A2B2 c2B2A4 G3G1F2G2 E2G2D4 B2G2c2A2 G2F2G4',
    },
    {
        id: 45,
        title: 'Yankee Doodle',
        key: 'C',
        meter: 4,
        notes: 'c2c2d2e2 c2c2B2G2 c2c2d2e2 c4B2G2 c2c2d2e2 f2e2d2c2 B2G2A2B2 c4c4 A3B1A2G2 A2B2c4 G3A1G2F2 E4G4 A3B1A2G2 A2B2c2d2 e2c2d2B2 c4c4',
    },
];

function songMelody(song, key, clef, pitchFor) {
    const steps = 'CDEFGAB';
    const difference = steps.indexOf(key[0]) - steps.indexOf(song.key[0]);
    let shift = ((difference + 10) % 7) - 3;
    const pitches = [...song.notes.matchAll(/[A-Ga-g]/g)].map((m) => 'CDEFGABcdefgab'.indexOf(m[0]) + 28);
    if (Math.min(...pitches) + shift < 26) shift += 7;
    if (clef === 'bass') shift -= 14;
    const durations = new Set();
    let index = 0,
        low = Infinity,
        high = -Infinity;
    const bars = song.notes.split(' ').map((bar, number) => {
        const notes = [];
        let local = 0;
        for (const [, letter, units] of bar.matchAll(/([A-Ga-g])([1-8])/g)) {
            const degree = 28 + 'CDEFGABcdefgab'.indexOf(letter) + shift;
            low = Math.min(low, degree);
            high = Math.max(high, degree);
            const p = pitchFor(degree);
            // Split dotted values into the tied durations supported by ScaleFlow.
            let left = Number(units) / 2;
            while (left > 0) {
                const d = [4, 2, 1, 0.5].find((value) => value <= left);
                durations.add(d);
                notes.push({
                    i: index++,
                    p,
                    d,
                    local,
                    accidental: '',
                    slurEnd: null,
                    tieFrom: left < Number(units) / 2,
                    tieTo: left > d,
                });
                left -= d;
                local += d;
            }
        }
        if (local !== song.meter) throw new Error('Incomplete measure in ' + song.title);
        return { number, notes };
    });
    return { bars, range: low + ',' + high, durations: [...durations] };
}
