import base64
import json
import re
import urllib.request
import subprocess
import imageio_ffmpeg
import sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote

LIBRARIES = {
    'vsco': 'https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/master?recursive=1',
    'vcsl': 'https://api.github.com/repos/sgossner/VCSL/git/trees/master?recursive=1',
}
FOLDERS = {
    'piano': ('vsco', 'Keys/Upright Piano/'),
    'flute': ('vsco', 'Woodwinds/Flute/susNV/'),
    'piccolo': ('vsco', 'Woodwinds/Piccolo/Sus/'),
    'trombone': ('vsco', 'Brass/Tenor Trombone/sus/'),
    'basstrombone': ('vsco', 'Brass/OldTrombone/Sustain/'),
    'tuba': ('vsco', 'Brass/Tuba/sus/'),
    'bassoon': ('vsco', 'Woodwinds/Bassoon/sus/'),
    'oboe': ('vsco', 'Woodwinds/Oboe/Sus/'),
    'trumpet': ('vsco', 'Brass/Trumpet/sus/'),
    'clarinet': ('vsco', 'Woodwinds/Clarinet/susLong/'),
    'horn': ('vsco', 'Brass/F Horn/sus/'),
    'sax': ('vcsl', 'Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato/'),
}
def pitch(path):
    piano = re.search(r'Player_dyn\d+_rr\d+_(\d{3})\.wav$', path)
    if piano:
        key = int(piano[1])
        return 108 if key == 44 else 21 + key * 2
    match = re.search(r'[_-]([A-G])(#?)(-?\d)(?=[_.-])', path)
    if not match:
        return None
    return 12 * (int(match[3]) + 1) + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[match[1]] + bool(match[2])

def guitar_samples(folder):
    banks = {}
    names = 'C Db D Eb E F Gb G Ab A Bb B'.split()
    for key, patch in [('acoustic', 'acoustic_guitar_steel'), ('classical', 'acoustic_guitar_nylon'), ('electric', 'electric_guitar_clean')]:
        source = f'FluidR3_GM/{patch}-mp3.js'
        url = 'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/' + source
        with urllib.request.urlopen(url) as response:
            notes = dict(re.findall(r'"([^"]+)":\s*"data:audio/mp3;base64,([^"]+)"', response.read().decode()))
        banks[key] = []
        for midi in [*range(40, 83, 3), 83]:
            note = names[midi % 12] + str(midi // 12 - 1)
            path = folder / f'{key}-{midi}.mp3'
            path.write_bytes(base64.b64decode(notes[note]))
            banks[key].append(dict(midi=midi, file=path.name, source=source + '#' + note, library='FluidR3_GM'))
    return banks

sample_dir = Path('samples')
sample_dir.mkdir(exist_ok=True)
manifest_path = sample_dir / 'manifest.json'
if '--guitars-only' in sys.argv:
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    manifest.update(guitar_samples(sample_dir))
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    sys.exit()

for name, url in LIBRARIES.items():
    with urllib.request.urlopen(url) as response:
        LIBRARIES[name] = json.load(response)['tree']

RANGES = {'piano': (21, 108), 'flute': (60, 84), 'piccolo': (72, 96), 'trombone': (40, 80), 'basstrombone': (36, 76), 'tuba': (29, 70), 'bassoon': (36, 82), 'oboe': (58, 86), 'trumpet': (56, 88), 'clarinet': (48, 88), 'horn': (43, 84), 'sax': (42, 84)}
manifest = {}
for key, (library, folder) in FOLDERS.items():
    notes = defaultdict(list)
    for item in LIBRARIES[library]:
        path = item['path']
        if path.startswith(folder) and path.lower().endswith('.wav'):
            midi = pitch(path)
            if midi is not None:
                notes[midi].append(path)
    low, high = RANGES[key]
    candidates = sorted(notes)
    targets = list(range(low, high + 1, 6)) + [high]
    anchors = sorted({min(candidates, key=lambda p: abs(p - target)) for target in targets})
    manifest[key] = []
    for midi in anchors:
        path = sorted(notes[midi], key=lambda p: (len(p), p))[0]
        url = f'https://raw.githubusercontent.com/sgossner/{"VSCO-2-CE" if library == "vsco" else "VCSL"}/master/{quote(path)}'
        stem = f'{key}-{midi}'
        wav = sample_dir / f'{stem}.wav'
        destination = sample_dir / f'{stem}.mp3'
        if not destination.exists() or '--normalize' in sys.argv:
            if not wav.exists():
                print('Downloading', wav.name, flush=True)
                urllib.request.urlretrieve(url, wav)
            subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', '-y', '-i', str(wav), '-af', 'loudnorm=I=-18:TP=-1.5:LRA=11', '-ac', '1', '-b:a', '96k', str(destination)], check=True)
        if wav.exists():
            wav.unlink()
        manifest[key].append({'midi': midi, 'file': destination.name, 'source': path, 'library': library})
manifest.update(guitar_samples(sample_dir))
manifest_path.write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print('Downloaded', sum(len(items) for items in manifest.values()), 'samples')
