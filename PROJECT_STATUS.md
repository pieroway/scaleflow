# Project status

Updated January 1, 2027. Workspace is C:\github\clefstride.com on Windows/PowerShell.

## Repository rename

The GitHub repository is pieroway/clefstride.com, and the local folder has been
renamed to C:\github\clefstride.com. Origin tracks the active feature branch.
The application package name need not change for the repository rename.

## Goal and branch

Replace the ScaleFlow interface with the verified ClefStride layout. Branding is
“♫ ClefStride” with “Read. Play. Progress.” underneath.
The new application is developed independently in ScaleFlow-Layout-Map.html.
Eventually its completed contents will replace index.html after all integrations
and regression checks succeed.

- Active branch is feature/professional-desktop-layout.
- main and last-known origin/main are at 39c4e61, “Fix cached release asset version”.
- The implementation commit before this session was 08f3add, “Tighten and
  lighten settings grip dots”. The latest implementation commit is 6be174c,
  “Move Theme last and restore settings gap”.
- The earlier phase 1 checkpoint is b71761c.
- That checkpoint preserves the full earlier iframe experiment, including its
  simulated controls and renderer integration.
- The standalone/settings/rendering/playback work was committed as 09aaaeb and
  pushed with handoff commit aa08cdc to origin/feature/professional-desktop-layout
  after the user specifically approved those two commits.
- On January 1, the user authorized pushing all six newer local commits, ending
  at 08f3add, to origin/feature/professional-desktop-layout. The push succeeded.
- On January 1, the user authorized pushing the seven subsequent local commits,
  ending at 6be174c, to origin/feature/professional-desktop-layout. The push
  succeeded.
- The user authorizes local commits for each major change after testing it.
  Stage only files belonging to that tested change. Do not push further commits
  or merge without the user's approval.
- Preserve untracked screenshots/ and ScaleFlow-Layout-Map - Copy.html; neither
  belongs to the current implementation commit. endofsessionprompt is now tracked
  and contains only the session restart instructions.

## Run and compare

Run from the project root with python -m http.server 8000 --bind 127.0.0.1.

- Original application is http://127.0.0.1:8000/
- Standalone application is http://127.0.0.1:8000/ScaleFlow-Layout-Map.html
- The old /?layoutTest=1 route redirects to the standalone application.

The authoritative original layout reference was supplied by the user at
C:\Users\alanp\Downloads\ScaleFlow-Layout-Map.html. The project copy has evolved
into the new application. Earlier ScaleFlow-Studio.html in Downloads is a visual
reference, not the current implementation.

## Current implementation

Phase 1 checkpoint is complete. Phase 2 standalone structure is complete.
Phase 3 settings integration and targeted verification are complete, with the
limitations below. Phase 4 generated score rendering is connected. Phase 5
generated-exercise playback and shared vertical display follow are connected;
extended browser playback checks passed, while manual audio listening and full
regression verification are still pending.

The standalone page has one DOM, its own stylesheet and entry module. It has no
iframe, hidden original application, or runtime copying of controls from index.html.
The shared settings form builder generates controls directly into the intended
cells. Most static controls are literal HTML in the standalone document.

Implemented features include

- Full-width header with branding, session metadata and right-aligned actions.
- Practice toolbar, score viewport and footer beside a resizable settings panel.
- Settings header and footer around the settings content.
- Distinct cell background colors, faded 50% initially. Theme contains a live
  Background fade slider from original color at 0% to white at 100%.
- Metadata has 20px left padding. Branding is left-aligned. Offline label is centered.
- Start button is approximately 100 by 30px at desktop size.
- Drawer open/close and pointer/keyboard resizing. The settings divider matches
  the 3px white grid gaps across its full width and has three light-gray 2px
  grip dots with 2px spacing. The bar turns gray after half a second of mouse
  hover before dragging is enabled.
  Its 20px hit area does not widen the grid; touch and arrow-key resizing remain
  immediate.
- Narrow portrait viewports fill the screen with the practice workspace. Settings
  slides up as a bottom sheet over the score, leaving the paper at full height.
- Beginner/Intermediate/Expert levels, per-level Hints, accordion toggles,
  expand/collapse-all and a scrollable section container.
- Instrument & source contains all former general-setup controls as a fixed
  section at the top of the shared settings-sections scroll container. Its
  header summarizes the active instrument, music source and practice mode or
  library song. Expand/collapse-all acts only on the sections below it. The
  gap below Settings level uses its original spacing.
- Theme is the final settings section, after Sound. The shared form builder
  supplies this order to both entry points.
- Shared settings restoration, ranges, conditional visibility and summaries.
- Generated exercises rendered by the existing generator and notation pipeline.
- Musical settings regenerate music. ResizeObserver reflows the score when the
  viewport changes, without intentionally regenerating its musical contents.
- Piano and guitar Mixed mode have been exercised in page, continuous and
  horizontal display modes.
- Generated exercises now use the existing timeline, scheduler, audio pipeline and
  transport. Start, count-in, pause, resume, live tempo, metronome scheduling and
  score highlighting are connected. Changing musical settings cancels the prior
  transport and starts a fresh generated exercise. Resize keeps the current music.
- The standalone now uses shared display modules for vertical viewport windowing,
  continuous follow, smart scroll, shuffle animation, scroll holds and user scroll
  seeking. Shuffle preview restores its origin on Start. Page and horizontal modes
  continue using the renderer and a small horizontal note-follow adapter.

## Important files

- ScaleFlow-Layout-Map.html defines the permanent candidate hierarchy.
- styles/themes/layout-map.css owns its grid and control appearance. Imports the
  shared classic palette and score CSS, but not the legacy layout styles.
- app/ui/layout-map.mjs initializes the standalone form, state, persistence,
  settings interactions, tempo display and drawer.
- app/ui/layout-score.mjs connects shared generation, pagination and rendering.
- app/ui/layout-playback.mjs connects the live score to shared playback modules.
- app/settings/form.mjs exports settingsMarkup() for both entry points.
- app/settings/hints.mjs exports describeSettings() independently of legacy listeners.
- app/settings/storage.mjs exports restorePreferences() independently of passage loading.
- app/ui/startup.mjs still initializes the original app and redirects the old test URL.
- app/main.mjs remains the original application composition root.

## Persistence

The original preference key is scaleflow.settings.v1. The standalone page reads
scaleflow.settings.v1.layout first and falls back to the original key. It writes
only the .layout key. No saved passage data should be overwritten by the preview.
This is a temporary development isolation decision. Decide and verify final
preference migration when replacing index.html.

The isolated preferences currently include ordinary controls, durations, levels,
per-level hints, expanded sections, background fade and page layout preferences.
Do not assume drawer width is persisted; its current handler only changes CSS.
Browser tests changed isolated settings, so their current values may differ from defaults.

## Limitations and known issues

- Repeat, Save/Load, Help, New Session and Report a bug remain disabled where
  their real integrations are pending. Previous fake playback/dialog behavior
  was removed in Phase 2.
- Repeat marks remain absent because Repeat is not integrated. The shared scroll
  hold callback is now passed into generated exercise creation, but regeneration
  occurs only when musical settings change. Switching display modes retains the
  current music, so already generated bars keep their existing note/rest plan.
  Playback across all display modes needs longer visual and audio verification.
- Horizontal score follow remains a standalone adapter. Full display navigation
  parity, including page browsing and touch-specific interactions, is pending.
- Song library and saved passage rendering are pending. Choosing a nongenerated
  source clears the SVG. The explanation is only in its accessible label today,
  which should be made visibly understandable before release.
- Several controls require later engine integration. Settings should not be
  described as fully equivalent to the original app until all are verified.
- Theme selection is restored, saved and applied as a data attribute, but the
  standalone stylesheet keeps its color-coded appearance. Other theme appearances
  are not integrated yet.
- The standalone footer says Layout preview. Offline installation and the service
  worker asset list are not integrated for this entry point.
- The user reported missing music and confirmed it was a cache issue. The original
  service worker uses cache-first assets. Inspect loaded assets/worker before
  diagnosing a layout regression. Do not automatically clear saved user data.
- Original professional-desktop.css contains the old conflicting layout overrides.
  Do not import it into the standalone layout.
- Mobile portrait uses an overlay bottom sheet; narrow landscape retains the
  earlier grid layout. Broader responsive refinement remains a later phase.

## Verification so far

Latest checks passed all 39 tests and ESLint using npm.cmd test --silent and
npm.cmd run lint --silent after the playback adapter was added. The final status
label update was checked in Chrome; rerun both commands after future edits.
Chrome checks covered actual accordion heights, Hints/level switching, crossed
fret limits, generated piano/guitar scores, tempo and settings persistence, and
desktop/mobile fit. The original entry point was also checked for rendered score paths.
These checks are targeted, not comprehensive end-to-end coverage.

January 1 Phase 5 Chrome checks used a fresh local server and isolated Chrome
profile. Trusted clicks showed count-in, Playing with one highlighted note,
Paused at the retained beat, resume count-in, and guitar playback through a tempo
change and mobile resize. Piano notes rendered in all four display modes; piano
chords and acoustic guitar chords rendered. One invalid instrument value in an
automation probe caused an expected settings exception; using a valid acoustic
option produced zero page exceptions. At 1440x900 with Settings open, the paper
was 861x681px and drawer 531x837px; with Settings closed paper was 1418x681px.
At 390x844, paper was 374x429px with Settings closed and open; the open drawer
stacked below at 384x456px, with no horizontal page overflow. Screenshots were
inspected from the temporary browser profile, not stored in screenshots/.

Chrome automation used chrome-remote-interface, already available in node_modules,
with a separate Chrome profile at C:\temp\scaleflow-map-9347 and debugging port 9347.
Discover running sessions first; the browser and HTTP server may need restarting.
Use non-headless Chrome when possible. Close update dialogs before screenshots.
Force a painted frame before measuring after emulated resize; earlier CDP
measurements sometimes preceded ResizeObserver/paint.

January 1 shared display integration: npm.cmd test --silent passed 39/39, lint
passed, and git diff --check passed. An isolated Chrome session on port 9350
rendered and played generated piano notes in page, continuous, shuffle and
horizontal modes with zero page exceptions. At 1036x905 CSS pixels, Settings open
gave a 607x686px paper and 381x842px drawer; closed paper was 1014x686px. At
390x844, the open layout gave a 374x429px paper and 384x456px drawer; the closed
paper remained 374x429px. Both sizes had no horizontal document overflow.
Screenshots were inspected from the temporary profile and were not added to
screenshots/. At 1440x900, a paused shuffle preview advanced scrollTop from
5903 to 6009px, and Start restored it to 5903px before count-in. A real backward
wheel gesture while playing sought from measure 84 to measure 57 with no page
exception. These are targeted browser checks, not an audio listening test.

January 1 settings divider refinement: npm.cmd test --silent passed 39/39,
lint passed, and git diff --check passed. Isolated Chrome checks at 1440x900
measured a 3px grid track and visible divider line, with a 20px hit target.
At 0.5 seconds of hover, the divider was not armed and an early drag left the
530.6px drawer unchanged. At 2.15 seconds it was armed; a 70px drag widened
the drawer to 600.6px and released its drag state. The right-arrow key reduced
it to 585px. Settings closed gave a 1418x681px paper. At 390x844, Settings
open and closed both gave a 374x429px paper; the open drawer stacked at 384px
wide. Neither viewport had horizontal overflow. Chrome screenshots and a
divider close-up were inspected but not saved to screenshots/. This verifies
mouse and keyboard behavior, not a physical touch gesture.

January 1 divider timing and width update: The previous two-second hover
measurement above describes commit abb0d8b. The current divider arms after
0.5 seconds, uses 2px dots, and has no extra workspace column gaps. Chrome at
1440x900 measured the complete white seam at 3px, a 0px column gap and 2px
dots. It remained inactive after 0.2 seconds and became active after 0.65
seconds. The open paper was 884x681px; closed paper was 1418x681px. At
390x844 the paper remained 374x429px with Settings open or closed, and the
open drawer was 384px wide. No horizontal overflow was found. A close-up
screenshot was inspected but not saved to screenshots/.

January 1 grip-dot refinement: Chrome at 1440x900 measured 2px dots with 2px
spacing and an unhovered color of rgb(174, 184, 199). The dots turn near-white
against the gray active bar and the 3px divider track remains unchanged.
Settings open and closed at desktop and 390x844 mobile widths had no horizontal
overflow. A close-up of the unhovered grip was inspected but not saved.

January 1 extended playback verification: An isolated Chrome profile exercised
32 combinations: four display modes, piano/acoustic guitar notes and chords,
and 1440x900/390x844 viewports. Every case rendered a score, entered Playing,
held its displayed position while Paused, resumed, handled a 300-to-250 BPM
change, and scheduled sampled or synthesized audio nodes. No page exceptions,
failed network requests, or horizontal document overflow occurred. A separate
silent-audio metronome check scheduled zero oscillators with Metronome off and
five in one second with it on. Corrected longer runs advanced about seven
measures in each mode: piano on desktop and acoustic guitar on mobile, with
highlighted score notes present. Continuous and Shuffle modes scrolled as
playback advanced. Tests passed 39/39, lint passed. Screenshots were inspected
for Settings open and closed at both sizes; desktop paper was 884x681px open
and 1418x681px closed, while mobile paper was 374x429px in both states and the
open drawer was 384x456px. These are browser and audio-node checks, not an
audible listening test or full regression test. Temporary screenshots and JSON
results are in C:\temp\clefstride-* and were not added to screenshots/.

January 1 portrait layout update: Chrome at 390x844 measured a 374x604px paper
with Settings open and closed, up from 374x429px before this change. The open
drawer was 384x608px at y=233px over the score; closed, it was hidden below the
viewport at y=844px. A motion sample placed it at y=558px after 100ms of its
300ms opening transition. At 320x568 the paper was 304x328px and the open
drawer 314x409px. At 844x390 and 1440x900, the existing side-panel layout
remained. None of these viewports had horizontal overflow. Settings-open and
Settings-closed 390x844 screenshots were inspected in C:\temp, not added to
screenshots/. npm.cmd test --silent passed 39/39, npm.cmd run lint --silent
passed, and git diff --check passed. Physical touch interaction has not been
tested.

January 1 Instrument & source accordion: All controls from the former static
general-setup cell moved into the first accordion in settings-sections. Isolated
Chrome at 1440x900 measured its height at 379px open and 58px closed; at
390x844 it measured 377px open and 39px closed. Expand/collapse-all included
the section, its collapsed state restored after reload, and there were no page
exceptions or horizontal overflow. Desktop paper measured 884x681px with
Settings open and 1418x681px closed; mobile paper stayed 374x604px in both
states. Screenshots were inspected in C:\temp, not added to screenshots/.
Tests, lint and diff checks passed after the change.

January 1 Instrument & source summary correction: The accordion now displays
a live summary like the other sections. Isolated Chrome showed “Piano ·
Generated exercises · Single notes”, then “Acoustic guitar · Generated
exercises · Mixed notes and chords”, then the selected library song as those
controls changed. At 1440x900 the piano summary fit in a 37px header; the
longer guitar summary wrapped in a 50px header. At 390x844 the library
summary fit in a 53px header. Settings open and closed at both sizes had no
horizontal overflow or page exceptions. Desktop paper measured 884x681px
open and 1418x681px closed; mobile paper stayed 374x604px. Screenshots were
inspected in C:\temp, not added to screenshots/. npm.cmd test --silent passed
39/39, npm.cmd run lint --silent passed, and git diff --check passed.

January 1 fixed Instrument & source section: Its styled header and live
summary remain, but the setup controls stay visible and do not participate in
Expand/Collapse All or saved accordion state. Isolated Chrome confirmed the
content stayed visible after toggling all other sections at 1440x900 and
390x844, with no page exceptions or horizontal overflow. Desktop paper measured
884x681px with Settings open and 1418x681px closed; mobile paper stayed
374x604px in both states. Screenshots were inspected in C:\temp, not added to
screenshots/. npm.cmd test --silent passed 39/39, npm.cmd run lint --silent
passed, and git diff --check passed.

January 1 Settings level spacing: The visible gap from the Settings level cell
to the Instrument & source card was halved by reducing both the grid row gap
and the settings container's top padding. Chrome measured 11px before and
5.5px after at 1440x900; 8px before and 4px after at 390x844. With Settings
open and closed, desktop paper remained 884x681px and 1418x681px respectively;
mobile paper stayed 374x604px. There were no page exceptions or horizontal
overflow. Screenshots were inspected in C:\temp, not added to screenshots/.
npm.cmd test --silent, npm.cmd run lint --silent and git diff --check passed.

January 1 Theme order and spacing restoration: Theme moved after Sound in the
shared settings form, so it is last in both entry points. The Settings level
to Instrument & source gap returned to its original 11px at 1440x900 and
8px at 390x844. Isolated Chrome confirmed the section order and spacing with
Settings open and closed at both sizes, with no page exceptions or horizontal
overflow. Desktop paper measured 884x681px open and 1418x681px closed;
mobile paper remained 374x604px. Screenshots were inspected in C:\temp, not
added to screenshots/. npm.cmd test --silent passed 39/39, npm.cmd run lint
--silent passed, and git diff --check passed.

screenshots/ contains historical iterations and phase2-* images. Phase 2 images
show an empty viewport intentionally. They do not show the latest live renderer.

## Recommended continuation

1. Inspect git status and these files before editing. Keep existing work.
2. Verify audible sampled and synthesized playback manually on a real output
   device. The extended browser matrix above covers piano/guitar notes/chords,
   metronome, pause/resume, tempo changes and desktop/mobile layout. Test a
   physical touch gesture and additional resize transitions before release.
3. Complete remaining display navigation parity, including page browsing,
   touch-specific interactions and more extensive scroll-hold verification.
4. Integrate Repeat, passage save/load and song library using existing modules.
5. Integrate Help, bug reporting, release history, offline installation and caching.
6. Refine responsive layouts and remaining settings/theme behavior.
7. Only after full validation, replace index.html with the standalone entry and
   retire temporary preview adapters and legacy layout dependencies.

Keep showing evidence, especially screenshots with Settings open and closed.
Earlier failures came from asserting fixes based only on CSS edits or ARIA
values. Verify actual visible geometry and behavior.
