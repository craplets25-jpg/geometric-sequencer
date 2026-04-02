# Make CDN Timing Explicit: Hidden State, Discrete Events, and Transport-Locked Output

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

There is no repository-level `PLANS.md` checked into this repository at the time of writing, so this file is the authoritative living plan for this change.

## Purpose / Big Picture

After this change, the CDN version of Geometric Sequencer will have an explicit timing architecture that a new contributor can read and verify without guessing:

- the transport in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js) will remain the owner of musical time
- the simulation in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js) will remain the owner of hidden state
- collisions and other note-worthy state changes will be returned as explicit event objects instead of being hidden behind callback side effects
- the canvas redraw loop in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js) and [`cdn-version/canvas.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/canvas.js) will continue to sample state for drawing only

What the user will be able to observe after implementation:

1. Start the app, press Play, and see motion on screen while hearing MIDI events stay aligned to the transport.
2. Enable incoming MIDI clock, press play on an external sequencer or DAW, and see the app follow that clock without running a second internal scheduler in parallel.
3. Read the code and see a clean boundary between “advance the simulation” and “emit note events,” instead of having to infer timing behavior from nested callbacks.
4. Run the validation commands in this document and observe concrete outputs that show the timing path is working.

## Progress

- [x] (2026-04-01 09:10Z) Replaced `PhysicsWorkerProxy` on the realtime scheduling path with a synchronous `PhysicsEngineAdapter` in `cdn-version/main.js`, keeping worker files in-repo but out of the critical transport edge.
- [x] (2026-04-01 09:14Z) Added `cdn-version/event-scheduler.js` and wired it into `main.js` so step events are primed/drained through a dedicated queue before MIDI emission.
- [x] (2026-04-01 09:18Z) Refactored `cdn-version/midi-output.js` to emit notes from Tone-callback context directly (`WebMidi.time`) and removed the `time - Tone.now()` recovery path.
- [x] (2026-04-01 09:22Z) Refactored `cdn-version/midi-clock.js` so outgoing clock send uses transport-edge subdivision math from BPM, not post-physics callback delay recovery.
- [x] (2026-04-01 09:25Z) Refactored external clock tick callback wiring to keep Tone-owned stepping in `main.js` without `runEngineStep(Tone.now())`.
- [x] (2026-04-01 09:27Z) Added lightweight timing diagnostics in `main.js` (`stepsProcessed`, `noteEventsEmitted`, `lateEvents`, `maxLatenessMs`) with `console.debug` reporting and `window.__timingDiagnostics` exposure.
- [x] (2026-04-01 09:42Z) Addressed follow-up review findings: restored schedule-time-aware WebMidi note dispatch delay, restored schedule-time-aware outgoing MIDI clock base delay, and optimized event queue drain to avoid repeated `shift()` costs.
- [x] (2026-04-01 10:02Z) Added a single Tone-to-WebMidi bridge helper (`midi-time-bridge.js`) and switched note + clock scheduling code to use it.
- [x] (2026-04-01 10:06Z) Scoped external MIDI clock milestone behavior so incoming tick events no longer directly step note generation; start/stop and BPM-follow remain active.
- [x] (2026-04-01 10:10Z) Expanded timing diagnostics to include step execution duration and queue depth peaks for callback profiling.

- [x] (2026-03-22 08:05Z) Confirmed the current CDN runtime structure and timing entry points in `cdn-version/main.js`, `cdn-version/physics.js`, `cdn-version/midi-output.js`, and `cdn-version/state.js`.
- [x] (2026-03-22 08:12Z) Added a root `README.md` with repository orientation, plain-language timing definitions, and run instructions.
- [x] (2026-03-22 08:18Z) Rewrote this file as a living ExecPlan for the timing refactor instead of leaving it focused on the older “build the CDN runtime” work that is already done.
- [x] (2026-03-22 08:33Z) Implemented explicit event-returning engine APIs in `cdn-version/physics.js`. `tick(time)` now returns `{ pulseCount, events }` instead of calling a collision callback.
- [x] (2026-03-22 08:33Z) Replaced callback-driven collision side effects in `cdn-version/main.js` with an event-consumption path shared by internal and external clock stepping.
- [x] (2026-03-22 08:55Z) Cleaned the highest-risk UI antipatterns in `cdn-version/ui.js` and `cdn-version/style.css`: safe select option rendering, CSS-class-based visual state, and malformed stylesheet repair.
- [x] (2026-03-22 09:35Z) Replaced the monolithic UI path with a Beat-Blender-inspired view structure: `BaseView`, a `UIController`, and section views under `cdn-version/views/`.
- [x] (2026-03-22 14:33Z) Replaced per-step traveler fade with collision-triggered energy loss, added `crossesLossless` plus musical lifetime-cap controls, and verified the new rule set with parser checks and a focused `node --input-type=module` engine script.
- [x] (2026-03-22 16:45Z) Restored audio-build musical parity in the CDN MIDI path: strings now resolve pitch from direction again, dots and strings have separate direction maps and octave controls, and the UI exposes per-family routing, durations, polyphony caps, and assignable expression CCs.
- [x] (2026-03-22 16:52Z) Added pure MIDI helper functions in `cdn-version/midi-logic.js` plus `cdn-version/test-logic.js` so direction resolution, duration math, routing fallback, and voice-stealing helpers can be verified under Node without a browser.
- [x] (2026-03-31 21:23Z) Added and ran practical automated validation for the timing boundary: `node cdn-version/test-logic.js` passed for pure MIDI/timing helpers, and `npx playwright test tests/example.spec.js --project=chromium` passed for CDN app load and core UI smoke coverage.
- [x] (2026-03-31 21:27Z) Finished the living validation record and retrospective notes in this ExecPlan, including an explicit manual browser checklist for transport ownership, routing behavior, and external clock follow-up.

## Surprises & Discoveries

- Observation: Keeping the worker files while swapping only the active path significantly reduced migration risk.
  Evidence: `main.js` now imports `PhysicsEngineAdapter`, while `physics-proxy.js` and `physics-worker.js` remain untouched for fallback/non-critical use.

- Observation: Event queueing can stay minimal for this codebase because physics already emits per-step event objects.
  Evidence: A compact `EventScheduler` with `primeFromStep`, `drainEventsAt`, and `clear` was enough to remove ad hoc scheduling work from the MIDI output layer.

- Observation: The current app already separates visual time from musical time more cleanly than the earlier discussion suggested.
  Evidence: `cdn-version/main.js` uses `requestAnimationFrame(drawLoop)` for drawing and `Tone.Transport.scheduleRepeat((time) => { engine.tick(time); ... }, "16n")` for musical stepping.

- Observation: The hidden state is already rich and mostly local to the physics engine.
  Evidence: `cdn-version/physics.js` stores traveler positions, life, age, pulse counters, regrowth phase, and emitter phase in `PhysicsEngine`.

- Observation: The main remaining architecture problem is not “everything is continuous” but “the event boundary is implicit.”
  Evidence: `PhysicsEngine.tick(time)` calls `this.onCollision(...)` directly for `kick`, `dot`, and `strings` events instead of returning a list of event objects.

- Observation: The older plan in this file no longer matches repository reality because the CDN app shell and MIDI clock support already exist.
  Evidence: `cdn-version/index.html`, `cdn-version/main.js`, `cdn-version/midi-clock.js`, and `cdn-version/midi-output.js` are already present and wired together.

- Observation: The minimal safe refactor was to keep the method name `tick(time)` and change its return value, rather than renaming the method during the same change.
  Evidence: Both internal scheduling and external MIDI clock stepping already call `engine.tick(...)`, so preserving the name reduced touch points while still making the event boundary explicit.

- Observation: The biggest UI risks were not visual style choices but unsafe DOM writes and style state leaking across JS, HTML, and CSS.
  Evidence: `ui.js` used `innerHTML` to rebuild `<select>` options from external MIDI device names and used inline styles plus `element.style.*` mutations for several stateful controls.

- Observation: A malformed `.tools-grid` block in `style.css` meant the stylesheet had already drifted into a state where some declarations were easy to misread or silently ignore.
  Evidence: The original stylesheet had a nested `.tools-grid {` block with stray declarations immediately after it.

- Observation: The most workable interpretation of “closer to Beat Blender” was view ownership and lifecycle, not the full `hub.js` state/runtime model.
  Evidence: The implemented rewrite introduces `BaseView`, section views, cached refs, and a UI coordinator, but keeps the existing plain mutable state and top-level orchestration in `main.js`.

- Observation: The old per-step fade was masking the intended role of regrowth because travelers were dying from elapsed steps even when the grid opened up.
  Evidence: After the energy-model rewrite, a local engine script produced `free-flight:no-decay`, `wall:lossless`, `dot:starts-damping`, `cross:drains-when-enabled`, `cross:lossless-toggle`, and `cap:step-based`, matching the intended “energy is lost through interaction” rule set.

- Observation: The arbitrary string pitch regression did not originate in the current CDN rewrite; it was already introduced in the intermediate MIDI version.
  Evidence: `midi-version/src/engine/physics.ts` uses `Math.abs(t.x + t.y) % 7` for strings, while `src/audio.ts` uses direction-based pitch for strings and dots.

- Observation: The current repo already has the module strategy needed for Node-checkable pure logic tests.
  Evidence: `package.json` declares `"type": "module"`, and `cdn-version/index.html` already loads `main.js` with `<script type="module">`.

- Observation: The most practical automated coverage in this repository is split between pure module checks and a browser smoke test, not a full MIDI hardware integration suite.
  Evidence: `cdn-version/test-logic.js` runs under Node without browser APIs, while `tests/example.spec.js` verifies that the Vite-served CDN app mounts the expected transport, canvas, and MIDI sections in Chromium.

## Decision Log

- Decision: Introduce a thin `PhysicsEngineAdapter` rather than directly rewriting every call site for `PhysicsEngine`.
  Rationale: The adapter preserves the engine API shape expected by rendering/UI while making `tick(time)` synchronous on the transport edge.
  Date/Author: 2026-04-01 / Codex

- Decision: Keep outgoing MIDI clock tick scheduling at the transport edge using BPM-derived 24 PPQN subdivisions.
  Rationale: This decouples clock send from physics completion latency and aligns clock output with Tone’s scheduler intent.
  Date/Author: 2026-04-01 / Codex

- Decision: Add always-on timing diagnostics with low-frequency debug logging.
  Rationale: The stability complaint was perceptual; explicit counters and lateness maxima make regressions inspectable.
  Date/Author: 2026-04-01 / Codex

- Decision: Keep the transport as the sole owner of musical time.
  Rationale: A single timing owner avoids drift and makes incoming MIDI clock support tractable. The internal scheduler and external MIDI clock must never both decide note timing at the same time.
  Date/Author: 2026-03-22 / Codex

- Decision: Keep `requestAnimationFrame` as a draw-only loop.
  Rationale: The browser redraw loop is good for visual sampling but not authoritative enough for note timing. This repository already has the right split, so the refactor should preserve it.
  Date/Author: 2026-03-22 / Codex

- Decision: Refactor the physics engine to return explicit event objects instead of relying on a collision callback.
  Rationale: This makes the timing boundary visible in code, easier to test, and easier to explain to the next contributor. It also keeps the engine focused on state evolution instead of MIDI delivery details.
  Date/Author: 2026-03-22 / Codex

- Decision: Keep continuous-looking simulation state inside the engine, but emit note events only at transport-approved step boundaries.
  Rationale: This gives the app room for richer motion without letting note timing drift away from musical structure.
  Date/Author: 2026-03-22 / Codex

- Decision: Rewrite this document around the timing refactor instead of preserving the older CDN bootstrap plan.
  Rationale: An execution plan is only useful if it matches the current repository state. The bootstrap plan had already been substantially implemented.
  Date/Author: 2026-03-22 / Codex

- Decision: Keep the engine step method named `tick(time)` for now, but change it to return `{ pulseCount, events }`.
  Rationale: This achieves the architecture goal with the smallest behavioral surface change. Renaming can still happen later once the new contract has settled.
  Date/Author: 2026-03-22 / Codex

- Decision: Fix the highest-risk UI antipatterns now, but defer a full UI rewrite.
  Rationale: Replacing unsafe select rendering and moving visual state into CSS classes improves safety and maintainability immediately. A full rewrite would touch template structure, render flow, and event binding together, which is a larger task that deserves its own milestone.
  Date/Author: 2026-03-22 / Codex

- Decision: Adopt Beat Blender’s section-view shape without adopting its EventEmitter/event-map hub framework.
  Rationale: Section ownership, cached refs, and per-view renders fit this repo. The deeper framework stack would add more machinery than the current app state warrants.
  Date/Author: 2026-03-22 / Codex

- Decision: Make traveler energy loss collision-triggered instead of step-triggered.
  Rationale: The intended behavior is that travelers preserve energy in free flight and lose it through interaction with dots or crosses. That makes regrowth materially affect collision density and therefore lifetime.
  Date/Author: 2026-03-22 / Codex

- Decision: Treat walls as direction changes only, not as energy-draining interactions.
  Rationale: Wall bounces are structural reflections in this instrument, not damping events. Keeping them lossless preserves long geometric motion while still emitting the existing kick events.
  Date/Author: 2026-03-22 / Codex

- Decision: Expose the safety cap as a visible musical interval and add a `crossesLossless` toggle in the Tools card.
  Rationale: The cap remains necessary as a bounded safety mechanism, but it is easier to reason about when expressed in bars instead of a hidden hard-coded pulse limit. The lossless-crosses toggle makes the collision model inspectable without removing cross barriers or strings events.
  Date/Author: 2026-03-22 / Codex

- Decision: Keep WebMidi's `playNote(..., { duration })` path, but add explicit per-family note tracking for voice stealing, overlap caps, and cleanup.
  Rationale: The current CDN build already depends on WebMidi's duration handling. Adding targeted tracking arrays gives deterministic polyphony limits without replacing the whole send path with a custom scheduler.
  Date/Author: 2026-03-22 / Codex

- Decision: Keep routing runtime-only and in-memory, using output IDs for the current session.
  Rationale: This pass intentionally does not add persistence. Without saved configs, runtime-only output IDs are sufficient and keep the routing UI focused on live playback rather than storage semantics.
  Date/Author: 2026-03-22 / Codex

## Outcomes & Retrospective

- 2026-04-01: Major timing-path outcome. The active `cdn-version` playback path no longer awaits worker round trips per step; main-thread synchronous stepping plus a lightweight event scheduler now feed MIDI triggering from Tone-owned callbacks.
- 2026-04-01: Clocking outcome. Outgoing clock tick send is no longer chained off async engine completion, and external clock receive no longer uses the previous `runEngineStep(Tone.now())` substitution shape.
- 2026-04-01: Observability outcome. The app now exposes runtime timing counters and lateness metrics for console/manual validation (`window.__timingDiagnostics` and periodic `[timing]` debug logs).

- 2026-03-22: Documentation outcome only. The repository now has a root `README.md` that explains the current timing model in plain English, and this plan now matches the actual next change. Code implementation of the timing refactor is still pending.
- 2026-03-22: Milestone 1 implementation outcome. `cdn-version/physics.js` now returns explicit event objects from `tick(time)`, and `cdn-version/main.js` consumes those events through a shared `runEngineStep(time)` helper. Browser-level behavioral verification is still pending.
- 2026-03-22: UI maintenance outcome. The current UI layer is still plain DOM and still has a large `mountApp()` / `renderUI()` surface, but the most important hazards were reduced without a destabilizing rewrite. The remaining cleanup should be planned as a separate UI milestone.
- 2026-03-22: UI rewrite outcome. The CDN app now mounts through a `UIController` and section views in `cdn-version/views/`, with view-local binding and rendering. The visual system is still largely inherited from the prior design, so a second-pass visual cleanup remains possible, but the structural rewrite is in place.
- 2026-03-22: Physics outcome. Traveler lifetime is now interaction-driven: free flight is lossless, walls reflect without draining energy, dots always drain energy, crosses optionally drain energy, and the old hidden age kill-switch is now a visible musical safety cap in the Tools card. Browser-level musical validation is still pending.
- 2026-03-22: MIDI parity outcome. The CDN build now restores direction-based strings, separate direction maps for dots and strings, separate string octave control, explicit drum-note mapping, per-family duration and polyphony controls, optional per-family output overrides, and assignable CC-based expression output. Pure logic validation now exists under `cdn-version/test-logic.js`; browser-level Ableton and hardware validation is still pending.
- 2026-03-31: Validation outcome. The branch now includes practical automated coverage for the refactor: `node cdn-version/test-logic.js` passed for direction resolution, duration math, routing fallback, CC cache keys, and voice-stealing helpers; `npx playwright test tests/example.spec.js --project=chromium` passed for the Vite-served CDN UI smoke path.
- 2026-03-31: Retrospective outcome. The strongest refactor result is that timing ownership is now legible at the top level: `main.js` owns transport selection, `physics.js` or `physics-worker.js` owns hidden state and event generation, and `midi-output.js` owns note/CC delivery. The main remaining validation gap is hardware-backed external MIDI clock and device-routing confirmation, which cannot be completed headlessly in this repository alone.
- 2026-03-31: Residual risk note. The repo now has enough automated coverage to catch structural regressions in timing helpers and app boot, but not enough to prove end-to-end musical behavior with physical MIDI devices. That remains a manual acceptance step rather than an untracked risk.

## Context and Orientation

This repository contains multiple versions of the same instrument. The current work is only about the plain-browser build under [`cdn-version/`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version).

Key files:

- [`cdn-version/index.html`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/index.html): the browser entry page that loads CSS, CDN libraries, and `main.js`.
- [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js): application startup, transport control, MIDI clock hookup, and the draw loop.
- [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js): the simulation engine that owns travelers, grid cells, pulse counters, emitter timing, collision checks, and collision-triggered traveler energy loss.
- [`cdn-version/midi-output.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-output.js): the MIDI sender that turns logical event types such as `kick`, `dot`, and `strings` into actual MIDI notes.
- [`cdn-version/midi-clock.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-clock.js): helpers for sending MIDI clock pulses and following an external MIDI clock source.
- [`cdn-version/canvas.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/canvas.js): canvas drawing code.
- [`cdn-version/state.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/state.js): shared mutable state for UI settings and transport state.
- [`cdn-version/ui.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/ui.js): the UI root and coordinator that mounts the screen once and delegates binding/rendering to section views under `cdn-version/views/`.

Terms used in this plan:

- **Transport**: the repeating clock that decides musical step timing. In this repository it is either the internal `Tone.Transport` scheduler or an external MIDI clock source routed through `MidiClockReceiver` in [`cdn-version/midi-clock.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-clock.js).
- **Hidden state**: internal simulation values that affect behavior but are not the same thing as note output. In this repository that means traveler position, life, direction, pulse counters, regrowth state, and emitter phase state in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js).
- **Discrete event**: a note-worthy thing that happens at a distinct moment, such as a wall hit or a traveler hitting a dot cell or cross cell. In this repository those events currently map to `kick`, `dot`, and `strings`.
- **Sampling**: reading the latest state at regular times. In this repository, the draw loop samples engine state on each animation frame.
- **Discretization**: updating or evaluating a process in fixed steps. In this repository, the engine advances on sixteenth-note transport steps.
- **Quantization**: rounding values into bins. In this repository it is relevant when timing or interval settings are intentionally rounded to a grid, such as the step interval logic in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js).

Current architecture in plain language:

1. `Tone.Transport.scheduleRepeat(..., "16n")` in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js) calls `engine.tick(time)` when the app is using its internal clock.
2. `MidiClockReceiver` in [`cdn-version/midi-clock.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-clock.js) also ends up calling `engine.tick(Tone.now())` when the app is slaved to external MIDI clock.
3. Inside `tick(time)` in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js), the engine advances traveler state, applies collision-triggered energy loss, and returns explicit event objects when note-worthy collisions happen.
4. `main.js` reads those returned events and passes them to `midi.trigger(...)` in [`cdn-version/midi-output.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-output.js).
5. Separately, `requestAnimationFrame(drawLoop)` in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js) redraws the canvas.

The refactor in this plan does not change the user-facing instrument concept. It changes the code boundary so the timing model is explicit.

## Plan of Work

### Milestone 1: Make the event boundary explicit without changing behavior

Goal: convert the physics engine from “advance state and immediately call a collision callback” to “advance state and return a list of events.” At the end of this milestone, the sequencer should behave the same to the user, but the note event boundary will be visible in the code.

Work:

- In [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js), replace the constructor dependency on `onCollision` with an internal event buffer or a local array built during each step.
- In [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js), rename `tick(time)` to a clearer step-oriented name such as `advanceStep(time)` or keep `tick(time)` but make it return an object. The returned object must contain at least:
  - `events`: an array of event objects
  - `pulseCount`: the current pulse number after stepping
- Define a stable event object shape in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js). Each event object should include:
  - `type`: one of `"kick"`, `"dot"`, or `"strings"`
  - `time`: the transport time for note scheduling
  - `baseVelocity`
  - any existing event-specific fields already used by [`cdn-version/midi-output.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-output.js), such as `dx`, `dy`, `isMuted`, `noteMode`, or `wallType`
- In [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js), replace the current collision callback path with code that calls the engine step function, reads `result.events`, and passes each event to `midi.trigger(...)`.
- Keep the transport scheduling exactly as it is for this milestone. The purpose here is boundary clarity, not timing policy change.

Result:

- The engine will become a pure owner of hidden state plus event extraction.
- MIDI output will become an explicit consumer of returned events.
- A novice reader will be able to follow the timing path in order: transport -> engine step -> event list -> MIDI trigger.

Proof:

- Run the app and confirm that pressing Play still produces moving travelers and MIDI notes.
- Read the step site in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js) and verify that the returned event list is consumed there.

### Milestone 2: Record explicit step time and support richer hidden state safely

Goal: give the engine explicit timing state so future work can support more detailed motion without letting note timing drift away from the transport.

Work:

- In [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js), add explicit engine timing fields such as `lastStepTime` and keep the existing `pulseCount`.
- If needed, add a derived `stepDurationSeconds` or similar helper that is computed from transport time but does not replace the transport as the timing authority.
- Keep traveler motion and collision decisions aligned to the existing step boundaries for now. Do not add a free-running note scheduler inside the engine.
- Add comments in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js) where the hidden-state and event boundary could later support sub-step motion or interpolation for visuals.

Result:

- The engine will explicitly know when the last musical step happened.
- Future contributors will have a safe place to add richer motion logic without turning note timing into guesswork.

Proof:

- Start the app with internal clock and with external MIDI clock.
- Observe that note timing still follows the active transport source and that the app does not run two timing loops for notes.

### Milestone 3: Validate the new boundary and document the behavior

Goal: make the refactor easy to verify by a human and difficult to misunderstand later.

Work:

- Update [`README.md`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/README.md) if the final implementation names differ from the names proposed here.
- Add any small targeted automated tests that are practical in this repository. If automated browser tests are not practical yet, add a short manual verification checklist to this plan and keep it current.
- Record implementation outcomes and evidence in the `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` sections of this plan.

Result:

- The code and the documentation will describe the same timing architecture.
- A future contributor will be able to verify behavior without reverse engineering the runtime.

Proof:

- Run the validation commands in the `Validation and Acceptance` section.
- Check that the observed behavior matches the acceptance list below.

### Deferred UI Follow-up

This is no longer about a full structural rewrite, because the view-based rewrite is already in place. What remains is second-pass cleanup and validation.

Work that remains if the repository chooses a fuller UI follow-up:

- Extract the remaining large `appMarkup()` skeleton in [`cdn-version/ui.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/ui.js) into smaller card-layout builders if template maintenance becomes awkward.
- Add browser-level verification for viewport fit, control stability, and interaction regressions now that the UI is split across section views.
- Normalize any remaining copy and spacing inconsistencies across the section views in [`cdn-version/views/`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/views/).
- Consider whether repeated control patterns such as steppers and toggle rows should be promoted from helper functions into slightly richer reusable view primitives.

Observable outcome if this deferred work is done later:

- A contributor should be able to adjust card structure and copy without touching unrelated view modules.
- Manual browser checks should catch layout drift and interaction regressions before they are reported by ear or by eye.

## Concrete Steps

All commands below assume the working directory is the repository root:

```bash
cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer
```

1. Inspect the current CDN files before editing:

```bash
sed -n '1,260p' cdn-version/main.js
sed -n '1,320p' cdn-version/physics.js
sed -n '1,260p' cdn-version/midi-output.js
```

Expected signs of the pre-refactor code:

```text
engine.tick(time)
this.onCollision("kick", time, ...)
this.onCollision("dot", time, ...)
this.onCollision("strings", time, ...)
```

2. Implement the event-returning engine refactor described in `Plan of Work`.

3. Start a local server so the browser can load the CDN app correctly:

```bash
python3 -m http.server 8080
```

Expected terminal output:

```text
Serving HTTP on 0.0.0.0 port 8080 (http://0.0.0.0:8080/) ...
```

4. Open `http://localhost:8080/cdn-version/` in a browser.

5. Verify internal clock mode:

- Press the power or transport control that initializes audio and MIDI.
- Press Play.
- Confirm the canvas animates.
- Confirm note events still fire on traveler impacts if a MIDI output is selected.

6. Verify external clock mode:

- Enable Receive Clock in the UI.
- Select a MIDI clock input.
- Start the external DAW or hardware sequencer.
- Confirm the app begins advancing only when the external clock starts.
- Confirm the app stops when the external clock stops.

7. Inspect the git diff to confirm the architectural boundary is obvious:

```bash
git diff -- README.md cdn-version/implementation_plan.md cdn-version/main.js cdn-version/physics.js
```

Expected signs of success in the diff:

```text
- constructor(state, commit, onCollision)
+ constructor(state, commit)

- this.onCollision("dot", time, { ... })
+ events.push({ type: "dot", time, ... })

+ const stepResult = engine.advanceStep(time)
+ stepResult.events.forEach((event) => midi.trigger(event.type, event.time, event))
```

If the final implementation keeps the method name `tick(time)` instead of renaming it, the acceptance criterion is the same: the function must return event objects and `main.js` must consume them explicitly.

## Validation and Acceptance

Automated validation completed for this implementation:

```bash
cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer
node cdn-version/test-logic.js
npx playwright test tests/example.spec.js --project=chromium
```

Observed result:

```text
node cdn-version/test-logic.js
  passed with exit code 0

npx playwright test tests/example.spec.js --project=chromium
  passed with exit code 0
```

What these automated checks cover:

1. Pure timing and routing helpers are stable outside the browser.
   `cdn-version/test-logic.js` verifies direction mapping, note resolution helpers, duration math, routed output fallback, expired-voice pruning, oldest-voice selection, and CC cache key generation.

2. The CDN app still mounts under the local Vite server.
   `tests/example.spec.js` verifies that `/cdn-version/` loads, the main transport button is visible, the main canvas is present, and the MIDI + Clock section renders in Chromium.

Manual browser checklist for the timing boundary:

1. Start the local app with `npx vite --host 127.0.0.1 --port 3001` or the Playwright config web server and open `http://127.0.0.1:3001/cdn-version/`.
2. In internal clock mode, press `RUN SEQUENCER` and confirm travelers animate continuously while note events remain transport-locked.
3. Change mute gap, regrowth, birth decay, and lifetime cap values and confirm the canvas and trigger density respond without freezing transport.
4. Change per-family routing or channels and confirm the UI updates effective output labels without needing a full remount.
5. Change dots and strings direction maps independently and confirm the controls move separately rather than sharing one map.
6. Toggle Receive Clock on, select a clock input, and confirm the app waits for external transport rather than starting the internal step loop immediately.
7. With a real external MIDI clock source attached, start and stop that source and confirm the app follows that source only; this remains the required hardware/manual acceptance step.

Validation is complete only when a human can observe the following behaviors:

1. Internal transport still works.
   Run a local server, open `http://localhost:8080/cdn-version/`, press Play, and observe the grid animating and MIDI notes firing in time.

2. External MIDI clock still works.
   Enable Receive Clock, choose an input, start the external source, and observe the app begin stepping only from the external transport.

3. There is only one musical timing owner at a time.
   When Receive Clock is enabled and an external source is active, the app must not also run the internal `Tone.Transport.scheduleRepeat(..., "16n")` loop for note timing.

4. The event boundary is visible in code.
   Reading [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js) should show an explicit returned event list being consumed there. Reading [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js) should show event objects being created there.

5. Existing musical mappings still behave the same.
   Wall hits still produce `kick` events. Dot hits still produce the dot note plus the mapped hat note. Cross hits still produce `strings` events.

Automated tests were added in this repository, but they do not replace manual hardware-backed acceptance for external MIDI clock and real device routing.

## Idempotence and Recovery

- Editing `README.md` and this plan is idempotent. Re-applying these documentation changes does not damage repository state.
- The planned code refactor should also be idempotent when reapplied carefully because it is structural, not migratory. It does not mutate saved user data or external devices.
- Starting `python3 -m http.server 8080` is safe to retry. If port `8080` is busy, stop the old server or use another port such as `8081` and open `http://localhost:8081/cdn-version/`.
- If the browser fails to expose MIDI devices, confirm the page is being served from `http://localhost:...` rather than opened with `file://`.
- If the refactor breaks note output midway, the safest recovery is to inspect `git diff`, keep the event object shape aligned with `midi.trigger(...)`, and retry. Do not introduce a second timing loop as a quick fix.

## Artifacts and Notes

Important evidence captured during planning:

```text
Current internal scheduler in cdn-version/main.js:
  loopId = Tone.Transport.scheduleRepeat((time) => {
      engine.tick(time);
      if (state.midi.clock.sendEnabled) {
          sendClockTick(...)
      }
  }, "16n");

Current implicit event boundary in cdn-version/physics.js:
  this.onCollision("kick", time, {...})
  this.onCollision("dot", time, {...})
  this.onCollision("strings", time, {...})

Current draw-only visual loop in cdn-version/main.js:
  function drawLoop() {
      resizeCanvas();
      renderer.draw();
      requestAnimationFrame(drawLoop);
  }
```

## Interfaces and Dependencies

Existing external dependencies used by the CDN app:

- `Tone.js` from the CDN script tag in [`cdn-version/index.html`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/index.html): transport scheduling and time conversion.
- `Tonal` from the CDN script tag in [`cdn-version/index.html`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/index.html): scale and note lookup in [`cdn-version/midi-output.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-output.js).
- `WebMidi` from the CDN script tag in [`cdn-version/index.html`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/index.html): MIDI device enumeration, note output, and clock I/O.

Interfaces that must exist at the end of the timing refactor:

- In [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js), the engine must expose a single step function that advances simulation state and returns event data. The final name may be `advanceStep(time)` or `tick(time)`, but it must behave like this:

```js
const stepResult = engine.advanceStep(stepTime);
// or engine.tick(stepTime)

stepResult = {
  pulseCount: Number,
  events: [
    {
      type: "kick" | "dot" | "strings",
      time: stepTime,
      baseVelocity: Number,
      dx: Number,
      dy: Number,
      isMuted: Boolean,
      noteMode: Number,
      wallType: "short" | "long"
    }
  ]
};
```

- In [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js), the transport callback must explicitly consume those events:

```js
const stepResult = engine.advanceStep(time);
stepResult.events.forEach((event) => {
  midi.trigger(event.type, event.time, event);
});
```

- In [`cdn-version/midi-output.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-output.js), `trigger(type, time, context)` must continue accepting the same logical event types so the refactor does not force unrelated UI or MIDI mapping changes.

Revision note: 2026-03-22. This document was rewritten because the older content described creating the CDN app from scratch, but the repository already contains that app. The new plan focuses on the actual next task: making the timing boundary explicit and testable.
Revision note: 2026-03-22. This document was updated again after the collision-triggered energy rewrite so that the living sections, current architecture notes, and deferred UI follow-up match the repository’s actual state instead of the earlier callback-era and pre-view-rewrite structure.
