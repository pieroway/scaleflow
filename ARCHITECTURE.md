# Architecture

## Entry points

index.html and app/main.mjs compose the existing application. During the redesign,
ScaleFlow-Layout-Map.html and app/ui/layout-map.mjs compose an independent successor.
The successor will eventually replace index.html after functional parity and
regression verification.

The standalone page owns its layout DOM. JavaScript builds shared settings
controls directly into their intended cells. No iframe or hidden legacy DOM is
required. Rendering and playback modules remain reusable engine components.

## Layout hierarchy

```text
app
├── app-header
│   ├── branding
│   ├── session-metadata
│   └── header-actions
└── app-workspace
    ├── practice-workspace
    │   ├── playback-toolbar
    │   │   ├── tempo-controls
    │   │   ├── transport-controls
    │   │   └── playback-status
    │   ├── score-viewport
    │   │   └── paper → stage → score
    │   └── practice-footer
    │       ├── passage-actions
    │       └── offline-status
    ├── grip
    └── drawer
        ├── settings-header
        ├── fields
        │   ├── settings-level
        │   └── settings-sections
        │       ├── general-setup
        │       └── other setting sections
        └── settings-footer
```

Each name is a stable element ID used to discuss placement. The desktop workspace
uses Grid for the practice area, divider and approximately 37% settings panel.
The settings panel occupies space beside both toolbar and score.
The header spans the entire application width.

The Instrument & source section contains the shared setup controls at the top
of the settings-sections scroll container. Its general-setup ID stays stable for
setup visibility logic. It shares the section appearance and live summary but
remains visible when the other sections collapse.

## Shared modules

- music/ owns theory, exercise configuration and generation.
- score/ owns notation and rendering.
- display/ owns pagination and scrolling behavior.
- playback/ owns musical time, scheduling and audio.
- settings/ owns form definitions, ranges, visibility and storage.
- library/ owns songs and saved passages.
- ui/ owns entry-point interaction and presentation.

settingsMarkup() exposes form definitions independently of DOM insertion.
describeSettings() attaches descriptions and level markers without legacy event
handlers. restorePreferences() restores settings independently of passage loading.
Both entry points reuse these functions.

layout-score.mjs composes the existing generator and renderer with the live session
position. layout-playback.mjs connects the existing timeline, scheduler, audio and
transport to that session. A new musical settings signature resets playback before
regeneration; a viewport reflow retains the score and transport position. The
standalone calls createDisplayModes() for vertical follow, shuffle animation,
viewport windowing and generated scroll holds. Its horizontal note follow remains
a small entry-point adapter. The shared viewport requests bar seeks through the
standalone transport so only the transport changes musical time.

## State and storage

Controls hold current form values. createSession() owns musical/session state.
The standalone uses the existing storage format with an isolated .layout key
during development. It does not write original saved passage storage.
Final entry-point replacement needs an explicit tested preference migration.

## Styling

styles/themes/layout-map.css owns the standalone layout and appearance, importing
the shared palette and score styling. The legacy professional-desktop.css is
excluded. Background fade mixes cell colors with white, without fading controls
or notation. Keep structural rules in one owner rather than stacking conflicting
overrides.

The desktop settings separator uses a 3px track with no extra column gaps, so
its full white seam matches the other grid gaps. Its 20px hit area overlaps
adjacent cells without widening the grid track.
Mouse hover arms resizing after half a second; touch and keyboard access remain
immediate.

In narrow portrait viewports, the application keeps a viewport-height practice
workspace. Settings uses the same drawer DOM as desktop but becomes a fixed
bottom sheet over the score, so opening it does not shrink or reflow the paper.
The closed sheet translates below the viewport and is hidden from interaction.
Landscape and desktop retain their existing grid placement.
