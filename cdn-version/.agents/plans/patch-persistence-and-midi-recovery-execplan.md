# Add Patch Persistence, Import/Export, and MIDI Device Recovery to the CDN App

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

There is no repository-level `PLANS.md` checked into this repository. This document must therefore be maintained in accordance with `cdn-version/.agents/guides/codex_exec_plans.md`, and it must remain self-contained enough for a new contributor to execute without any prior chat history.

## Purpose / Big Picture

The current CDN app is musically capable, but it still behaves like a temporary session. If a user spends time dialing in grid settings, emitter behavior, note maps, durations, routing, clock preferences, and expression controls, a page refresh discards that work. The app also treats MIDI devices as short-lived runtime objects addressed only by the current WebMidi port IDs, which means reconnecting devices or reloading the page can silently reset routing intent or fall back to the wrong device.

After this change, a user should be able to shape a patch, refresh the page, and see the important settings restored. The same user should also be able to export a patch to a JSON file, import that file later, and reconnect MIDI devices without the app silently choosing the wrong target. If a preferred device is missing, the UI should show that the route is unresolved instead of pretending that a different device is an acceptable substitute.

## Progress

- [x] (2026-03-31 23:44Z) Reviewed `cdn-version/implementation_plan.md` against the current working tree and confirmed that the timing refactor is largely complete but that follow-on product features are not yet planned in a separate ExecPlan.
- [x] (2026-03-31 23:44Z) Reviewed `cdn-version/task.md` and confirmed that the remaining open items are mostly hot-plug and external-clock verification gaps rather than an executable feature plan.
- [x] (2026-03-31 23:44Z) Inspected `cdn-version/state.js`, `cdn-version/main.js`, `cdn-version/midi-output.js`, `cdn-version/ui.js`, `cdn-version/views/tools-view.js`, `cdn-version/views/channels-view.js`, and `cdn-version/views/midi-clock-view.js` to identify the current persistence and topology behavior.
- [x] (2026-03-31 23:44Z) Confirmed that the CDN app currently has no browser persistence layer and no patch import/export affordance.
- [ ] Add a versioned persistence module that can serialize durable CDN app settings, restore them safely, and ignore ephemeral runtime state.
- [ ] Add user-facing patch management controls so a patch can be autosaved locally, exported to JSON, imported from JSON, and reset to defaults without manually editing files.
- [ ] Replace raw-ID-only MIDI preference tracking with a preference model that resolves devices by stable intent and surfaces unresolved routes honestly.
- [ ] Add automated tests for snapshot serialization, reload restore behavior, and MIDI device preference resolution.
- [ ] Run the validation commands in this document and update the living sections with concrete outcomes.

## Surprises & Discoveries

- Observation: there is no persistence layer in the CDN runtime at all.
  Evidence: a repository search for `localStorage`, `persist`, or `storage` under `cdn-version/` only finds discussion in documentation, not implementation code.

- Observation: the app state is already centralized in a mutable singleton, which gives one clear attachment point for save and restore logic.
  Evidence: `cdn-version/state.js` exports a single `state` object plus `commit()` and `update()` helpers, and `cdn-version/main.js` already subscribes to state changes near the end of the file.

- Observation: current device recovery is functional but not user-intent-safe because it falls back to the first available output when the selected one is missing.
  Evidence: `cdn-version/midi-output.js` sets `selectedOutput` to `WebMidi.outputs[0]` when the previous `selectedOutputId` is unavailable, and it also auto-selects the first available clock input when receive mode is enabled and no current input is set.

- Observation: the UI has no place to manage patch files or saved session state yet.
  Evidence: the Tools card built in `cdn-version/ui.js` ends with `RESET ALL` and `FILL DOTS` buttons, and `cdn-version/views/tools-view.js` binds only instrument controls plus those two actions.

- Observation: the open TODOs in `cdn-version/task.md` are symptoms of the same missing product area.
  Evidence: the unchecked items focus on hot-plug behavior, note remapping validation, and external clock verification, all of which are harder to validate while routing intent is only stored in-memory for the current session.

## Decision Log

- Decision: keep this work in a third ExecPlan instead of extending the timing or layout plans.
  Rationale: `cdn-version/implementation_plan.md` is now mostly historical for the timing refactor, and `cdn-version/.agents/plans/layout-shell-stability-execplan.md` is specifically about shell geometry. Persistence and device recovery are a separate product track.
  Date/Author: 2026-03-31 / Codex

- Decision: persist only durable user intent, not ephemeral runtime state.
  Rationale: values such as `powered`, `playing`, `waitingForExternalClock`, live device lists, and active notes should never be restored across page reloads. Restoring them would create confusing or unsafe behavior.
  Date/Author: 2026-03-31 / Codex

- Decision: represent MIDI preferences as descriptive intent objects, not only as current-session port IDs.
  Rationale: WebMidi IDs can change across reconnects or browser sessions. A preference model must store enough information to re-resolve the intended device without silently routing to a different one.
  Date/Author: 2026-03-31 / Codex

- Decision: make unresolved device preferences visible in the UI instead of automatically substituting the first available port.
  Rationale: silent substitution is worse than an honest “device missing” state because it can send notes or clock to the wrong destination.
  Date/Author: 2026-03-31 / Codex

- Decision: provide both automatic local persistence and explicit import/export.
  Rationale: autosave solves the common refresh case, while import/export makes patches portable across browsers or machines and provides a human-visible recovery path when local storage is cleared.
  Date/Author: 2026-03-31 / Codex

## Outcomes & Retrospective

- 2026-03-31 / Codex: Planning only. No feature code has been written yet. The immediate outcome is that the remaining CDN feature gap is now captured as an executable product plan instead of being spread across TODOs, manual-check notes, and implicit assumptions.
- 2026-03-31 / Codex: The main risk is schema drift. Once persistence exists, future contributors must update the snapshot schema intentionally whenever the CDN state shape changes.

## Context and Orientation

This repository contains multiple app variants, but this plan applies only to `cdn-version/`.

The CDN app’s mutable session state lives in `cdn-version/state.js`. That file exports one `state` object with nested sections for grid settings, emitters, MIDI routing, note maps, durations, polyphony, expression CC assignments and values, scale parameters, and tool controls such as regrowth and lifetime cap. The same file also exports `commit()` and `update()` helpers that notify listeners when the state changes.

The browser app boot sequence lives in `cdn-version/main.js`. The important facts for this plan are:

- `initializeApp()` syncs the engine from the current state, binds the UI, binds global events, renders, and starts the draw loop.
- there is no “load saved patch” step before the first render
- there is no persistence subscriber that writes durable state after updates

MIDI output and input topology lives in `cdn-version/midi-output.js`. That file currently:

- enumerates outputs and inputs from WebMidi
- stores the active default output in `state.midi.selectedOutputId`
- stores per-family overrides in `state.midi.outputOverrides`
- stores the external clock input in `state.midi.clock.receiveInputId`
- falls back to the first available output if the selected output disappears
- clears invalid override IDs when their device is gone
- auto-selects the first available input when receive clock is enabled and no current input is set

This logic is enough to keep the app usable, but it does not preserve user intent robustly. It answers the question “what device exists right now?” rather than “what device did the user actually mean?”

The current UI is assembled in `cdn-version/ui.js` and then rendered by section views under `cdn-version/views/`. The Tools card is currently the best place for patch-management controls because it already contains session-wide actions such as `RESET ALL` and `FILL DOTS`. The channel and clock views are already the right places to surface route and input status because they own the routing controls.

For this plan, these terms have precise meanings:

- **Durable state**: user choices that should survive a page reload, such as grid dimensions, emitter settings, note mappings, routing preferences, scale parameters, durations, polyphony, and expression assignments.
- **Ephemeral state**: values that describe what is happening right now and must not be restored blindly, such as whether audio is powered on, whether playback is currently running, the live list of connected devices, and any transient notes or timers.
- **Preference descriptor**: a small saved object that records the user’s intended MIDI device using more than one clue, such as current ID and human-readable name, so the app can try to resolve that device later.
- **Snapshot**: the serialized JSON representation of the durable portion of the CDN app state.

## Plan of Work

### Milestone 1: Add a versioned snapshot layer for durable CDN state

The first milestone creates the persistence foundation. Add a new module, such as `cdn-version/persistence.js`, that exports the full durable-state contract for the CDN app. This module must define:

- a storage key constant for browser autosave
- a snapshot version number
- a function that reads the live `state` object and produces a plain JSON-safe snapshot
- a function that takes a stored snapshot and merges it safely onto a fresh default state
- a function that can clear saved state

The snapshot must include durable musical and UI choices, including grid settings, emitters, note maps, routing preferences, channels, velocities, durations, polyphony caps, expression assignments and values, clock toggle preferences, scale parameters, mute gap, cross behavior, regrowth, birth decay, lifetime cap, and monophonic mode. The snapshot must not include `powered`, `playing`, `waitingForExternalClock`, live device arrays, active-note caches, current transport timing, or other transient runtime internals.

Implementation detail: do not serialize the singleton `state` object directly. Build the snapshot explicitly field by field so the schema stays readable and future changes remain intentional. The restore path must start from the current default state shape and then overlay validated snapshot data onto it, so old snapshots can degrade gracefully when the schema changes.

At the end of this milestone, a contributor should be able to read one module and understand exactly what is saved, what is not saved, and why.

### Milestone 2: Restore user intent at startup and save it after meaningful changes

The second milestone wires the snapshot layer into app startup and state changes.

In `cdn-version/main.js`, load the saved snapshot before the first engine sync and before the first UI render. The restore order matters:

1. create or import the default state object
2. load the saved snapshot, if any
3. merge it onto the default state
4. sync the physics engine from the restored state
5. mount and render the UI

After that, add a single persistence subscriber that saves the durable snapshot whenever the relevant state changes. This subscriber should listen to the same central state updates that already drive rendering, but it must only write the compact durable snapshot, not the whole live state tree.

If restoring saved clock preferences would cause confusing behavior before WebMidi is enabled, keep the preference data in state but defer any live device attachment until normal power-on and MIDI enablement. The restored UI should still show the user’s intended routing and clock preferences even before devices are available.

At the end of this milestone, a user should be able to change non-default settings, refresh the page, and see those settings restored without the app auto-starting playback or audio power.

### Milestone 3: Replace raw-ID-only routing with resilient device preference resolution

The third milestone turns transient device selections into durable preferences.

Extend the MIDI-related state shape so the app can remember preference descriptors for:

- the default output
- each per-family output override
- the receive-clock input

Each descriptor should carry the current ID when available and enough human-readable identity to attempt a later match, at minimum the port name. If WebMidi exposes stronger metadata such as manufacturer, include it if available, but the plan must still work when only name and current ID exist.

Update `cdn-version/midi-output.js` so `refreshDevices()` resolves user intent in this order:

1. exact current-session ID match
2. exact stable-name match
3. no match, leave the preference unresolved

Do not silently select the first available output when the saved intended output is missing. The exception is the very first power-on in a truly empty-preference state, where choosing the first output as an initial convenience is reasonable. Once the user has made a deliberate selection, absence should become an unresolved state, not a reroute.

Update the routing and clock views so unresolved preferences are visible. For example, the Channels view can show `Waiting for <device name>` or `Missing device`, and the MIDI Clock view can show the same for the saved clock input. The UI should remain editable so the user can intentionally reassign the route.

At the end of this milestone, unplugging or renaming a device should not cause the app to lie about where notes or clock are going.

### Milestone 4: Add explicit patch-management controls in the Tools card

The fourth milestone makes the feature discoverable.

Add a patch-management section to the Tools card in `cdn-version/ui.js` and `cdn-version/views/tools-view.js`. That section should provide:

- a visible autosave status or copy that explains that the browser remembers the current patch
- an `EXPORT PATCH` action that downloads the current snapshot as JSON
- an `IMPORT PATCH` action that loads a previously exported snapshot file
- a `RESTORE DEFAULTS` action that clears the saved snapshot and restores the in-memory state to the app defaults

This milestone may use a hidden file input for import and a generated Blob download for export. Keep the behavior browser-native and dependency-free. Do not require a server round trip.

The implementation must distinguish `RESET ALL` from `RESTORE DEFAULTS`. `RESET ALL` already targets the live grid/system state in the engine. `RESTORE DEFAULTS` in this milestone means “reset the saved patch and the durable state controls back to the repository defaults.”

At the end of this milestone, a user who knows nothing about the code should still be able to discover how to save, export, import, and reset a patch.

### Milestone 5: Add regression coverage for snapshots and device recovery

The fifth milestone proves the feature.

Add at least one small Node-side test module for snapshot serialization and restoration, for example `cdn-version/test-persistence.js`. This test should verify:

- only durable fields are serialized
- transient fields are omitted
- malformed or partial snapshots fall back safely
- importing a snapshot restores known fields and ignores unknown ones

Add or extend browser-level tests under `tests/` so one Playwright test exercises reload persistence. A good scenario is:

1. load `/cdn-version/`
2. change a visible durable setting such as grid width, kick note, or mute gap
3. reload the page
4. confirm the changed value is still visible

For MIDI preference resolution, add a pure-JavaScript helper test around the resolution algorithm if browser-level device mocking is too heavy. The important thing is to make the “ID match, then name match, else unresolved” rule executable and regression-proof.

At the end of this milestone, the missing-feature work should have at least one browser test and one non-browser test that fail before the implementation and pass after it.

## Concrete Steps

Work from the repository root, `/mnt/d/github_repos/music-making-and-code/geometric-sequencer`, unless a step explicitly says otherwise.

1. Inspect the current state and MIDI files before editing.

       sed -n '1,220p' cdn-version/state.js
       sed -n '1,260p' cdn-version/main.js
       sed -n '1,260p' cdn-version/midi-output.js
       sed -n '260,430p' cdn-version/ui.js
       sed -n '1,220p' cdn-version/views/tools-view.js

   Expected signs of the pre-feature state:

       no localStorage usage
       no snapshot module import
       Tools card contains RESET ALL and FILL DOTS but no patch export/import controls
       refreshDevices() falls back to the first available MIDI output

2. Implement the snapshot module and wire it into startup and updates.

3. Run the existing CDN logic checks and any new persistence-focused Node test.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version
       npm run test:logic
       node ./test-persistence.js

   Expected outcome: both commands exit successfully. The persistence test should explicitly prove durable-field restore behavior.

4. Run the browser-level regression tests from the repository root.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer
       npx playwright test tests/example.spec.js --project=chromium
       npx playwright test tests/cdn-persistence.spec.js --project=chromium

   Expected outcome: the original smoke test still passes, and the new persistence test proves that visible settings survive reload.

5. Run the CDN build after the feature work.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version
       npm run build

   Expected outcome: Vite builds the CDN version successfully with the new persistence UI and modules included.

6. Perform the manual device-intent check.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version
       npm run dev

   Then open the local Vite URL and verify:

- choose a default output and at least one per-family route
- refresh the page and confirm those preferences are still shown
- disconnect or hide the selected device and confirm the UI shows an unresolved or missing-device state instead of silently rerouting to another output
- reconnect the same device and confirm the route resolves again by saved preference

## Validation and Acceptance

The implementation is acceptable only when all of the following are true:

- Changing durable settings and reloading the page restores those settings.
- The app does not restore `powered`, `playing`, or other live transport state on reload.
- The Tools card exposes patch-management controls that a user can discover without reading source code.
- Exporting a patch produces JSON that can be imported back into the app.
- If a previously selected MIDI device is missing, the UI shows the route as unresolved instead of silently rerouting to a different device.
- If the same intended device returns and still matches the saved preference, the route resolves again without the user rebuilding the entire patch.
- `npm run test:logic`, the new persistence test, the existing Playwright smoke test, and the new Playwright persistence test all pass.

Manual acceptance is still required for real MIDI hardware behavior, because browser automation alone cannot prove every WebMidi edge case. The manual check is not just “does it work at all”; it must specifically confirm that the app preserves user intent across refresh and topology changes.

## Idempotence and Recovery

This work is safe to repeat because it adds modules, UI controls, and tests but does not require any database or irreversible migration.

If a saved snapshot becomes incompatible during development, recover by:

1. deleting the local storage key for the CDN patch
2. reloading the page
3. verifying that the app falls back to the repository defaults cleanly

The implementation must make this recovery path explicit in code and docs. Do not allow a malformed saved snapshot to brick the UI on startup.

If import logic fails on a bad JSON file, the UI must reject the file and keep the current in-memory patch rather than partially corrupting state.

## Artifacts and Notes

Current evidence of the missing feature set:

    cdn-version/state.js
    export const state = {
      powered: false,
      playing: false,
      waitingForExternalClock: false,
      ...
    };

    cdn-version/main.js
    async function initializeApp() {
        await syncEngineFromState();
        ui.bind();
        ...
        render();
    }

    cdn-version/midi-output.js
    else if (this.state.midi.availableOutputs.length > 0) {
        this.selectedOutput = WebMidi.getOutputById(this.state.midi.availableOutputs[0].id);
        this.state.midi.selectedOutputId = this.selectedOutput ? this.selectedOutput.id : null;
    }

    cdn-version/ui.js
    <button id="btn-clear" class="compact-button">RESET ALL</button>
    <button id="btn-fill" class="compact-button">FILL DOTS</button>

These excerpts show that the app currently has neither saved patch restore nor explicit patch-management actions, and that default-output recovery still prefers “first available now” over “what the user actually meant.”

## Interfaces and Dependencies

No new runtime libraries are required for this work.

The following interfaces must exist at the end of the implementation:

In `cdn-version/persistence.js`, define a small persistence surface similar to:

    export const CDN_PATCH_STORAGE_KEY = "...";
    export const CDN_PATCH_VERSION = 1;

    export function createPatchSnapshot(state) { ... }
    export function applyPatchSnapshot(targetState, snapshot) { ... }
    export function loadSavedPatch(storage = window.localStorage) { ... }
    export function savePatchSnapshot(state, storage = window.localStorage) { ... }
    export function clearSavedPatch(storage = window.localStorage) { ... }

If export/import is implemented with file helpers, keep those helpers in the same module or in a clearly paired module such as `cdn-version/patch-io.js`.

In `cdn-version/state.js`, the durable default state shape must remain explicit and readable so the persistence layer can start from defaults and overlay saved values.

In `cdn-version/midi-output.js`, add a clear preference-resolution helper that accepts:

    preferredDescriptor,
    availablePorts

and returns either a resolved current port or an unresolved result that the UI can surface honestly.

In `cdn-version/views/tools-view.js`, add callbacks and refs for the new patch-management actions. The view must own only the Tools card DOM; it must not directly manipulate other views.

Revision note: 2026-03-31 / Codex. Created this ExecPlan after reviewing `cdn-version/implementation_plan.md` and the current CDN runtime. The timing plan is mostly complete, the layout plan is separate, and the remaining unplanned product gap is durable patch management plus resilient MIDI device recovery.
