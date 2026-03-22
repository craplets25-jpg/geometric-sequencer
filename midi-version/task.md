# MIDI Mapping & Clock Sync Implementation

## Planning
- [/] Write implementation plan
- [/] Get user approval on plan (rev 2 submitted with WebMidi.js + antipatterns)

## Milestone 1: WebMidi.js Integration + GM Note Mapping
- [ ] Install `webmidi` v3, remove `@types/webmidi`
- [ ] Extend `GlobalState.midi` in [hub.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/hub.ts) with `noteMap`, `clock`, `availableInputs`
- [ ] Change port IDs from number to string throughout
- [ ] Refactor [midi-output-view.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/midi-output-view.ts) to use WebMidi.js (fix all 6 antipatterns)
- [ ] Add "Note Mapping" card to HTML in [main.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/main.ts)
- [ ] Add note mapping event handlers in [control-panel.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/control-panel.ts)
- [ ] Verify note mapping changes in DAW

## Milestone 2: MIDI Clock Output (Sender)
- [ ] Create `midi-clock.ts` with `sendClockTick()` and `sendClockStop()`
- [ ] Wire clock sender into `PhysicsEngine.tick()`
- [ ] Wire clock stop into `PhysicsEngine.stop()`
- [ ] Add "MIDI Clock" card to HTML in [main.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/src/main.ts)
- [ ] Add clock toggle UI handlers in [control-panel.ts](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/views/control-panel.ts)
- [ ] Verify clock output with loopMIDI + DAW

## Milestone 3: MIDI Clock Input (Receiver)
- [ ] Add `MidiClockReceiver` class to `midi-clock.ts`
- [ ] Modify [PhysicsEngine](file:///d:/github_repos/music-making-and-code/geometric-sequencer/midi-version/src/engine/physics.ts#24-249) for conditional external clock
- [ ] Wire receiver callbacks (tick, start, stop, bpmChange)
- [ ] Add clock input port selector UI + render logic
- [ ] Disable BPM slider when receiving external clock
- [ ] Verify clock input with DAW as master
