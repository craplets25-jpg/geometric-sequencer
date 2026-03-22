# MIDI Mapping & Clock Sync Implementation

## Planning
- [x] Rewrite the ExecPlan for the CDN-only plain JS architecture
- [x] Keep `cdn-version/task.md` aligned with the CDN ExecPlan

## Foundation: CDN Runtime Surface
- [x] Create `cdn-version/index.html`
- [x] Add CDN scripts for `tone@14.8.49`, `tonal@6.4.2`, and `webmidi@2.0.0`
- [x] Create `cdn-version/style.css`
- [x] Create `cdn-version/main.js`
- [x] Create `cdn-version/state.js`
- [x] Create `cdn-version/ui.js`
- [x] Create `cdn-version/physics.js`
- [x] Create `cdn-version/midi-output.js`
- [x] Create `cdn-version/midi-clock.js`
- [x] Create `cdn-version/canvas.js`

## Milestone 1: WebMidi.js Integration + GM Note Mapping
- [x] Create plain `state.midi` with stable output/input IDs
- [x] Enumerate both outputs and inputs with `WebMidi.outputs` / `WebMidi.inputs`
- [x] Resolve output devices with `WebMidi.getOutputById()`
- [x] Rebuild device lists on `connected` / `disconnected`
- [x] Replace raw MIDI bytes with `output.playNote(...)`
- [x] Add GM note mapping state for `kick` and `hat`
- [x] Add Note Mapping UI controls
- [x] Preserve audio-version behavior by emitting hat MIDI on dot impacts
- [ ] Verify hot-plug behavior and note remapping

## Milestone 2: MIDI Clock Output
- [x] Add `sendClockTick(output, time, isFirst)` to `midi-clock.js`
- [x] Add `sendClockStop(output)` to `midi-clock.js`
- [x] Wire clock send into the internal `16n` tick
- [x] Wire clock stop into sequencer stop logic
- [x] Add Send Clock UI toggle
- [ ] Verify DAW follows sequencer tempo and start/stop

## Milestone 3: MIDI Clock Input
- [x] Add `MidiClockReceiver` to `midi-clock.js`
- [x] Attach input listeners with WebMidi v2 listener syntax
- [x] Replace internal `16n` scheduler when receive mode is active
- [x] Derive BPM from incoming clock timing
- [x] Add Receive Clock UI toggle and input selector
- [x] Disable BPM slider while externally slaved
- [ ] Verify sequencer follows DAW start/stop and tempo

## Verification
- [ ] Verify output selector survives hot-plug without wrong-device selection
- [ ] Verify kick remap sends the updated note number
- [ ] Verify dot impacts send both hat MIDI and dot MIDI
- [ ] Verify clock send works with an external follower
- [ ] Verify clock receive works with an external master
