# MIDI Mapping and MIDI Clock Sync for Geometric Sequencer

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

## Purpose / Big Picture

After this change, the CDN version of Geometric Sequencer gains three capabilities:

1. **WebMidi.js Integration**: Replace raw Web MIDI API usage with `webmidi@2.0.0` loaded from CDN, matching the Neural Drum Machine (NDM) setup as closely as possible.

2. **GM-Standard MIDI Drum Mapping**: The sequencer sends GM-friendly drum notes for fixed-pitch drum events, with user-configurable note numbers for `kick` and `hat`. `strings` and `dots` remain scale-driven.

3. **Bidirectional MIDI Clock**: The sequencer can both send MIDI clock and follow incoming MIDI clock from a DAW or hardware sequencer.

**What the user can do after implementation:**
- Start the sequencer, select a MIDI output, and hear a DAW drum rack respond immediately to GM-friendly drum notes.
- Change the kick note from 36 to 35 in the UI and hear the difference instantly.
- Enable "Send Clock," start the sequencer, and observe an external DAW in External Sync follow the sequencer BPM.
- Enable "Receive Clock," select a clock input port, press play in the DAW, and observe the sequencer start, stop, and follow tempo changes.

---

## Progress

- [/] Rewrite the Vite/TypeScript ExecPlan for a CDN-only plain JS architecture and get user approval.
- [ ] Create the standalone CDN app shell in `cdn-version/`.
- [ ] Add CDN script tags for `Tone`, `Tonal`, and `WebMidi`.
- [ ] Create a plain mutable `state` object and direct render/update wiring.
- [ ] Create `midi-output.js` using the global `WebMidi` object.
- [ ] Add GM drum mapping to state and MIDI trigger logic.
- [ ] Add note mapping UI controls.
- [ ] Create `midi-clock.js` with clock sender.
- [ ] Wire clock sender into the internal `16n` scheduler.
- [ ] Add clock receiver to `midi-clock.js`.
- [ ] Wire clock receiver as the alternative to the internal `Tone.Transport.scheduleRepeat(..., '16n')`.
- [ ] Add MIDI Clock UI controls.
- [ ] Verify all three milestones end-to-end.

## Surprises & Discoveries

- `cdn-version/` currently contains planning docs only. There is no existing CDN implementation to modify, so this work must create the standalone runtime files there.
- The current `midi-version` plan still assumes Vite, TypeScript, npm installs, and Hub/View files. Those assumptions must not be carried into the CDN implementation.
- In the audio branch, hat audio is effectively produced on dot impact. The CDN MIDI plan must preserve that behavior instead of inventing a separate hat collision source.

## Decision Log

- **Decision**: Use `webmidi@2.0.0` via CDN, not `webmidi@3.x` via npm.
  **Rationale**: The CDN rewrite should copy the NDM MIDI and clock patterns as directly as possible. NDM uses the global `WebMidi` object from `webmidi@2.0.0`, so we adopt the same runtime model.
  **Date**: 2026-03-22

- **Decision**: All runtime dependencies must be served via CDN.
  **Rationale**: "CDN only" applies to the whole runtime, not just WebMidi. `Tone` and `Tonal` must also be loaded from CDN instead of npm or bundler imports.
  **Date**: 2026-03-22

- **Decision**: The CDN app uses plain state and direct DOM wiring, not the Magenta Hub/View hierarchy.
  **Rationale**: Earlier direction was to simplify the architecture to a plain mutable state object, keep the physics/canvas/MIDI logic, and drop the class-heavy Hub/View layer.
  **Date**: 2026-03-22

- **Decision**: Hat MIDI is emitted on dot impacts.
  **Rationale**: This matches the audio version's behavior more closely. The current MIDI branch has a dead `hat` output path but no hat collision source.
  **Date**: 2026-03-22

- **Decision**: Clock output uses the same port as note output.
  **Rationale**: Simpler and consistent with typical hardware workflows. This can be split later if needed.
  **Date**: 2026-03-22

- **Decision**: External clock fully replaces the internal `16n` scheduler when active.
  **Rationale**: Running two timing sources causes drift. This follows the NDM pattern directly.
  **Date**: 2026-03-22

## Outcomes & Retrospective

_(Will be written after implementation.)_

---

## Context and Orientation

### The two projects

**Geometric Sequencer CDN target**
Location: `d:\github_repos\music-making-and-code\geometric-sequencer\cdn-version\`
Build/run model: Plain HTML, CSS, and JavaScript served from a local HTTP/HTTPS server. No bundler, no TypeScript, no npm runtime installs.
Architecture target: A plain `state` object plus direct DOM event handlers, direct render functions, a `requestAnimationFrame` visual loop, and `Tone.Transport` for internal `16n` scheduling.

**Neural Drum Machine (reference)**
Location: `d:\Github Repos 1\music-projects\neural-drum-machine\neural-drum-machine\`
Build: Plain JS, CDN script tags, no bundler.
MIDI: Uses `webmidi@2.0.0` for all MIDI I/O and MIDI clock send/receive.

### Required CDN dependencies

The CDN implementation must load these libraries in `index.html` before the local app entry code:

```html
<script src="https://cdn.jsdelivr.net/npm/tone@14.8.49/build/Tone.js"></script>
<script src="https://cdn.jsdelivr.net/npm/tonal@6.4.2/browser/tonal.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/webmidi@2.0.0/webmidi.min.js"></script>
<script type="module" src="./main.js"></script>
```

These expose the globals `Tone`, `Tonal`, and `WebMidi`.

### Runtime constraints

- The app must be served from `localhost` or another secure context. `file://` is not a supported execution mode for Web MIDI.
- No TypeScript files, Vite config, npm install steps, `env.d.ts`, or package-driven runtime assumptions may appear in the CDN plan.
- The implementation must be created under `cdn-version/`, not layered on top of `midi-version/`.

---

## Target Architecture

The CDN implementation will create a standalone app with these local files:

- `index.html`: layout, CDN `<script>` tags, and app mount points
- `style.css`: styles copied/adapted from the current UI
- `main.js`: bootstraps state, DOM bindings, MIDI init, transport, and render loop
- `state.js`: exports the mutable `state` object and helper update functions
- `ui.js`: renders controls and binds UI events to state updates
- `physics.js`: traveler simulation, internal `16n` tick scheduling, collision generation
- `midi-output.js`: WebMidi enable/init, port refresh, output selection, note sending, panic
- `midi-clock.js`: clock sender and receiver utilities
- `canvas.js`: canvas rendering for grid, travelers, flashes, and overlays

State is a plain object, not a Hub instance. At minimum, `state.midi` must contain:

```javascript
midi: {
  selectedOutputId: null,
  availableOutputs: [],
  availableInputs: [],
  channels: { kick: 9, hat: 9, strings: 0, dots: 1 },
  velocities: { kick: 100, hat: 70, strings: 90, dots: 90 },
  durationMs: 100,
  noteMap: { kick: 36, hat: 42 },
  clock: {
    sendEnabled: false,
    receiveEnabled: false,
    receiveInputId: null
  }
}
```

The render/update model is:

1. UI handlers mutate `state`
2. A central `renderUI()` reflects the latest state into the DOM
3. `Tone.Transport.scheduleRepeat(..., '16n')` drives the internal physics clock when not slaved
4. `requestAnimationFrame` drives visual redraws
5. Physics emits collision events, and MIDI output is triggered directly from those collisions

---

## Antipattern Analysis

These are the patterns in the current MIDI branch that the CDN implementation must not copy forward.

### 1. Raw byte manipulation instead of library calls
**Current pattern**: Manual `NOTE_ON` / `NOTE_OFF` byte arrays.
**NDM pattern**: `output.playNote(...)`

**Fix**: Use `WebMidi` note helpers for note output and built-in clock helpers for transport sync.

### 2. Manual clock bridging math
**Current pattern**: Bridge `Tone` time to `performance.now()` manually.
**NDM pattern**: `let delay = (time - Tone.now()) * 1000;` then `time: '+delay'`

**Fix**: Stay inside the `Tone` + `WebMidi` timing model. Use delay strings or WebMidi-native scheduling.

### 3. Port management via array index instead of stable device ID
**Current pattern**: Device selection by numeric position in the output list.
**NDM pattern**: `output.id` / `input.id` + `WebMidi.getOutputById()` / `WebMidi.getInputById()`

**Fix**: Store stable string IDs in state and re-resolve devices after every refresh.

### 4. No MIDI input enumeration
**Current pattern**: Output-only enumeration.
**NDM pattern**: Enumerates both outputs and inputs.

**Fix**: Build both output and input selectors on every device refresh.

### 5. Hardcoded drum note numbers in trigger logic
**Current pattern**: Fixed note numbers buried in a switch.
**NDM pattern**: Central drum-note lookup (`midiDrums`)

**Fix**: Put `kick` and `hat` note numbers in `state.midi.noteMap` with GM defaults.

### 6. Missing hot-plug rebuild logic
**Current pattern**: Minimal raw API `statechange` handling.
**NDM pattern**: `WebMidi.addListener('connected', ...)` and `WebMidi.addListener('disconnected', ...)`

**Fix**: Rebuild both output and input lists on every connect/disconnect event.

### 7. Dead `hat` output path
**Current pattern**: MIDI output code supports `hat`, but physics never emits a hat collision event.

**Fix**: Dot impacts trigger both the scale-driven dot MIDI note and the mapped hat MIDI note, preserving the audio-version behavior.

---

## Plan of Work

### Foundation: Create the CDN Runtime Surface

**Scope**: Create the standalone runtime files in `cdn-version/` and wire up CDN-served globals.

**What exists at the end**: `cdn-version/` can be served as a static app shell with global `Tone`, `Tonal`, and `WebMidi` available to local JS files.

#### File changes

##### [NEW] `index.html`

- Create the app shell HTML.
- Add the three required CDN `<script>` tags for `Tone`, `Tonal`, and `WebMidi`.
- Load `main.js` as the local app entry.
- Include placeholders for the sidebar controls, canvas, and status overlay.

##### [NEW] `style.css`

- Port the existing UI look and feel needed by the MIDI controls, note mapping card, clock controls, canvas wrapper, and status overlay.

##### [NEW] `state.js`

- Export the plain mutable `state` object.
- Export helper functions for shallow/nested updates as plain JS utilities.
- Do not recreate the Hub/View abstraction.

##### [NEW] `main.js`

- Bootstrap state, physics, MIDI output, clock helpers, canvas renderer, UI render, and DOM event binding.
- Start the `requestAnimationFrame` visual loop.
- Keep `Tone.Transport` available for the internal `16n` scheduler.

---

### Milestone 1: WebMidi.js Integration + GM Note Mapping

**Scope**: Replace raw MIDI handling with CDN-loaded `WebMidi`, add stable port ID handling, add GM drum mapping controls, and preserve the audio-version collision behavior.

**What exists at the end**: MIDI notes are sent with `output.playNote(...)`, device selection uses stable IDs, both outputs and inputs are visible, and kick/hat mapping can be changed in the UI.

#### File changes

##### [NEW] `midi-output.js`

Implement:

- `enableMidi()`
  - Calls `WebMidi.enable(err => { ... })`
  - Shows a clear error if MIDI is unavailable
- `refreshMidiDevices()`
  - Reads `WebMidi.outputs` and `WebMidi.inputs`
  - Stores arrays of `{ id, name }` in `state.midi.availableOutputs` and `state.midi.availableInputs`
  - Restores the selected output by ID if still present
- `selectOutput(outputId)`
  - Resolves the device with `WebMidi.getOutputById(outputId)`
  - Falls back to `null` if the device disappeared
- `triggerCollisionMidi(type, time, context)`
  - Uses `delay = (time - Tone.now()) * 1000`
  - Uses `output.playNote(...)`
  - `kick` uses `state.midi.noteMap.kick`
  - `strings` remains scale-driven
  - `dots` triggers the scale-driven dot note
  - dot impacts also send the mapped hat note using `state.midi.noteMap.hat`
- `stopAllNotes()`
  - Sends all-notes-off behavior when playback stops

Register hot-plug listeners:

```javascript
WebMidi.addListener('connected', refreshMidiDevices);
WebMidi.addListener('disconnected', refreshMidiDevices);
```

##### [MODIFY] `state.js`

Ensure `state.midi` includes:

```javascript
selectedOutputId: null,
availableOutputs: [],
availableInputs: [],
noteMap: { kick: 36, hat: 42 },
clock: {
  sendEnabled: false,
  receiveEnabled: false,
  receiveInputId: null
}
```

##### [NEW or MODIFY] `ui.js`

- Add the MIDI output selector
- Add note duration control
- Add channel routing controls
- Add a "Note Mapping" card with:
  - `#map-kick`
  - `#map-hat`
- Bind all controls directly to state updates
- Store output selection as a string ID, never as an integer index

**Acceptance**:
1. Serve `cdn-version/` from a local HTTP/HTTPS server.
2. Open the browser and allow MIDI.
3. Verify the output dropdown populates.
4. Verify the input list also populates.
5. Start the sequencer and verify notes arrive in the DAW.
6. Change kick note to 35 and verify outgoing kick notes change.
7. Re-plug a MIDI device and verify the selectors rebuild without a page reload.

---

### Milestone 2: MIDI Clock Output (Sender)

**Scope**: Emit MIDI clock on the selected note output when clock send is enabled. Send 6 pulses per `16n` tick, plus Start and Stop messages.

**What exists at the end**: External gear can slave to the sequencer tempo.

#### File changes

##### [NEW] `midi-clock.js`

Add:

- `sendClockTick(output, time, isFirst)`
  - Directly adapted from the NDM `startSendingMidiClock()` logic
  - Computes 6 evenly spaced pulses across one `16n`
  - Sends `output.sendStart(...)` once on the first tick
  - Sends `output.sendClock(...)` for each pulse
- `sendClockStop(output)`
  - Sends `output.sendStop()`

##### [MODIFY] `physics.js`

- Keep the internal scheduler as `Tone.Transport.scheduleRepeat(tick, '16n')` when not slaved.
- After collision processing in `tick(time)`, if `state.midi.clock.sendEnabled` and an output is selected:
  - call `sendClockTick(selectedOutput, time, pulseCount === 1)`
- In `stop()`, if clock send is enabled and an output is selected:
  - call `sendClockStop(selectedOutput)`

##### [MODIFY] `ui.js`

Add a "MIDI Clock" card with:

- `#btn-clock-send`
- `#btn-clock-recv`
- `#midi-clock-input-select`

Render behavior:

- Send toggle shows `ON` / `OFF`
- Receive toggle shows `ON` / `OFF`
- Clock input selector is only visible when receive mode is enabled

**Acceptance**:
1. Enable Send Clock.
2. Start the sequencer at 120 BPM.
3. Verify a DAW in External Sync follows playback and tempo.
4. Change BPM to 140 and verify the follower updates.
5. Stop the sequencer and verify the follower stops.

---

### Milestone 3: MIDI Clock Input (Receiver)

**Scope**: Replace the internal `16n` scheduler with incoming MIDI clock when receive mode is enabled.

**What exists at the end**: The sequencer can slave to a DAW or hardware clock source.

#### File changes

##### [MODIFY] `midi-clock.js`

Add `MidiClockReceiver` with WebMidi v2 listener syntax:

- `attach(input)`
  - `input.addListener('start', 'all', ...)`
  - `input.addListener('stop', 'all', ...)`
  - `input.addListener('clock', 'all', ...)`
- Every 6 clock messages:
  - call `onTick()`
- Every 12 clock messages:
  - estimate BPM from elapsed time
  - call `onBpmChange(bpm)`
- `detach()`
  - removes all three listeners and resets counters

##### [MODIFY] `physics.js`

- Create one `MidiClockReceiver` instance during initialization
- In `start()`:
  - if receive mode is enabled and `receiveInputId` exists:
    - do not schedule `Tone.Transport.scheduleRepeat`
    - start `Tone.Transport` only for `Tone.Time` calculations if needed
    - resolve the selected input with `WebMidi.getInputById(receiveInputId)`
    - attach the receiver
  - otherwise:
    - use the normal internal `16n` scheduler
- In `stop()`:
  - always detach the receiver before clearing playback state
- Receiver callbacks:
  - `onTick`: call `tick(Tone.now())`
  - `onStart`: set `state.playing = true`
  - `onStop`: set `state.playing = false`
  - `onBpmChange`: update `state.bpm` and the BPM display

##### [MODIFY] `ui.js`

- Populate the clock input dropdown from `state.midi.availableInputs`
- Save selection to `state.midi.clock.receiveInputId`
- Disable and visually dim the BPM slider while receive mode is active
- Keep the displayed BPM synchronized with the latest externally-derived BPM

**Acceptance**:
1. Enable Receive Clock and select a MIDI input.
2. Press play in the DAW.
3. Verify the sequencer starts and advances from incoming clock.
4. Change tempo in the DAW and verify the displayed BPM follows.
5. Stop the DAW and verify the sequencer stops.
6. Disable Receive Clock and verify the internal `16n` scheduler resumes.

---

## Validation and Acceptance

### End-to-end scenario

1. Serve `cdn-version/` from a secure local server.
2. Load the app and allow MIDI access.
3. Verify output and input selectors populate from live devices.
4. Verify kick note remapping works.
5. Verify dot impacts produce both the mapped hat MIDI note and the scale-driven dot note.
6. Verify Send Clock makes the DAW follow the sequencer.
7. Verify Receive Clock makes the sequencer follow the DAW.

### Recovery and idempotence

- Re-plugging devices must rebuild both selectors and resolve devices by ID.
- Missing or disconnected saved device IDs must fail gracefully by clearing the selection instead of selecting the wrong device.
- Repeated enable/disable of clock receive must not leave duplicate input listeners attached.
