# Development guidance

Read PROJECT_STATUS.md before continuing the ClefStride redesign.
Use ARCHITECTURE.md for the intended hierarchy and module boundaries.

- Work on feature/professional-desktop-layout. Keep main unchanged unless asked.
- Commit each major change locally after testing it. Do not push or merge without
  user authorization. The existing checkpoint is b71761c. Preserve uncommitted
  work and unfamiliar untracked files; stage only files belonging to the tested change.
- The standalone HTML is the foundation of the eventual live layout. Preserve
  stable cell IDs and the verified grid hierarchy.
- Reuse existing music, rendering, audio and storage modules. Generate shared
  settings directly in their intended cells. Avoid runtime relocation from a
  hidden application or competing legacy layout CSS.
- Keep the app title as a styled element, not an H1. Branding is ClefStride with
  the tagline Read. Play. Progress.
- Verify visual changes in Chrome with Settings open and closed, including
  mobile dimensions. Report actual measurements/screenshots where useful.
  A passing unit suite does not establish visible layout correctness.
- Inspect stale assets and service-worker caches when a change fails to appear.
  Do not erase saved settings or passages merely to refresh code.
- Use npm.cmd test --silent and npm.cmd run lint --silent for relevant checks.
- Comment architecture, function purpose/contracts and nonobvious decisions.
  Avoid comments that only restate self-explanatory implementation.
- Keep PROJECT_STATUS.md current with completed work, pending integrations,
  test evidence and limitations. Do not claim a simulation or placeholder as a
  completed engine integration.

# Context and token management

- Minimize token consumption without compromising implementation quality.
- Read only source files relevant to the current task.
- Avoid unnecessarily large terminal outputs and repeated file reads.
- Maintain PROJECT_STATUS.md as the authoritative session handover document.
- Record permanent architectural decisions in ARCHITECTURE.md.
- Recommend starting a fresh session when context exceeds 50,000 tokens, if context usage is observable.
- Avoid concurrent agent execution unless explicitly authorized.
- Prefer the least resource-intensive approach capable of reliably completing the task.
