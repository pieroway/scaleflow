import { createTheme } from './ui/theme.mjs?v=1.38.57';
import { connectModules } from './modules.mjs?v=1.36.16';
import { createSession } from './state.mjs?v=1.36.13';
import { createPractice } from './music/practice.mjs?v=1.36.14';
import { createControls, createLevels } from './settings/controls.mjs?v=1.36.16';
import { createElements } from './ui/elements.mjs?v=1.36.15';
import { createSettingsForm } from './settings/form.mjs?v=1.38.41';
import { createDrawer } from './ui/drawer.mjs?v=1.36.16';
import { createPagination } from './display/pagination.mjs?v=1.36.15';
import { createRanges } from './settings/ranges.mjs?v=1.36.17';
import { createExercise } from './music/exercise.mjs?v=1.36.17';
import { createTimeline, createPlaybackActions } from './playback/actions.mjs?v=1.38.3';
import { createVisibility } from './settings/visibility.mjs?v=1.38.38';
import { createHeader } from './ui/header.mjs?v=1.36.16';
import { createHelp } from './ui/help.mjs?v=1.38.45';
import { createNavigation } from './display/navigation.mjs?v=1.36.19';
import { createCollection } from './library/collection.mjs?v=1.38.3';
import { createSettingsEvents } from './settings/events.mjs?v=1.38.3';
import { createScoreRenderer } from './score/setup.mjs?v=1.38.9';
import { createAudioPipeline } from './playback/setup.mjs?v=1.36.16';
import { createDisplayModes } from './display/setup.mjs?v=1.38.9';
import { createPreferences } from './settings/setup.mjs?v=1.38.3';
import { createPlaybackControls } from './playback/start.mjs?v=1.36.16';
import { createDebug } from './ui/debug.mjs?v=1.38.35';
import { bindControls } from './ui/events.mjs?v=1.36.16';
import { startInterface } from './ui/startup.mjs?v=1.36.16';

/*
 * ScaleFlow keeps one active score. Generated exercises grow on demand, while songs
 * and saved passages supply a fixed set of bars. Both use the same event objects
 * for notation, highlighting and audio, so edits to one view can affect the others.
 *
 * Score positions are measured in beats. Playback converts them to audio seconds,
 * and layout converts them to screen coordinates. A display change must preserve
 * the musical position even when the number of bars per system changes.
 */
const api = connectModules(createSession(), [
    createElements,
    createControls,
    createPractice,
    createLevels,
    createSettingsForm,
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
    createSettingsEvents,
    createTheme,
    createScoreRenderer,
    createAudioPipeline,
    createDisplayModes,
    createPreferences,
    createPlaybackControls,
    createDebug,
]);

bindControls(api);
startInterface(api);
