# MIDI Mapping and MIDI Clock Sync for Geometric Sequencer

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

## Purpose / Big Picture

After this change, the Geometric Sequencer gains three capabilities:

1. **WebMidi.js Integration**: Replace all raw Web MIDI API usage with WebMidi.js v3, the same library used by the Neural Drum Machine (NDM). This gives us high-level abstractions for note sending, clock management, and device hot-plugging — eliminating several fragile patterns in the current codebase.

2. **GM-Standard MIDI Drum Mapping**: The four collision types (`kick`, `hat`, `strings`, `dots`) will send MIDI notes that conform to the **General MIDI Percussion** standard, with user-configurable note numbers for `kick` and `hat`. This means the sequencer works out-of-the-box with any DAW drum rack (Ableton Drum Rack, Logic Drum Machine Designer, hardware drum modules). The note numbers for `strings` and `dots` remain scale-driven, as they already are.

3. **Bidirectional MIDI Clock**: The sequencer will be able to both **send** MIDI clock messages (so external gear synchronizes to its tempo) and **receive** MIDI clock messages (so it can slave to a DAW or hardware sequencer).

**What the user can do after implementation:**
- Start the sequencer, select an output port, and hear their DAW's drum rack responding to GM-standard drum notes immediately without manual MIDI mapping.
- Change the kick note from 36 to 35 in the UI and hear the difference instantly.
- Enable "Send Clock," start the sequencer, and observe their DAW (set to External sync) following the sequencer's BPM.
- Enable "Receive Clock," select a clock input port, press play in their DAW, and observe the sequencer starting, stopping, and following tempo changes — fully slaved.

---

## Progress

- [/] Write implementation plan and get user approval.
- [ ] Install WebMidi.js v3 and remove `@types/webmidi`.
- [ ] Refactor [midi-output-view.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts) to use WebMidi.js.
- [ ] Add GM drum mapping to state and [trigger()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts#108-152).
- [ ] Add mapping UI controls.
- [ ] Create `midi-clock.ts` with clock sender.
- [ ] Wire clock sender into `PhysicsEngine.tick()`.
- [ ] Add clock receiver to `midi-clock.ts`.
- [ ] Wire clock receiver as alternative to `Tone.Transport`.
- [ ] Add MIDI Clock UI card.
- [ ] Verify all three milestones end-to-end.

## Surprises & Discoveries

_(None yet — will be populated during implementation.)_

## Decision Log

- **Decision**: Use WebMidi.js v3, not v2.
  **Rationale**: The NDM uses v2 loaded as a CDN `<script>` tag (global `WebMidi` variable). Our project uses Vite + TypeScript with ES module imports. WebMidi.js v2 has no ESM support and no built-in TypeScript types. v3 has native ESM, native TypeScript definitions, and Promise-based initialization. The API surface is nearly identical — `output.playNote()`, `output.sendClock()`, `input.addListener('clock', ...)` all exist in both versions — so NDM patterns transfer directly. The migration delta is small: `WebMidi.enable(callback)` becomes `await WebMidi.enable()`, and `WebMidi.getOutputById(id)` becomes index access on `WebMidi.outputs`.
  **Date**: 2026-03-21

- **Decision**: MIDI Mapping is about output note standardization, not input.
  **Rationale**: The NDM's `midiDrums` array maps internal drum indices to GM-standard MIDI note numbers so that its output immediately works with standard instruments. Our sequencer faces the same problem: when a `kick` collision fires, it should send a note number that any GM drum rack recognizes as "bass drum." The `reverseMidiMapping` in the NDM is a convenience for the NDM's own input (MIDI file import, not pad input). We adopt the *forward* mapping for identical reasons: immediate compatibility with Ableton, Logic, hardware drum machines.
  **Date**: 2026-03-21

- **Decision**: Clock output uses the same port as note output.
  **Rationale**: Simpler. Matches most hardware workflows. Can be separated later if needed.
  **Date**: 2026-03-21

- **Decision**: External clock fully replaces Tone.Transport scheduling when active.
  **Rationale**: Running two independent clocks causes drift. When external clock is active, we clear Transport's scheduled repeat and call [tick()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/sequencer.ts#250-383) directly from incoming clock messages. This is exactly what the NDM does (lines 583–602 of [script.js](file:///d:/Github%20Repos%201/music-projects/neural-drum-machine/neural-drum-machine/src/script.js)). BPM slider becomes read-only in receive mode.
  **Date**: 2026-03-21

## Outcomes & Retrospective

_(Will be written after implementation.)_

---

## Context and Orientation

### The two projects

**Geometric Sequencer (our project)**
Location: `d:\github_repos\music-making-and-code\geometric-sequencer\midi-version\`
Build: Vite + TypeScript (ES modules). Run with `npm run dev`.
Architecture: Hub + Views pattern from Magenta. State lives in [hub.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/hub.ts). Physics tick drives note generation in [physics.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/engine/physics.ts). MIDI output is handled by [midi-output-view.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts).

**Neural Drum Machine (reference)**
Location: `d:\Github Repos 1\music-projects\neural-drum-machine\neural-drum-machine\`
Build: Plain JS, CDN script tags, no bundler.
MIDI: Uses `webmidi@2.0.0` for all MIDI I/O. Clock send/receive at lines 534–602 of [script.js](file:///d:/Github%20Repos%201/music-projects/neural-drum-machine/neural-drum-machine/src/script.js).

### Key terms

- **"WebMidi.js"**: A JavaScript library that wraps the raw Web MIDI API. Provides high-level methods like `output.playNote('C3')` and `output.sendClock()` instead of raw byte arrays. The library object is called `WebMidi` (capital W).
- **"24 PPQ"**: 24 Pulses Per Quarter-note. The MIDI clock standard. Every quarter note, the clock master sends 24 `0xF8` bytes. One 16th note = 6 clock ticks.
- **"GM Percussion"**: General MIDI assigns specific note numbers to drum sounds on channel 10. Note 36 = Bass Drum 1, 38 = Snare, 42 = Closed Hi-Hat, 46 = Open Hi-Hat.
- **"`Tone.Transport`"**: Tone.js's scheduler. Calls callbacks at musical intervals. Currently the sole clock source.
- **"`scheduleRepeat(fn, '16n')`"**: Asks Tone.Transport to call `fn` every sixteenth note. This drives `PhysicsEngine.tick()`.

---

## Antipattern Analysis

These are patterns in the current [midi-output-view.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts) that contradict the NDM's approach and should be corrected during this work.

### 1. Raw byte manipulation instead of library calls
**Current** (line 149): `this.selectedOutput.send([NOTE_ON | channel, noteNum, vel], midiTimestamp)`
**NDM** (line 508): `output.playNote(midiDrums[drumIdx], 1, { time: delay > 0 ? '+${delay}' : WebMidi.now, velocity, duration })`

The current code manually constructs MIDI byte arrays and manages NOTE_ON/NOTE_OFF pairs. This is error-prone (we already had a channel-offset bug) and bypasses WebMidi.js's velocity scaling, timing helpers, and automatic note-off scheduling.

**Fix**: Replace all [send([NOTE_ON | channel, ...])](file:///D:/Github%20Repos%201/music-projects/beat-blender/js/midi-out.js#70-84) with `output.playNote(noteNum, channel, { ... })`.

### 2. Manual clock bridging math
**Current** (line 119–121): `const toneCurrentTime = Tone.context.currentTime; const perfNow = performance.now(); const midiTimestamp = perfNow + (time - toneCurrentTime) * 1000;`
**NDM** (line 505): `let delay = (time - Tone.now()) * 1000;` then `time: delay > 0 ? '+${delay}' : WebMidi.now`

The current code manually bridges between the AudioContext clock and `performance.now()`. The NDM simply calculates a millisecond delay and passes it to WebMidi.js using the `+delay` syntax, which WebMidi.js handles internally.

**Fix**: Use WebMidi.js's built-in `time: '+{delay}'` syntax. This is simpler and less fragile.

### 3. Port management via index instead of ID
**Current**: Ports are stored as an array, selected by numeric index. If a device is unplugged and another is plugged in, indices shift and the wrong port may be selected.
**NDM**: Uses `output.id` (a stable string assigned by the OS) with `WebMidi.getOutputById(id)`.

**Fix**: Store port IDs as strings, use `WebMidi.getOutputById()` / `WebMidi.getInputById()`.

### 4. No MIDI input enumeration
**Current**: Only MIDI outputs are enumerated. No `midiAccess.inputs` iteration.
**NDM** (line 486): `for (let input of WebMidi.inputs) { ... }` — full input enumeration for clock receive.

**Fix**: Enumerate both outputs and inputs in [init()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/audio.ts#117-124).

### 5. Hardcoded note numbers in switch/case
**Current** (lines 124, 130): `noteNum = 36;` and `noteNum = 42;` buried in a switch statement.
**NDM** (line 73): `let midiDrums = [36, 38, 42, 46, 41, 43, 45, 49, 51];` — a single lookup table.

**Fix**: Move note numbers to `hub.state.midi.noteMap` with GM defaults. Look them up by collision type.

### 6. Missing device hot-plug handling
**Current**: Listens for [statechange](file:///D:/Github%20Repos%201/music-projects/beat-blender/js/midi-out.js#51-66) on `midiAccess` but only rebuilds the output list.
**NDM** (lines 606–607): `WebMidi.addListener('connected', onDevicesChanged); WebMidi.addListener('disconnected', onDevicesChanged);` — full rebuild of all selectors on connect/disconnect.

**Fix**: Use WebMidi.js's `connected`/`disconnected` events to refresh both output and input lists.

---

## Plan of Work

### Milestone 1: WebMidi.js Integration + GM Note Mapping

**Scope**: Install WebMidi.js v3. Refactor [midi-output-view.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts) to use it instead of raw Web MIDI API. Add configurable GM note numbers to hub state. Add note mapping UI controls.

**What exists at the end**: The sequencer sends MIDI notes using `output.playNote()` instead of raw bytes. The user can change kick and hat note numbers in the UI. Hot-plugging MIDI devices refreshes all dropdowns correctly. Both outputs AND inputs are enumerated (inputs are needed for Milestone 3).

#### File changes

##### Install dependency

```bash
cd d:\github_repos\music-making-and-code\geometric-sequencer\midi-version
npm install webmidi
```

This installs `webmidi@3.x` which includes its own TypeScript types. We can then remove `@types/webmidi` from devDependencies:

```bash
npm uninstall @types/webmidi
```

##### [MODIFY] [hub.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/hub.ts)

Extend the `GlobalState.midi` interface to add:

```typescript
noteMap: {
    kick: number;      // GM default: 36 (Bass Drum 1)
    hat: number;       // GM default: 42 (Closed Hi-Hat)
};
clock: {
    sendEnabled: boolean;
    receiveEnabled: boolean;
    receivePortId: string | null;  // WebMidi input ID (string, not index)
};
availableInputs: { id: string; name: string }[];
```

Change `availablePorts` type from `{ id: number; name: string }[]` to `{ id: string; name: string }[]` (WebMidi uses string IDs).

Change `selectedPortId` from `number | null` to `string | null`.

Add to `INITIAL_STATE.midi`:

```typescript
noteMap: { kick: 36, hat: 42 },
clock: { sendEnabled: false, receiveEnabled: false, receivePortId: null },
availableInputs: [],
```

> [!NOTE]
> `strings` and `dots` already have note resolution via `scaleParams` (scale type, direction map, octave offset). We do NOT add `noteMap` entries for them — their pitch is generative. The `noteMap` only covers the two fixed-pitch collision types.

##### [MODIFY] [midi-output-view.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts)

**Full refactor.** Replace the raw Web MIDI API with WebMidi.js. The rewrite follows the NDM's patterns as closely as possible:

1. **Initialization**: Replace `navigator.requestMIDIAccess()` with `await WebMidi.enable({ sysex: true })`.
2. **Device enumeration**: Replace manual `midiAccess.outputs.forEach()` with `WebMidi.outputs` (an array). Also enumerate `WebMidi.inputs`.
3. **Hot-plug**: Replace `midiAccess.addEventListener('statechange', ...)` with `WebMidi.addListener('connected', ...)` and `WebMidi.addListener('disconnected', ...)`, matching NDM lines 606–607.
4. **Port selection**: Replace index-based selection with `WebMidi.getOutputById(id)`, matching NDM line 502.
5. **Note sending**: In [trigger()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts#108-152), replace `output.send([NOTE_ON | channel, ...])` with `output.playNote(noteNum, channel + 1, { ... })`. WebMidi.js uses 1-indexed channels (1–16), while our hub stores 0-indexed channels (0–15), so add 1. Use `{ time: WebMidi.time + delayMs, duration: dur, attack: velocity }` for timing.
6. **Note lookup**: Replace hardcoded `noteNum = 36` with `noteNum = state.midi.noteMap.kick`. Same for hat.
7. **Panic**: Replace manual CC loop with `output.sendAllNotesOff()` or iterate channels with `output.sendChannelMode('allnotesoff', 0, { channels: ch })`.

Remove the raw MIDI constants (`NOTE_ON`, `NOTE_OFF`, `CONTROL_CHANGE`, `ALL_NOTES_OFF`) — WebMidi.js handles these internally.

The [trigger()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts#108-152) method's timing logic simplifies from:

```typescript
// BEFORE (fragile clock bridging)
const toneCurrentTime = Tone.context.currentTime;
const perfNow = performance.now();
const midiTimestamp = perfNow + (time - toneCurrentTime) * 1000;
output.send([NOTE_ON | channel, noteNum, vel], midiTimestamp);
output.send([NOTE_OFF | channel, noteNum, 0], midiTimestamp + dur);
```

to:

```typescript
// AFTER (NDM pattern)
const delay = (time - Tone.now()) * 1000; // ms from now
const timestamp = delay > 0 ? WebMidi.time + delay : WebMidi.time;
output.playNote(noteNum, { channels: channel + 1, time: timestamp, duration: dur, attack: vel / 127 });
```

This follows the NDM pattern at line 505–512, adapted for v3 API syntax.

##### [MODIFY] [main.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/main.ts)

Add a "Note Mapping" card to the HTML template, after the "Channel Routing" card:

```html
<!-- Note Mapping -->
<div class="card">
  <h2>Note Mapping</h2>
  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
    <div class="dial-box">
      <span style="font-size:9px; color:#565f89">KICK NOTE</span>
      <input type="number" id="map-kick" value="36" min="0" max="127"
             style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
    </div>
    <div class="dial-box">
      <span style="font-size:9px; color:#565f89">HAT NOTE</span>
      <input type="number" id="map-hat" value="42" min="0" max="127"
             style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit;">
    </div>
  </div>
</div>
```

##### [MODIFY] [control-panel.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/control-panel.ts)

In [bindEvents()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/canvas-grid.ts#30-39), add listeners for note mapping inputs:

```typescript
document.getElementById('map-kick')?.addEventListener('input', (e) => {
    hub.setDeep('midi.noteMap.kick', parseInt((e.target as HTMLInputElement).value));
});
document.getElementById('map-hat')?.addEventListener('input', (e) => {
    hub.setDeep('midi.noteMap.hat', parseInt((e.target as HTMLInputElement).value));
});
```

Also update the `midi-port-select` change handler to use string IDs:

```typescript
portSelect?.addEventListener('change', () => {
    hub.setDeep('midi.selectedPortId', portSelect.value); // string, not parseInt
});
```

##### [MODIFY] [env.d.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/env.d.ts)

Remove or comment out any `WebMidi` type references from `@types/webmidi` if they conflict with WebMidi.js v3's built-in types. WebMidi.js v3 exports its own types.

**Acceptance**: 
1. `npm run dev` starts without errors.
2. Open browser, allow MIDI, verify port dropdown populates.
3. Start sequencer, verify notes arrive in DAW.
4. Change kick note to 35 in UI → DAW receives note 35 for kick collisions.
5. Unplug/replug a MIDI device → dropdown updates without page reload.

---

### Milestone 2: MIDI Clock Output (Sender)

**Scope**: When clock send is enabled and the sequencer is playing, emit MIDI clock messages on the selected output port. On start, send MIDI Start. On stop, send MIDI Stop. 6 clock ticks per 16th note, evenly spaced.

**What exists at the end**: A toggle in the UI enables clock output. An external DAW in "External sync" mode follows the sequencer's tempo.

#### File changes

##### [NEW] [midi-clock.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/engine/midi-clock.ts)

Adapted directly from NDM lines 534–548. Uses WebMidi.js v3 API:

```typescript
import * as Tone from 'tone';
import { WebMidi, type Output, type Input } from 'webmidi';

/**
 * sendClockTick()
 *
 * Called once per 16th-note from PhysicsEngine.tick().
 * Generates 6 evenly-spaced MIDI Clock messages across the 16th-note duration.
 * On the very first tick (isFirst=true), also sends MIDI Start.
 *
 * WHY 6 TICKS: MIDI clock runs at 24 PPQ (pulses per quarter note).
 * 1 quarter note = 4 sixteenth notes. 24 / 4 = 6 clock pulses per 16th.
 *
 * The ticks are SPREAD across the 16th-note duration, not bunched together.
 * This gives the receiving device a smooth clock signal.
 * Bunching them would cause the slave to stutter.
 *
 * Adapted from NDM script.js lines 536–548.
 */
export function sendClockTick(output: Output, time: number, isFirst: boolean): void {
    const startDelay = time - Tone.now() + Tone.context.lookAhead;
    const sixteenth = Tone.Time('16n').toSeconds();

    for (let i = 0; i < 6; i++) {
        const tickDelay = startDelay + (sixteenth / 6) * i;
        const timestamp = WebMidi.time + (tickDelay * 1000);

        if (i === 0 && isFirst) {
            output.sendStart({ time: timestamp });
        }
        output.sendClock({ time: timestamp });
    }
}

/**
 * sendClockStop()
 * Sends MIDI Stop immediately.
 */
export function sendClockStop(output: Output): void {
    output.sendStop();
}
```

##### [MODIFY] [physics.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/engine/physics.ts)

Import clock functions:

```typescript
import { sendClockTick, sendClockStop } from './midi-clock';
```

In [tick()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/sequencer.ts#250-383), after the collision trigger loop (line ~210), add clock output:

```typescript
// MIDI Clock Output (24 PPQ, 6 ticks per 16th note)
if (state.midi.clock.sendEnabled) {
    hub.views.forEach(v => {
        if (v.selectedOutput) { // MidiOutputView has this property
            sendClockTick(v.selectedOutput, time, this.pulseCount === 1);
        }
    });
}
```

In [stop()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/sequencer.ts#235-244), after clearing the transport, send clock stop:

```typescript
if (hub.state.midi.clock.sendEnabled) {
    hub.views.forEach(v => {
        if (v.selectedOutput) sendClockStop(v.selectedOutput);
    });
}
```

##### [MODIFY] [main.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/main.ts)

Add "MIDI Clock" card to HTML template:

```html
<!-- MIDI Clock -->
<div class="card">
  <h2>MIDI Clock</h2>
  <div class="control-group" style="flex-direction:row; justify-content:space-between; align-items:center;">
    <span>Send Clock</span>
    <button id="btn-clock-send" style="min-width:80px; font-size:10px;">OFF</button>
  </div>
  <div class="control-group" style="flex-direction:row; justify-content:space-between; align-items:center;">
    <span>Receive Clock</span>
    <button id="btn-clock-recv" style="min-width:80px; font-size:10px;">OFF</button>
  </div>
  <div class="control-group" id="clock-input-group" style="display:none;">
    <div class="label-row"><span>Clock Input</span> <span id="val-clock-input">—</span></div>
    <select id="midi-clock-input-select" style="width:100%; background:#101014; border:1px solid #24283b; color:#fff; font-family:inherit; padding:4px; border-radius:2px;">
      <option value="">No MIDI inputs</option>
    </select>
  </div>
</div>
```

##### [MODIFY] [control-panel.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/control-panel.ts)

Add toggle handlers:

```typescript
document.getElementById('btn-clock-send')?.addEventListener('click', () => {
    hub.setDeep('midi.clock.sendEnabled', !hub.state.midi.clock.sendEnabled);
});

document.getElementById('btn-clock-recv')?.addEventListener('click', () => {
    hub.setDeep('midi.clock.receiveEnabled', !hub.state.midi.clock.receiveEnabled);
});

const clockInputSelect = document.getElementById('midi-clock-input-select') as HTMLSelectElement;
clockInputSelect?.addEventListener('change', () => {
    hub.setDeep('midi.clock.receivePortId', clockInputSelect.value || null);
});
```

In [render()](file:///D:/Github%20Repos%201/music-projects/beat-blender/js/index.js#579-589), add display sync for these controls:

```typescript
// Clock UI sync
if (state.midi.clock.sendEnabled !== lastState.midi.clock.sendEnabled) {
    const btn = document.getElementById('btn-clock-send');
    if (btn) {
        btn.textContent = state.midi.clock.sendEnabled ? 'ON' : 'OFF';
        btn.style.color = state.midi.clock.sendEnabled ? '#9ece6a' : '#a9b1d6';
    }
}

if (state.midi.clock.receiveEnabled !== lastState.midi.clock.receiveEnabled) {
    const btn = document.getElementById('btn-clock-recv');
    if (btn) {
        btn.textContent = state.midi.clock.receiveEnabled ? 'ON' : 'OFF';
        btn.style.color = state.midi.clock.receiveEnabled ? '#9ece6a' : '#a9b1d6';
    }
    const group = document.getElementById('clock-input-group');
    if (group) group.style.display = state.midi.clock.receiveEnabled ? '' : 'none';
}

// Populate clock input dropdown when inputs change
if (state.midi.availableInputs !== lastState.midi.availableInputs) {
    const select = document.getElementById('midi-clock-input-select') as HTMLSelectElement;
    if (select) {
        select.innerHTML = state.midi.availableInputs.length === 0
            ? '<option value="">No MIDI inputs</option>'
            : state.midi.availableInputs
                .map(p => `<option value="${p.id}">${p.name}</option>`)
                .join('');
    }
}
```

**Acceptance**:
1. Enable "Send Clock" toggle → button shows "ON" in green.
2. Start sequencer at 120 BPM.
3. In DAW (Ableton: set Tempo > External), observe transport follows at ~120 BPM.
4. Change BPM slider to 140 → DAW tempo display updates.
5. Stop sequencer → DAW transport stops.

---

### Milestone 3: MIDI Clock Input (Receiver)

**Scope**: When clock receive is enabled and a clock input port is selected, the sequencer stops using `Tone.Transport.scheduleRepeat` and instead advances [tick()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/sequencer.ts#250-383) from incoming MIDI clock bytes. MIDI Start/Stop messages control play state.

**What exists at the end**: The sequencer slaves to an external DAW or hardware clock.

#### File changes

##### [MODIFY] [midi-clock.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/engine/midi-clock.ts)

Add a `MidiClockReceiver` class, adapted from NDM lines 556–602:

```typescript
/**
 * MidiClockReceiver
 *
 * Listens to MIDI clock messages on a given input port.
 * Every 6 clock ticks (0xF8) = one 16th note → calls onTick().
 * Every 12 clock ticks = one 8th note → measures interval to derive BPM.
 * MIDI Start (0xFA) → calls onStart().
 * MIDI Stop (0xFC) → calls onStop().
 *
 * This is the same approach used by the NDM at lines 556–602.
 * When this receiver is active, Tone.Transport's scheduleRepeat is NOT used.
 * The external clock IS the transport.
 */
export class MidiClockReceiver {
    private clockCount = 0;
    private lastEighthAt: number | null = null;
    private input: Input | null = null;

    constructor(
        private onTick: () => void,
        private onStart: () => void,
        private onStop: () => void,
        private onBpmChange: (bpm: number) => void
    ) {}

    attach(input: Input): void {
        this.detach();
        this.input = input;
        this.input.addListener('start', () => {
            this.clockCount = 0;
            this.lastEighthAt = null;
            this.onStart();
        });
        this.input.addListener('stop', () => {
            this.clockCount = 0;
            this.lastEighthAt = null;
            this.onStop();
        });
        this.input.addListener('clock', (e) => {
            if (this.clockCount % 6 === 0) {
                this.onTick();
            }
            if (this.clockCount % 12 === 0) {
                if (this.lastEighthAt !== null) {
                    const eighthMs = e.timestamp - this.lastEighthAt;
                    const bpm = 60000 / (eighthMs * 2); // 2 eighths = 1 quarter
                    this.onBpmChange(Math.round(bpm));
                }
                this.lastEighthAt = e.timestamp;
            }
            this.clockCount++;
        });
    }

    detach(): void {
        if (this.input) {
            this.input.removeListener('start');
            this.input.removeListener('stop');
            this.input.removeListener('clock');
            this.input = null;
        }
        this.clockCount = 0;
        this.lastEighthAt = null;
    }
}
```

##### [MODIFY] [physics.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/engine/physics.ts)

Import `MidiClockReceiver`:

```typescript
import { sendClockTick, sendClockStop, MidiClockReceiver } from './midi-clock';
```

Add class property and initialization:

```typescript
private clockReceiver: MidiClockReceiver;

constructor() {
    // ...existing code...
    this.clockReceiver = new MidiClockReceiver(
        () => this.tick(Tone.now()),       // onTick — use current audio time
        () => hub.set({ playing: true }),   // onStart
        () => hub.set({ playing: false }),  // onStop
        (bpm) => {                          // onBpmChange
            hub.setDeep('bpm', bpm);
            Tone.getTransport().bpm.value = bpm;
        }
    );
}
```

Modify [start()](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/sequencer.ts#221-234) to conditionally use external clock. Follows NDM pattern at lines 583–602:

```typescript
public start() {
    if (hub.state.midi.clock.receiveEnabled && hub.state.midi.clock.receivePortId) {
        // External clock mode: tick() is called by the clock receiver
        // We start Transport for Tone.Time calculations but don't schedule repeats
        Tone.getTransport().start();

        // Find the input port and attach
        // (MidiOutputView stores available inputs — access via hub state)
        const inputId = hub.state.midi.clock.receivePortId;
        const input = WebMidi.getInputById(inputId);
        if (input) this.clockReceiver.attach(input);
    } else {
        // Internal clock mode (existing behavior)
        this.loopId = Tone.getTransport().scheduleRepeat((time) => {
            this.tick(time);
        }, "16n");
        Tone.getTransport().start();
    }
}

public stop() {
    this.clockReceiver.detach();
    // ...existing stop logic...
}
```

Import WebMidi at the top of physics.ts:

```typescript
import { WebMidi } from 'webmidi';
```

##### [MODIFY] [control-panel.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/control-panel.ts)

In [render()](file:///D:/Github%20Repos%201/music-projects/beat-blender/js/index.js#579-589), when receive mode is active, disable the BPM slider:

```typescript
const bpmSlider = document.getElementById('slider-speed') as HTMLInputElement;
if (bpmSlider) {
    bpmSlider.disabled = state.midi.clock.receiveEnabled;
    if (state.midi.clock.receiveEnabled) {
        bpmSlider.style.opacity = '0.4';
    } else {
        bpmSlider.style.opacity = '1';
    }
}
// Update BPM display when receiving external clock
if (state.bpm !== lastState.bpm) {
    document.getElementById('val-speed')!.textContent = `${state.bpm} BPM`;
    bpmSlider.value = String(state.bpm);
}
```

**Acceptance**:
1. Open DAW, set it to send MIDI clock to loopMIDI.
2. In the sequencer, enable "Receive Clock", select the loopMIDI input.
3. Press play in DAW → sequencer starts running. BPM display shows DAW's tempo.
4. Change DAW tempo → sequencer BPM display follows within 1–2 beats.
5. Press stop in DAW → sequencer stops. BPM slider is grayed out while receive is active.
6. Disable "Receive Clock" → BPM slider re-enables, internal clock resumes.

---

## Validation and Acceptance

### Console verification
```javascript
// After Milestone 1:
app.state.midi.noteMap           // → { kick: 36, hat: 42 }
app.state.midi.availableInputs   // → [{ id: "...", name: "loopMIDI Port" }, ...]

// After Milestone 2:
app.state.midi.clock.sendEnabled // → true/false

// After Milestone 3:
app.state.midi.clock.receiveEnabled // → true/false
```

### End-to-end test scenario
1. Start sequencer at 120 BPM with clock send ON.
2. DAW (Ableton in External sync) shows ~120 BPM and follows.
3. Change kick note to 35 → DAW receives note 35.
4. Stop sequencer → DAW stops.
5. Enable receive clock, select DAW as master at 100 BPM.
6. Press play in DAW → sequencer follows at ~100 BPM.
7. Stop DAW → sequencer stops.

## Idempotence and Recovery

- All changes are additive. Default state has clock send/receive disabled and uses the same note numbers as before.
- WebMidi.js can be enabled multiple times safely (it guards internally).
- Vite HMR reloads automatically. If state is corrupted, a page refresh resets to `INITIAL_STATE`.

## Interfaces and Dependencies

### New npm dependency
- `webmidi` (v3.x) — replaces raw Web MIDI API usage and `@types/webmidi`.

### New module
In `src/engine/midi-clock.ts`:

```typescript
export function sendClockTick(output: Output, time: number, isFirst: boolean): void;
export function sendClockStop(output: Output): void;
export class MidiClockReceiver {
    constructor(onTick: () => void, onStart: () => void, onStop: () => void, onBpmChange: (bpm: number) => void);
    attach(input: Input): void;
    detach(): void;
}
```

### Modified interfaces
In [hub.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/hub.ts), `GlobalState.midi` gains:

```typescript
noteMap: { kick: number; hat: number };
clock: { sendEnabled: boolean; receiveEnabled: boolean; receivePortId: string | null };
availableInputs: { id: string; name: string }[];
```

`selectedPortId` changes from `number | null` to `string | null`.
`availablePorts[].id` changes from `number` to `string`.

---

## Revision Notes

**2026-03-21 rev 2**: Major revision based on user feedback.
- Adopted WebMidi.js v3 as the MIDI library (user comment: "Use this. implement it as identical as possible to neural drum machine").
- Corrected MIDI Mapping rationale: it's about output note standardization for DAW compatibility, not about receiving pad input (user comment: "That is plain wrong. NDM does not receive pad input").
- Added comprehensive Antipattern Analysis section identifying 6 patterns to fix.
- Changed port IDs from numeric indices to strings (matching WebMidi.js's stable ID system).
- Added detailed code examples showing NDM→Geometric Sequencer translation for each pattern.
