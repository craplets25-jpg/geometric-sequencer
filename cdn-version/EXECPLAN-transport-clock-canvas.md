# Re-architect CDN transport, clock authority, and canvas timing (Milestones 1–5 implemented)

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

No repository-root `PLANS.md` file exists in this checkout as of 2026-04-02, so this document embeds the full execution context directly and follows the ExecPlan structure from the user-provided guide.

## Purpose / Big Picture

The full user-visible goal is to make the CDN app musically reliable under both internal and external clock modes while keeping canvas rendering aligned with the engine’s true timing model. After the entire plan is complete, a user should be able to run internal transport with stable output timing, run external clock mode as true pulse-follow slave sync (not BPM-follow approximation), and use a canvas path that is intentionally chosen as either discrete step-triggered rendering or true continuous interpolation.

This plan is now structured as a multi-milestone roadmap. Milestones 1–5 are implemented in this branch: canvas redraw is on-demand and Tone.Draw-bridged, external receive follows incoming pulse phase, outgoing clock uses dedicated 24-PPQN pulses, and note lifecycle bookkeeping no longer uses browser timers as musical truth.

## Progress

- [x] (2026-04-02 00:00Z) Re-read `cdn-version/main.js` and confirmed the always-on render path (`drawLoop()` calling `resizeCanvas()` + `renderer.draw()` each frame).
- [x] (2026-04-02 00:10Z) Re-read `cdn-version/event-scheduler.js` and confirmed duplicate `primeFromStep()` definitions and duplicate `queueHead` reset in `clear()`.
- [x] (2026-04-02 00:20Z) Milestone 1: implemented dirty-render gating in `cdn-version/main.js` with `canvasDirty` and `requestCanvasRender()`.
- [x] (2026-04-02 00:30Z) Milestone 1: wired render requests to engine steps, state subscriptions, UI edit handlers, and resize events so canvas updates remain observable and responsive.
- [x] (2026-04-02 00:40Z) Milestone 1: removed duplicate scheduler artifacts in `cdn-version/event-scheduler.js`.
- [x] (2026-04-02 00:50Z) Milestone 1 validation: ran `cdn-version` logic tests and confirmed pass.
- [x] (2026-04-02 01:00Z) Recorded Milestone 1 outcomes and evidence in this plan.
- [x] (2026-04-03 00:20Z) Replaced perpetual RAF redraw architecture with a single on-demand redraw request path in `cdn-version/main.js` (`requestCanvasRender` + RAF coalescing).
- [x] (2026-04-03 00:25Z) Added `Tone.Draw` bridge for musical redraw requests in `runEngineStep(time)` via `requestMusicalCanvasRender(time)`.
- [x] (2026-04-03 00:30Z) Verified non-musical redraw triggers remain wired for resize, state subscription updates, and direct engine-edit handlers.
- [x] (2026-04-03 00:35Z) Milestone 5 complete: committed to discrete step-triggered canvas model (no unconditional RAF loop).
- [x] (2026-04-03 01:10Z) Milestone 2 complete: external MIDI clock mode now steps the engine from incoming pulses (every 6 MIDI clocks) and no longer retunes `Tone.Transport.bpm` as timing authority.
- [x] (2026-04-03 01:20Z) Milestone 3 complete: replaced 16th-note burst clock sending with dedicated 24-PPQN pulse scheduling (`"8i"` transport interval) and explicit start/stop pulse semantics.
- [x] (2026-04-03 01:30Z) Milestone 4 complete: removed `performance.now()`/`setTimeout()` note-lifecycle truth from `midi-output.js`; active voices now track Tone-time end boundaries.
- [x] (2026-04-03 01:45Z) Reviewed collision-dynamics-to-MIDI velocity mapping; confirmed `baseVelocity` is derived from traveler life only and documented preservation decision for this patch.
- [x] (2026-04-04 00:20Z) Implemented modular trigger/CV collision model in `physics.js` with `transientCV`, `bodyCV`, `hardnessCV`, and per-family velocity responses.
- [x] (2026-04-04 00:30Z) Updated MIDI output to consume family-specific velocities (`context.velocities.<family>`) while keeping family sliders as final trim.
- [x] (2026-04-04 00:40Z) Added compact Impact Dynamics UI controls (Freshness Window, Dot Hardness, Hat Attack Bias, Dots Body Bias, Repeat Damping) and wired state/engine updates.
- [x] (2026-04-04 01:30Z) Began rescue simplification pass: removed overbuilt CV family model and reverted to one shared life-based collision-velocity path.
- [x] (2026-04-04 01:35Z) Removed traveler merge/dedup block in `physics.js` while preserving existing traveler cap and slot reuse behavior.
- [x] (2026-04-04 01:40Z) Replaced overbuilt dynamics UI with one new `Decay Curve Shape` control and kept canonical emitter decay/life control as the main decay/lifetime story.
- [x] (2026-04-04 02:10Z) Applied cross behavior decision: removed user-placed cross editing while preserving built-in cross pattern/reset behavior.
- [x] (2026-04-04 02:20Z) Added snare family and layered cross-hit triggering (`strings` + `snare`) sharing the same collision-derived velocity path.
- [x] (2026-04-04 02:30Z) Added drum note selection controls for kick/snare/hat and integrated snare into routing/dynamics family scaffolding.

## Surprises & Discoveries

Observation: Grid/canvas edits initiated through engine methods (for example `clickGrid`, `fillGrid`, `resetSystem`) do not necessarily flow through `state.update`, so subscription-based redraw alone is insufficient.
Evidence: In `cdn-version/main.js`, handlers call engine methods directly and then `render()`, which only targets UI. Explicit canvas dirty requests were needed in those handlers.

Observation: The scheduler duplicate definitions are harmless at runtime only because later method declarations overwrite earlier ones, but this is brittle and confusing in a timing-critical module.
Evidence: `event-scheduler.js` defined `primeFromStep()` twice before cleanup.

Observation: Tone.Draw can be used as a scheduling bridge without doing any canvas work inside the transport callback.
Evidence: `runEngineStep(time)` now schedules `requestCanvasRender()` through `Tone.Draw.schedule(..., time)` and does not call renderer methods directly.

Observation: A perpetual RAF loop is not required for the current discrete-state renderer; one-shot RAF coalescing preserves responsiveness while removing idle redraw work.
Evidence: `requestCanvasRender()` marks dirty and schedules a single RAF if one is not already pending.

Observation: External clock phase-follow can be introduced without moving canvas work into transport callbacks by driving `runEngineStep` from receiver pulses and keeping redraw via Tone.Draw.
Evidence: `MidiClockReceiver` now emits every MIDI clock pulse; `runExternalClockTick` advances steps only on pulse multiples of 6 and delegates redraw through the existing musical redraw path.

Observation: Outgoing MIDI clock pulse regularity improves when driven from a dedicated transport loop instead of six-pulse bursts in the 16th-note callback.
Evidence: Internal mode now schedules `MidiClockManager.sendPulse(...)` on an `"8i"` repeat loop and sends `start` only on the first pulse.

Observation: Voice lifecycle tracking no longer requires browser timers when we keep note truth in Tone time and prune on scheduling operations.
Evidence: `playFamilyNote` stores `endTime` in seconds, and `pruneActiveNotes` filters by Tone time with no `setTimeout()` cleanup path.

Observation: Rescue simplification showed the previous modular CV layer was overbuilt for V1 and made behavior harder to explain.
Evidence: Replaced `control`/`velocities` event payload fields and family-specific collision formulas with a single shared `baseVelocity` path derived from remaining traveler life.

Observation: Removing traveler merge keeps coincident travelers musically distinct and preserves their individual histories.
Evidence: The post-tick merge block keyed by `x,y,dx,dy` was removed; traveler cap behavior still comes from fixed pool size plus oldest-slot reuse in `spawnTraveler()`.

Observation: Cross layering (`strings` + `snare`) can be added without changing pitch resolution behavior for strings.
Evidence: Cross-hit branch now emits both `strings` (direction-resolved pitch) and `snare` (fixed-note family), each using the same shared collision `baseVelocity`.

Observation: Disabling user cross placement does not require removing right-click event suppression.
Evidence: `CanvasView` still prevents the browser context menu; `main.js` now treats canvas secondary action as a no-op.

## Decision Log

- Decision: Implement a dirty-flag render loop rather than replacing the loop with Tone.Draw in this change.
  Rationale: This gives immediate measurable reduction in unnecessary frame work without changing transport authority or introducing new clock coupling during the same patch.
  Date/Author: 2026-04-02 / OpenAI

- Decision: Trigger canvas redraw from step execution (`runEngineStep`) and from direct engine-edit handlers.
  Rationale: These are the two places where visual state changes outside pure UI state rendering.
  Date/Author: 2026-04-02 / OpenAI

- Decision: Clean duplicate methods in `event-scheduler.js` as part of this execution.
  Rationale: The duplicates are refactor drift in timing-related code and should be removed while touching this area.
  Date/Author: 2026-04-02 / OpenAI

- Decision: Reframe this file as the master architecture ExecPlan and mark the landed patch as Milestone 1.
  Rationale: Review feedback correctly noted that the prior revision was a strong narrow patch plan, but not sufficient as the full transport/clock/canvas roadmap.
  Date/Author: 2026-04-02 / OpenAI

- Decision: Implement Tone.Draw as the musical redraw trigger while keeping non-musical redraws on explicit dirty requests.
  Rationale: This matches the step-based engine model and keeps transport callbacks free of direct canvas/UI work.
  Date/Author: 2026-04-03 / OpenAI

- Decision: Remove the unconditional `requestAnimationFrame(drawLoop)` loop and switch to one-shot RAF redraw coalescing.
  Rationale: The current renderer draws discrete engine state and does not require continuous interpolation frames.
  Date/Author: 2026-04-03 / OpenAI


- Decision: In external clock mode, stop using Tone transport as the step driver and step directly from incoming MIDI pulse phase.
  Rationale: This makes incoming clock pulses the actual phase authority instead of a BPM-follow approximation.
  Date/Author: 2026-04-03 / OpenAI

- Decision: Drive outgoing MIDI clock with a dedicated internal pulse loop at `"8i"` (24 PPQN relative to quarter-note ticks).
  Rationale: This decouples clock output from coarse 16th-note step batching and gives explicit pulse-level scheduling.
  Date/Author: 2026-04-03 / OpenAI

- Decision: Remove browser timer note-lifecycle truth in `midi-output.js` and track active voice end boundaries in Tone time.
  Rationale: Eliminates mixed timing domains for voice bookkeeping and keeps note lifecycle aligned with the same scheduling clock.
  Date/Author: 2026-04-03 / OpenAI

- Decision: Preserve the current traveler-life-based collision velocity mapping in this patch and document it explicitly.
  Rationale: Expanding to richer collision-intensity modeling (impact type/rebound/vector-delta weighting) is possible but changes musical behavior; keeping mapping stable is safer while transport/clock refactors settle.
  Date/Author: 2026-04-03 / OpenAI

- Decision: Reverse the overbuilt modular-CV dynamics draft and adopt a one-path life-based collision velocity model for V1.
  Rationale: Simpler musical meaning: collision velocity is shared, sampled from remaining traveler life, then trimmed per family only by existing sliders.
  Date/Author: 2026-04-04 / OpenAI

- Decision: Add exactly one new dynamics control (`Decay Curve Shape`) acting only on life->velocity mapping at collision time.
  Rationale: Meets expressivity requirement without introducing new expressive axes (hardness/freshness/attack-body splits).
  Date/Author: 2026-04-04 / OpenAI

- Decision: Remove traveler merging in the CDN engine.
  Rationale: Coincident travelers should remain distinct entities; traveler cap/eviction is already bounded by pool size and oldest-slot reuse.
  Date/Author: 2026-04-04 / OpenAI

- Decision: Remove user-placed cross editing and keep crosses as built-in pattern-only cells.
  Rationale: Matches the requested design boundary: crosses are structural pattern elements, not user-editable in this patch.
  Date/Author: 2026-04-04 / OpenAI

- Decision: Layer snare with strings on cross hits instead of replacing strings.
  Rationale: Keeps existing pitched-strings behavior and adds deliberate drum reinforcement on the same trigger source.
  Date/Author: 2026-04-04 / OpenAI
## Outcomes & Retrospective

Milestone 1 is complete and validated, and Milestone 5 is now complete: the canvas path uses a Tone.Draw musical trigger plus on-demand dirty redraw requests, with no perpetual unconditional redraw loop. Scheduler duplication noise remains removed. Logic tests and build still pass.

Milestones 2–4 are now implemented in this branch: external receive uses pulse-phase stepping, outgoing clock uses dedicated 24-PPQN pulse scheduling, and note lifecycle bookkeeping no longer depends on browser timers as musical truth. The dynamics layer was then simplified in a rescue pass to one shared life-based collision-velocity path plus one decay-curve-shape control.

The remaining architectural follow-up is hardening and validating these paths against more external hardware scenarios, but the prior BPM-follow and step-burst clock architecture has been removed from the CDN path. This pass also locks crosses to built-in pattern behavior and layers snare with strings on cross hits through the same shared velocity path.

## Context and Orientation

The relevant app is `cdn-version/`.

`cdn-version/main.js` orchestrates playback, step scheduling, MIDI integration, UI wiring, and canvas rendering. A "dirty render" in this document means a redraw requested only when content may have changed.

`cdn-version/canvas.js` is the renderer that reads current engine state and paints it.

`cdn-version/event-scheduler.js` is a small queue that stores timestamped events emitted from physics steps and drains due events.

`cdn-version/physics.js` advances simulation state on sequencer steps and generates note events.

## Plan of Work

Milestone 1 (completed) constrained canvas drawing in `cdn-version/main.js` with dirty rendering, wired redraw triggers for state and engine mutation paths, and removed scheduler duplicate artifacts in `cdn-version/event-scheduler.js`.

Milestone 2 (completed) updated `cdn-version/main.js` and `cdn-version/midi-clock.js` so external clock mode advances the sequencer from incoming pulse flow; incoming BPM is now display/follow information rather than transport authority.

Milestone 3 (completed) replaced step-derived outgoing clock emission with explicit 24-PPQN pulse scheduling in internal-master mode using a dedicated pulse repeat loop in `cdn-version/main.js` and a pulse sender in `cdn-version/midi-clock.js`.

Milestone 4 (completed) removed mixed timing-domain authority in `cdn-version/midi-output.js` by switching voice lifecycle bookkeeping from browser timers to Tone-time end boundaries.

Milestone 5 (completed) now uses the discrete step-triggered model: musical changes schedule redraw requests through Tone.Draw, while non-musical mutations call the same dirty redraw request path. The perpetual unconditional redraw loop has been removed.

## Concrete Steps

All commands were run from `/workspace/geometric-sequencer` unless stated otherwise.

Inspected baseline files.

    sed -n '1,280p' cdn-version/main.js
    sed -n '1,200p' cdn-version/event-scheduler.js

Applied code edits.

    (edited cdn-version/main.js)
    (edited cdn-version/midi-clock.js)
    (edited cdn-version/midi-output.js)
    (edited cdn-version/midi-logic.js)
    (edited cdn-version/EXECPLAN-transport-clock-canvas.md)

Validated logic behavior.

    cd cdn-version
    node ./test-logic.js

Expected and observed output:

    test-logic.js: all checks passed

Validated build after Tone.Draw redraw bridge refactor.

    cd cdn-version
    npm run build

Expected and observed output:

    vite v7.2.0 building for production...
    ✓ built in <time>

## Validation and Acceptance

Acceptance criteria for this execution:

Milestone 1 acceptance:

The CDN logic test command passes after the refactor.

During playback, canvas updates continue because each transport step schedules a redraw request via `Tone.Draw` in `runEngineStep(time)`.

User edits that bypass `state.update` still redraw because relevant handlers now mark the canvas dirty directly.

Window resize still causes redraw, but expensive layout reads are no longer executed every animation frame when the scene is unchanged.

Milestone 2–4 acceptance (implemented in code, validate with hardware when available):

External clock mode now steps from incoming MIDI pulse flow (`clockCount % 6 === 0`) and does not set `Tone.Transport.bpm` as runtime authority.

Outgoing clock send now runs on a dedicated pulse loop (`"8i"`) and emits a pulse every callback, with start sent on the first pulse.

MIDI note lifecycle bookkeeping now stores voice `endTime` in Tone seconds and prunes by Tone time with no `setTimeout` cleanup path.

Canvas mode remains discrete and on-demand via Tone.Draw + dirty redraw requests.

Collision velocity mapping review: velocity is now one shared life-based path (`baseVelocity`) sampled at collision time and shaped only by the decay-curve control plus existing family trim sliders.

Cross behavior review: user cross placement is disabled; built-in crosses remain and cross hits now emit both `strings` and `snare` events intentionally layered.

## Idempotence and Recovery

These edits are source-only and idempotent under normal version-control workflow. Re-running tests is safe.

If behavior regresses, the safe rollback path is:

    git checkout -- cdn-version/main.js cdn-version/midi-clock.js cdn-version/midi-output.js cdn-version/midi-logic.js

Then re-apply changes incrementally and rerun `cd cdn-version && node ./test-logic.js`.

## Artifacts and Notes

Key evidence command and result:

    cd cdn-version && node ./test-logic.js
    test-logic.js: all checks passed

## Interfaces and Dependencies

No external dependencies were added.

`EventScheduler` interface remains unchanged (`primeFromStep`, `drainEventsAt`, `clear`, `getStats`).

`MidiClockManager` now exposes pulse-level sending via `sendPulse(output, time, shouldSendStart)` and still exposes `sendStop` and `Receiver`.

`main.js` now runs two separate internal transport loops when needed: a 16th-note step loop for engine ticks and a dedicated `"8i"` pulse loop for outgoing MIDI clock.

`midi-output.js` voice bookkeeping now tracks `voice.endTime` in Tone seconds and uses pruning on access instead of browser timer cleanup.

The render-path contract remains `requestCanvasRender()` + one-shot RAF coalescing and a `requestMusicalCanvasRender(time)` Tone.Draw bridge.

## Revision Note

This plan was revised after review feedback to explicitly restore the larger transport/clock/canvas mission and treat the already-landed dirty-render + scheduler cleanup patch as Milestone 1 rather than the full solution.

Revision (2026-04-03): updated the canvas milestone to an implemented discrete model using Tone.Draw-triggered musical redraw requests plus one-shot coalesced dirty redraws for non-musical changes; removed the perpetual unconditional redraw loop from `cdn-version/main.js` and logged validation commands.

Revision (2026-04-03, later): implemented Milestones 2–4 in code by moving external mode to pulse-phase authority, adding dedicated internal 24-PPQN outgoing pulse scheduling, and removing browser-timer note lifecycle truth in MIDI output.

Revision (2026-04-03, velocity review): added an explicit collision-velocity audit note, confirmed current model is traveler-life-based, and preserved that mapping unchanged for safety.

Revision (2026-04-04, modular dynamics): replaced life-only collision velocity mapping with a modular trigger/CV model and added compact Impact Dynamics controls to tune family-specific response behavior.

Revision (2026-04-04, cross+snare layering): removed user cross editing, preserved built-in cross pattern/reset behavior, added snare family, and layered snare with pitched strings on cross hits.
