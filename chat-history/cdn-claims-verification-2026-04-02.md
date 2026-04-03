# CDN Claims Verification (2026-04-02)

Scope checked: `cdn-version/` on current branch.

## Verdict summary

- **Confirmed:** transport callback and canvas rendering are separated.
- **Confirmed:** external MIDI clock currently acts as BPM-follow, not true pulse/phase master.
- **Confirmed:** outgoing MIDI clock is emitted as 6 pulses from a 16th-note callback.
- **Confirmed:** note lifecycle logic mixes timing domains (Tone time/WebMidi time/performance.now/setTimeout).
- **Confirmed:** render loop does layout measurement every frame (`resizeCanvas` in RAF loop).
- **Confirmed:** event scheduler has duplicate `primeFromStep()` and duplicate `queueHead` reset in `clear()`.
- **Confirmed:** physics events are timestamped with the tick input `time` and drained at that same step time.

## Claim-by-claim notes

1. **"The transport callback does not directly render canvas"** — **True**.
   - `ensureTransportLoop()` schedules `runEngineStep(time)` and MIDI clock send, with no rendering calls.
   - Rendering is in `drawLoop()` via `requestAnimationFrame` and `renderer.draw()`.

2. **"External clock is tempo-follow only"** — **True**.
   - In `attachClockReceiver()`, `onTick` callback body is intentionally empty with a comment saying tempo-follow only.
   - `onBpmChange` writes incoming BPM into app state and `Tone.Transport.bpm.value`.

3. **"Outgoing clock is burst/group based from step callback"** — **True**.
   - Transport repeat is on `"16n"`.
   - `sendClockTick()` emits six pulses per call (`for (let i = 0; i < 6; i++)`).

4. **"Mixed timing domains in note output"** — **True**.
   - Note playback is scheduled through WebMidi with converted Tone time.
   - Active voice lifecycle uses `performance.now()` and `setTimeout()`.

5. **"RAF loop is over-eager / includes per-frame resize work"** — **True**.
   - `drawLoop()` calls `resizeCanvas()` every frame.
   - `resizeCanvas()` calls `getBoundingClientRect()`.

6. **"Scheduler is mostly queue-then-immediate-drain"** — **True for current flow**.
   - `runEngineStep(time)` does `primeFromStep(stepResult)` then `flushScheduledEvents(time)` in same callback.
   - Physics pushes events with `time` equal to tick time.

7. **"event-scheduler.js has refactor drift"** — **True**.
   - Duplicate `primeFromStep()` definitions.
   - Duplicate `this.queueHead = 0` in `clear()`.

8. **"Monophonic mode currently global-stops notes"** — **True**.
   - `trigger()` calls `this.stopAll()` when `state.midi.monophonic` is enabled.

## Assessment of proposed direction in the ExecPlan

The direction is largely correct and technically justified for this codebase:

- Splitting into explicit **internal master** vs **external slave** transport modes is the right architectural correction.
- Moving outgoing clock to a dedicated 24-PPQN scheduler is appropriate.
- Reducing timing-domain mixing in `midi-output.js` is appropriate.
- Choosing a clear canvas model (discrete step-triggered vs true interpolation) before implementation is appropriate.

The only caveat is priority/ordering:

- The highest-impact correctness issue is **clock authority model** (external phase vs BPM-follow).
- Canvas strategy is important, but secondary to transport correctness for musical sync.

Overall: **the major claims are accurate, and the proposed changes are directionally correct**.
