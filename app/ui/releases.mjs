// One entry per release, shared by Help and the update dialog.
const releaseNotes = [
    ['1.38.45', 'Refresh the full Help version history whenever Help opens.'],
    ['1.38.44', 'Keep Help release notes bundled for reliable offline use.'],
    ['1.38.42', 'Keep Help version history current with the latest release notes.'],
    ['1.38.41', 'Add spacing before lists in Help and New Updates dialogs.'],
    ['1.38.40', 'Move Theme into its own settings section.'],
    ['1.38.39', 'Group instruments by family in the instrument selector, with Strings first.'],
    ['1.38.38', 'Combine the instrument guidance into one settings hint.'],
    ['1.38.37', 'Add a Beginner hint for Piano instrument settings.'],
    ['1.38.36', 'Move Damper pedal to Piano instrument settings and default to Cut off.'],
    ['1.38.35', 'Align guitar chord TAB stacks with six-string chord diagrams.'],
    ['1.38.34', 'Hide interaction overlays in score snapshots.'],
    ['1.38.33', 'Embed theme colors and notation font in report snapshots.'],
    ['1.38.32', 'Use fixed ZIP records for reliable report downloads.'],
    ['1.38.31', 'Show report sending and completion states in the dialog.'],
    ['1.38.30', 'Prevent duplicate bug report submissions.'],
    ['1.38.29', 'Match the bug report dialog to the selected theme.'],
    ['1.38.28', 'Keep Report a bug inside the scrollable settings sections.'],
    ['1.38.27', 'Place Report a bug with the Start New Session actions.'],
    ['1.38.26', 'Use a dedicated bug report dialog with required description.'],
    ['1.38.25', 'Ask for a bug description before submitting a report.'],
    ['1.38.24', 'Fixed ZIP archives rejected by Windows.'],
    ['1.38.23', 'Updated diagnostic report guidance for direct uploads.'],
    ['1.38.22', 'Allow local development origins for diagnostic uploads.'],
    ['1.38.21', 'Show diagnostic upload errors for easier troubleshooting.'],
    ['1.38.20', 'Show the report reference after a successful upload.'],
    ['1.38.19', 'Send diagnostic ZIP reports to a secure intake endpoint.'],
    ['1.38.18', 'Added guidance beside the diagnostic report button.'],
    ['1.38.17', 'Fixed ZIP structure in emailed diagnostic reports.'],
    ['1.38.16', 'Open Gmail compose directly for desktop bug reports.'],
    ['1.38.15', 'Download bug reports as ZIP files and open a prefilled email draft.'],
    ['1.38.14', 'Show diagnostic report text when clipboard access is unavailable.'],
    ['1.38.13', 'Fixed diagnostic reports failing before opening GitHub.'],
    ['1.38.12', 'Use a same-tab fallback when popups are blocked.'],
    ['1.38.11', 'Open diagnostic reports directly on iPhone.'],
    ['1.38.10', 'Improved diagnostic report opening on iPhone.'],
    ['1.38.9', 'Added a review-first diagnostic report for testing issues.'],
    ['1.38.8', 'Repeat keeps the score still when all selected measures are visible.'],
    ['1.38.7', 'Apple theme footer buttons have more room around their labels on small screens.'],
    [
        '1.38.6',
        'Continuous scrolling keeps the score scale steady as new bars appear and redraws fewer notes during playback.',
    ],
    ['1.38.5', 'On desktop, Start, Pause and Resume appear to the right of the tempo controls.'],
    ['1.38.4', 'Professional is now the default theme. Your saved theme stays selected.'],
    ['1.38.3', 'Practice and save passages at tempos up to 300 BPM.'],
    ['1.38.2', 'Score padding is now 10 pixels on mobile and 20 pixels on desktop.'],
    ['1.38.1', 'Added 20 pixels of space around the score in every display mode.'],
    [
        '1.38.0',
        'Choose Professional under Notation in Settings for a minimalist layout with navy controls and subtle borders.',
    ],
    [
        '1.37.0',
        'Choose Apple under Notation in Settings for rounded controls and automatic light and dark appearances. The score stays on white paper.',
    ],
    ['1.36.19', 'Themes now control colors throughout notation, TAB, chord diagrams and playback markers.'],
    ['1.36.18', 'Organized Classic and Grayscale styles separately while keeping saved theme preferences.'],
    ['1.36.17', 'Simplified exercise generation and range settings and expanded offline checks.'],
    ['1.36.16', 'Standardized module interfaces and added checks for conflicting controls at startup.'],
    ['1.36.15', 'Separated app startup from settings, navigation, practice and playback controls.'],
    ['1.36.14', 'Organized the app modules by responsibility to simplify future updates.'],
    ['1.36.13', 'Centralized practice session state and how settings are saved and restored.'],
    ['1.36.12', 'The metronome follows a non-repeating song or passage through its final beat at any tempo.'],
    ['1.36.11', 'The test suite now imports the same modules used by the browser.'],
    ['1.36.10', 'Separated exercise generation and music theory from the interface for independent testing.'],
    ['1.36.9', 'Separated score generation, playback, settings and passage handling into documented functions.'],
    ['1.36.8', 'Shared score reset and passage handling now keep exercise and playback controls consistent.'],
    ['1.36.7', 'Added automated code style and quality checks for development.'],
    ['1.36.6', 'Reloading the app now preserves your last saved passage selection.'],
    ['1.36.5', 'Desktop dropdown arrows now match the inset of the text on the left.'],
    ['1.36.4', 'Desktop dropdown arrows now sit 15 pixels from the right edge.'],
    ['1.36.3', 'Desktop dropdown arrows now sit farther from the right edge in both themes.'],
    [
        '1.36.2',
        'The header dropdown switches between Song and Saved passage with Music source. Save / Load is also available for loading passages.',
    ],
    ['1.36.1', 'Switch songs or saved passages directly above the score using the new Song or Passage dropdown.'],
    [
        '1.36.0',
        'Choose Song library under Music source for ten public-domain melodies. Change the written key, play with TAB on guitar, or repeat a passage.',
    ],
    [
        '1.35.2',
        'In Mixed guitar practice, chord names now sit just above the staff or TAB, aligned with the notes even when diagrams are staggered.',
    ],
    [
        '1.35.1',
        'Continuous and Vertical Shuffle keep the current system and the next one in view, even at fast tempos. Tall systems scale down when needed to fit both.',
    ],
    [
        '1.35.0',
        'Mixed guitar diagrams now show strumming arrows and beat counts. The current stroke lights up during playback or when you tap a chord.',
    ],
    [
        '1.34.12',
        'Hints start on for Beginner and off for Intermediate and Expert. Your choice is saved separately for each level.',
    ],
    [
        '1.34.11',
        'Desktop Settings sections have clearer borders and more space beside the scrollbar. Restored the previous mobile drawer layout.',
    ],
    ['1.34.10', 'Settings sections and controls now fit narrow drawers without horizontal scrolling.'],
    ['1.34.9', 'Settings section headers leave room for the scrollbar and wrap long summaries inside the drawer.'],
    ['1.34.8', 'Added more space to the right of each section chevron in Settings.'],
    ['1.34.7', 'Added space between the measures and systems dropdowns and their hint in Layout.'],
    [
        '1.34.6',
        'Settings chevrons point down to expand and up to collapse, including Audio sync. They rotate briefly unless you prefer reduced motion.',
    ],
    [
        '1.34.5',
        'Turn on Hints in the Settings header to see explanations beside the controls. ScaleFlow remembers your choice.',
    ],
    [
        '1.34.4',
        'Help and the printable guitar guides explain which 17 open chords you can practice and how they differ from the movable triads in the fretboard studies.',
    ],
    ['1.34.3', 'Start and Resume now position and highlight the current note before the count-in begins.'],
    [
        '1.34.2',
        'Continuous and Vertical Shuffle use enabled whole notes and whole-bar rests to give the score time to scroll and keep the current system near the upper third.',
    ],
    [
        '1.34.1',
        'Continuous and Vertical Shuffle now jump directly to the current staff when you change display mode or measures per system, before playback resumes.',
    ],
    [
        '1.34.0',
        'Choose Beginner, Intermediate or Expert at the top of Settings. Each level reveals more controls while keeping your exercise and preferences.',
    ],
    [
        '1.33.0',
        'Settings now starts with instrument and practice mode. Expand Melody, Chords, Rhythm, Layout, Notation and Sound, or collapse them to see live summaries. Mixed practice previews when chords will play.',
    ],
    [
        '1.32.1',
        'Page mode aligns barlines across systems in Equal measures and Proportional spacing. Mixed exercises now align beats in Proportional spacing.',
    ],
    [
        '1.32.0',
        'Choose Mixed notes and chords under Piano practice to alternate single notes with major or minor triads. Set how often chords appear, how many to play, their placement and duration.',
    ],
    [
        '1.31.0',
        'Choose Piano → Piano practice → Chords for all 24 major and minor triads in root position. Practice a single chord, a set or a shuffled sequence with stacked notation and sampled playback.',
    ],
    [
        '1.30.3',
        'Open Help → Chords for a printable one-page chart of all 17 guitar chords, with fingerings and note names.',
    ],
    ['1.30.2', 'Added space between Help text, study links and the section dividers on all three tabs.'],
    ['1.30.1', 'Find guitar TAB instructions, fretboard exercises and printable studies in Help → Tabs.'],
    [
        '1.30.0',
        'Choose whole, half, quarter, eighth or sixteenth-note strumming in Chords and Mixed guitar practice. Each chord starts a new stroke.',
    ],
    ['1.29.1', 'TAB and grand staff systems now have a small left margin matching the right margin.'],
    [
        '1.29.0',
        'Mixed chords last at least one beat while melodies can use sixteenth notes. Try sixteenth-note down-up strumming in Chords or Mixed mode.',
    ],
    [
        '1.28.1',
        'At 30% horizontal spacing, measures are another third narrower. Closely spaced chord diagrams alternate between two rows.',
    ],
    [
        '1.28.0',
        'Choose up to four chords per selected measure in Mixed notes and chords. Place them at the start, at the end or in random positions.',
    ],
    ['1.27.3', 'Horizontal scrolling keeps chord diagrams large and the same size at every spacing setting.'],
    ['1.27.2', 'At 30% horizontal spacing, proportional measures are one-third narrower.'],
    [
        '1.27.1',
        'Horizontal spacing now goes down to 30% for more compact proportional measures, with smaller chord diagrams at tight spacing.',
    ],
    [
        '1.27.0',
        'Proportional horizontal scrolling adapts measure widths to your selected rhythms. Adjust Horizontal spacing to fit more music on screen or spread notes out.',
    ],
    ['1.26.2', 'Horizontal guitar chord diagrams follow the beat in 3/4 when chords change on beats 1 and 3.'],
    [
        '1.26.1',
        'Horizontal scrolling with Proportional spacing keeps measures equally wide and positions notes and mixed chords by beat, including across barlines.',
    ],
    [
        '1.26.0',
        'Choose Sampled instrument for steel-string acoustic, nylon-string classical and clean electric guitar. The samples work for single notes, chords, strumming and picking.',
    ],
    [
        '1.25.4',
        'Measure numbers now sit above the opening barline in both full fretboard views and their printable PDFs.',
    ],
    [
        '1.25.3',
        'Switch the full fretboard study to TAB only for larger fret numbers, beat counts and a printable TAB sheet in Help → Chords.',
    ],
    [
        '1.25.2',
        'Practice frets 0–19 with a printable guitar study in Help → Chords. Guitar practice now reaches fret 19 on the high E string.',
    ],
    [
        '1.25.1',
        'Open Help → Chords for a beat-by-beat guide to chord placement, frequency and duration, plus diagrams and playing patterns.',
    ],
    [
        '1.25.0',
        'Practice single notes and chords together in guitar exercises. Read chord symbols, stacked notes and TAB numbers, with optional finger diagrams.',
        'Choose how often chords appear, where they land and how long they last. Use one chord, a chord set or a progression.',
        'Save and reload mixed passages with their original notes, chords and timing.',
    ],
    [
        '1.24.0',
        'Choose downstrokes, alternating strokes or syncopated strumming in guitar chord practice.',
        'Try three arpeggios with numbered picking instructions. A moving highlight follows the rhythm.',
        'Tap a diagram to hear the pattern. Save / Load keeps the pattern with your chords.',
    ],
    ['1.23.1', 'Help now organizes earlier releases by feature, with fixes grouped under the feature version.'],
    [
        '1.23.0',
        'What’s New collects all missed changes under the version you just installed.',
        'Help groups the full change history by minor version. Expand a version to read its changes.',
    ],
    [
        '1.22.0',
        'Practice guitar chords by key and difficulty, choose your own set or follow a progression.',
        'Shuffle chords or play them in order, changing every beat, two beats or measure.',
        'Save and reload the exact chord order and timing of a passage.',
    ],
    [
        '1.21.0',
        'Choose a guitar and switch Guitar practice to Chords. Learn 17 open shapes with numbered diagrams, tap to hear a chord or play along one measure at a time.',
    ],
    [
        '1.20.0',
        'Choose position-based, full fretboard or lowest-fret fingering. Practice major and minor pentatonic scales with larger TAB numbers and evenly spaced beats.',
    ],
    [
        '1.19.2',
        'Guitar TAB now pairs a bold six-string staff with aligned standard notation. Choose TAB only for a single staff.',
    ],
    [
        '1.19.1',
        'Guitar exercises cycle through alternate strings and frets for each pitch. Choose Chromatic to practice every position in your fret range.',
    ],
    [
        '1.19.0',
        'Practice single notes on acoustic, classical or clean electric guitar. Choose standard notation, TAB or both and set your fret range.',
    ],
    ['1.18.1', 'Grayscale buttons now take up less space. Both themes highlight the current note or rest in red.'],
    [
        '1.18.0',
        'Choose Classic or Grayscale under Display. Grayscale uses square corners and outlines the current note or rest.',
    ],
    ['1.17.7', 'On mobile, countdown numbers sit slightly lower in the green circle.'],
    ['1.17.6', 'On mobile, highlighted noteheads grow away from the stem so stems and beams stay in place.'],
    [
        '1.17.5',
        'The extra space below the footer buttons now applies only on desktop. Mobile keeps its compact layout.',
    ],
    ['1.17.4', 'More space below the footer buttons makes them easier to reach near the bottom of the screen.'],
    [
        '1.17.3',
        'The header shows the instrument and whether the sound is sampled or synthesized. Adjusting your written range keeps the selected instrument.',
    ],
    ['1.17.2', 'In landscape, Settings sits beside Help to the right of the tempo controls.'],
    ['1.17.1', 'In landscape, Help sits directly to the right of the tempo controls.'],
    ['1.17.0', 'What’s New shows only changes since your last visit. Find the full version history in Help.'],
    ['1.16.1', 'Piano and Piano-like sounds give each pitch a distinct attack under a slur.'],
    [
        '1.16.0',
        'Play along connects slurred pitches with a continuous synthesized tone or a crossfade between samples.',
    ],
    ['1.15.3', 'Highlighted notes grow away from the stem so beams and tie curves stay in place.'],
    ['1.15.2', 'Enlarged noteheads are now 25% larger than normal.'],
    ['1.15.1', 'Countdown numbers sit closer to the center of the green circle.'],
    ['1.15.0', 'Choose clicks, a visible countdown or both for Start and Resume under Audio.'],
    ['1.14.2', 'Stems, flags and beams stay connected to enlarged notes.'],
    ['1.14.1', 'Half-note stems meet the edge of the enlarged notehead.'],
    ['1.14.0', 'Turn on Enlarge highlighted notes in Display to follow playback more easily.'],
    ['1.13.2', 'Intelligent scroll can advance during a whole note or whole-bar rest anywhere in a system.'],
    ['1.13.1', 'Intelligent scroll is now an option within Vertical Shuffle.'],
    ['1.13.0', 'Intelligent scrolling uses long notes and rests at the end of a system to move the score.'],
    ['1.12.1', 'Horizontal scroll fills the available width on single and grand staves.'],
    ['1.12.0', 'Choose Grand staff under Instrument to practice one melody across bass and treble clefs.'],
    ['1.11.0', 'Display note names or rhythm counts below the staff, or leave the space blank.'],
    ['1.10.2', 'Accidentals beside notes match the size of the key signature.'],
    [
        '1.10.1',
        'Key signatures align with their staff positions, and accidentals beside notes are smaller.',
        'Preview audio mode was removed. Play along still highlights the current note.',
    ],
    ['1.10.0', 'While paused in a vertical mode, double-click or double-tap a measure to resume from there.'],
    [
        '1.9.0',
        'Vertical Shuffle moves the second-to-last visible system to the top. Adjust the duration and preview the move in Display.',
    ],
    ['1.8.1', 'Continuous scrolling starts smoothly when you reach the third system.'],
    [
        '1.8.0',
        'Scroll through a continuous stack of systems. Scroll back to move playback to the top visible system.',
    ],
    [
        '1.7.8',
        'Choose Horizontal scroll in portrait and rotate after closing Settings.',
        'The Settings collapse control works with any expanded section.',
    ],
    ['1.7.7', 'The update dialog has more space around the release notes.'],
    ['1.7.6', 'Ghost key signatures appear on every system.'],
    ['1.7.5', 'Scrollbars no longer cover the music.'],
    ['1.7.4', 'Return to Page mode directly from the rotate-device prompt.'],
    ['1.7.3', 'The PLAY marker leaves more room to see recently played notes.'],
    ['1.7.2', 'Horizontal scroll follows a single continuous system and hides page layout controls.'],
    ['1.7.1', 'The rotate-device prompt has a solid backdrop.'],
    [
        '1.7.0',
        'Horizontal scroll centers the staff in landscape and keeps page settings separate.',
        'Page flip and Slide left transitions were removed.',
    ],
    ['1.6.2', 'Page navigation arrows have consistent shapes across devices.'],
    ['1.6.1', 'Page arrows align more closely on mobile.'],
    ['1.6.0', 'Ghost key practice fades the key signature and shows reminders beside notes.'],
    ['1.5.5', 'New installations start at 100 BPM.'],
    ['1.5.4', 'Help shows the installed version. In portrait, Help sits beside the tempo controls.'],
    ['1.5.3', 'Help and Start align more closely in portrait on phones.'],
    ['1.5.2', 'The iPhone header clears the status area.'],
    ['1.5.1', 'ScaleFlow checks for updates at launch and remembers dismissed notices.'],
    ['1.5.0', 'What’s New introduces release notes. The playback indicator keeps moving through saved repeats.'],
    ['1.4.1', 'Playback and mobile layout fixes.'],
    ['1.4.0', 'Improved piano playback and passage practice.'],
    ['1.3.0', 'Added sampled instruments and refined notation playback.'],
    ['1.2.0', 'Revisit pages, repeat passages by page, practice whole-bar rests and open Help within ScaleFlow.'],
    ['1.1.4', 'Page layout fits more systems using the rendered staff height.'],
    ['1.1.3', 'Notation adapts to available space, with simpler settings on mobile.'],
    ['1.1.2', 'Desktop Settings opens by button, and playback follows the selected tempo more closely.'],
    ['1.1.1', 'Each layout shows one Settings button and returns focus to it when you close Settings.'],
    ['1.1.0', 'Settings remembers which sections you expanded.'],
    [
        '1.0.0',
        'Practice sight-reading for wind instruments with a generated score and adjustable tempo.',
        'Install ScaleFlow on your device, save your settings and practice offline.',
    ],
];
const featureNames = {
    '1.0': 'First release',
    1.1: 'Saved settings',
    1.2: 'Page history and repeats',
    1.3: 'Sampled instruments',
    1.4: 'Piano and passage practice',
    1.5: 'Update notices',
    1.6: 'Ghost key signatures',
    1.7: 'Horizontal scrolling',
    1.8: 'Continuous scrolling',
    1.9: 'Vertical Shuffle',
    '1.10': 'Resume from a measure',
    1.11: 'Rhythm counts and note names',
    1.12: 'Grand staff',
    1.13: 'Intelligent scrolling',
    1.14: 'Enlarged noteheads',
    1.15: 'Count-in options',
    1.16: 'Slur playback',
    1.17: 'Version history',
    1.18: 'Grayscale theme',
    1.19: 'Guitar and TAB',
    '1.20': 'Guitar fingering and pentatonic scales',
    1.21: 'Chord diagrams',
    1.22: 'Chord exercises',
    1.23: 'Grouped release notes',
    1.24: 'Strumming and arpeggios',
    1.25: 'Mixed guitar notes and chords',
    1.26: 'Sampled guitars',
    1.27: 'Adjustable horizontal spacing',
    1.28: 'Multiple chords in mixed guitar practice',
    1.29: 'Sixteenth-note strumming',
    '1.30': 'Guitar strumming durations',
    1.31: 'Piano chords',
    1.36: 'Song library',
    1.37: 'Apple theme',
    1.38: 'Professional theme',
    1.35: 'Mixed guitar strumming arrows',
    1.34: 'Settings levels',
    1.33: 'Simpler settings',
    1.32: 'Mixed piano practice',
};
// Frozen mapping for browsers that saw the original 1.1.x builds.
// Each row lists the original patch numbers in new patch order, starting at .0.
const legacyPatches = {
    1.1: [0, 1, 2, 3, 4],
    1.2: [5],
    1.3: [13],
    1.4: [16, 20],
    1.5: [40, 41, 42, 43, 44, 46],
    1.6: [51, 52, 54],
    1.7: [57, 58, 59, 60, 61, 62, 63, 64, 65],
    1.8: [66, 67],
    1.9: [68],
    '1.10': [71, 72, 73],
    1.11: [74],
    1.12: [75, 76],
    1.13: [77, 78, 79],
    1.14: [80, 81, 82],
    1.15: [83, 84, 85, 86],
    1.16: [87, 88],
    1.17: [89, 90, 91, 92, 93, 94, 95, 96],
    1.18: [97, 98],
    1.19: [99, 100, 101],
    '1.20': [102],
    1.21: [103],
    1.22: [104],
    1.23: [105],
};
function historyVersion(seen) {
    if (!seen.startsWith('1.1.')) return seen;
    const patch = Number(seen.split('.')[2]);
    let result = '1.1.0';
    for (const [minor, originals] of Object.entries(legacyPatches)) {
        for (let i = 0; i < originals.length; i++) {
            if (originals[i] > patch) return result;
            result = minor + '.' + i;
        }
    }
    return result;
}
const validVersion = (value) => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);
function compareVersions(a, b) {
    const left = a.split('.').map(Number),
        right = b.split('.').map(Number);
    return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}
function releasesBetween(previous, current, releases = releaseNotes) {
    return releases.filter(
        ([version]) =>
            compareVersions(version, current) <= 0 && (!previous || compareVersions(version, previous) > 0)
    );
}
function changesBetween(previous, current, releases = releaseNotes) {
    return releasesBetween(previous, current, releases).flatMap(([, ...changes]) => changes);
}
function minorHistory(releases) {
    const groups = new Map();
    for (const [version, ...changes] of releases) {
        const minor = version.slice(0, version.lastIndexOf('.'));
        if (!groups.has(minor)) groups.set(minor, []);
        groups.get(minor).push(...changes);
    }
    return groups;
}
export {
    featureNames,
    historyVersion,
    validVersion,
    compareVersions,
    releasesBetween,
    changesBetween,
    minorHistory,
    legacyPatches,
    releaseNotes,
};
