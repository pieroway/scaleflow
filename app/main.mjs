import { createSession } from './state.mjs?v=1.36.13';
import { createPractice } from './music/practice.mjs?v=1.36.14';
import { createControls, createLevels } from './settings/controls.mjs?v=1.36.14';
import { createElements } from './ui/elements.mjs?v=1.36.15';
import { buildSettings } from './settings/form.mjs?v=1.36.15';
import { installHints } from './settings/hints.mjs?v=1.36.15';
import { createDrawer } from './ui/drawer.mjs?v=1.36.15';
import { createPagination } from './display/pagination.mjs?v=1.36.15';
import { createRanges } from './settings/ranges.mjs?v=1.36.15';
import { createExercise } from './music/exercise.mjs?v=1.36.15';
import { createTimeline, createPlaybackActions } from './playback/actions.mjs?v=1.36.15';
import { createVisibility } from './settings/visibility.mjs?v=1.36.15';
import { createHeader } from './ui/header.mjs?v=1.36.15';
import { createHelp } from './ui/help.mjs?v=1.36.15';
import { createNavigation } from './display/navigation.mjs?v=1.36.15';
import { createCollection } from './library/collection.mjs?v=1.36.15';
import { bindSettings } from './settings/events.mjs?v=1.36.15';
import { createScore } from './score/setup.mjs?v=1.36.15';
import { createSound } from './playback/setup.mjs?v=1.36.15';
import { createDisplayModes } from './display/setup.mjs?v=1.36.15';
import { createPreferences } from './settings/setup.mjs?v=1.36.15';
import { bindPlayback } from './playback/start.mjs?v=1.36.15';
import { bindControls } from './ui/events.mjs?v=1.36.15';
import { startInterface } from './ui/startup.mjs?v=1.36.15';

/*
 * ScaleFlow keeps one active score. Generated exercises grow on demand, while songs
 * and saved passages supply a fixed set of bars. Both use the same event objects
 * for notation, highlighting and audio, so edits to one view can affect the others.
 *
 * Score positions are measured in beats. Playback converts them to audio seconds,
 * and layout converts them to screen coordinates. A display change must preserve
 * the musical position even when the number of bars per system changes.
 */
// Each factory publishes its callbacks before startup restores settings and draws the first score.
// Handlers that need a later factory read it from api when the event fires.
const session = createSession();
const elements = createElements();
const controls = createControls(session, elements.$);
const api = { session, ...elements, ...controls, ...createPractice(controls), ...createLevels(session, elements) };
const factories = [
    buildSettings,
    installHints,
    createDrawer,
    createTimeline,
    createPagination,
    createRanges,
    createExercise,
    createPlaybackActions,
    createVisibility,
    createHeader,
    createHelp,
    createNavigation,
    createCollection,
    bindSettings,
    createScore,
    createSound,
    createDisplayModes,
    createPreferences,
    bindPlayback,
];
for (const connect of factories) Object.assign(api, connect(api));

bindControls(api);
startInterface(api);
