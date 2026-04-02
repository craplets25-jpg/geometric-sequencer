# Geometric Sequencer

This repository contains a few versions of the same instrument idea: a grid-based sequencer where moving points hit walls and cells, and those hits become musical events.

The most important version for current work is [`cdn-version/`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version). It runs as plain HTML, CSS, and JavaScript in the browser. It does not require a bundler at runtime. The browser loads `Tone.js` for timing, `Tonal` for note lookup, and `WebMidi` for MIDI input and output from CDN script tags in [`cdn-version/index.html`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/index.html).

## Repository Orientation

- [`cdn-version/index.html`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/index.html): the browser entry page. It loads the fonts, styles, CDN libraries, and `main.js`.
- [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js): the app entry module. It starts the transport, connects UI events, and bridges the physics engine to MIDI output.
- [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js): the simulation engine. This file holds the moving travelers, grid state, and collision detection.
- [`cdn-version/midi-output.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-output.js): MIDI note output. This file turns collision events into MIDI notes on the selected device.
- [`cdn-version/midi-clock.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/midi-clock.js): MIDI clock send and receive helpers. MIDI clock is the standard pulse stream that lets one music device follow another device’s tempo and start/stop state.
- [`cdn-version/ui.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/ui.js): browser controls and screen updates.
- [`cdn-version/state.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/state.js): the mutable application state object shared by the rest of the CDN app.
- [`cdn-version/implementation_plan.md`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/implementation_plan.md): the living execution plan for the next timing refactor.

## Timing Model

The app has two different jobs that must not be confused:

- It must decide **when music happens**.
- It must decide **what to draw on screen**.

Those jobs run on different clocks.

### Musical time

Musical time is driven by the transport in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js). The transport is the repeating timing source that advances the sequencer at regular musical intervals such as sixteenth notes. In this repository, the internal transport uses `Tone.Transport.scheduleRepeat(..., "16n")`.

On each transport step, [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js) advances the simulation once and checks for collisions. A collision is the moment when a moving traveler hits a wall, a dot cell, or a cross cell. Those collisions are the discrete music events. Discrete means “happening at separate steps,” not “flowing continuously.”

### Hidden state

Hidden state means the internal simulation values that matter to behavior even when the user does not directly edit them in the UI. In this repository that includes:

- the traveler list
- each traveler’s position and direction
- each traveler’s life and age
- the pulse counter
- the current grid contents
- emitter phase counters such as `nextPulse`

The hidden state lives mostly in [`cdn-version/physics.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/physics.js). It is allowed to be richer than the event stream. In plain language: the sequencer can keep more internal motion than it chooses to turn into notes.

### Visual time

Visual time is driven by `requestAnimationFrame` in [`cdn-version/main.js`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/main.js). `requestAnimationFrame` is the browser’s normal redraw loop. It asks the app to paint another frame before the next screen refresh. That loop should sample the latest state and draw it. It should not decide the musical rhythm.

## Design Direction for the Next Timing Refactor

The next timing refactor should preserve this rule:

- transport owns musical time
- the physics engine owns hidden state
- collisions become note events
- the renderer samples state for drawing

That means the physics engine should move toward returning explicit event objects instead of directly causing MIDI side effects through callbacks. The desired shape is:

1. The transport fires a musical step.
2. The engine advances hidden state for that step.
3. The engine returns note events such as `kick`, `dot`, and `strings`, each with timing information.
4. MIDI output schedules those note events.
5. The canvas renderer draws the latest state on the browser’s redraw loop.

This is a separation between continuous motion and discrete music:

- **Sampling** means reading the latest state at regular times. In this repository, canvas drawing samples the simulation on every animation frame.
- **Discretization** means updating or evaluating a continuous-looking process in fixed steps. In this repository, the transport step is the discretized musical boundary.
- **Quantization** means forcing values into bins by rounding. In this repository, note timing is quantized only when the transport or step timing intentionally rounds events onto a grid.

The current code already has the right broad split, but the event boundary is still implicit inside the physics callback path. The plan in [`cdn-version/implementation_plan.md`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/implementation_plan.md) describes how to make that boundary explicit and testable.

## Running the CDN Version

You can now run the CDN app from its own folder:

```bash
cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version
npm run dev
```

Then open the local Vite URL shown in the terminal.

If you want a simple static server instead, work from the repository root:

```bash
cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer
python3 -m http.server 8080
```

Then open `http://localhost:8080/cdn-version/`.

What you should see:

- the sequencer UI fills the page
- the transport card shows play and BPM controls
- the canvas animates when you press Play
- if the browser supports Web MIDI and the page is served from a secure context that permits it, MIDI device lists appear after the first user interaction that powers the app on

If you open the page with `file://` instead of a local web server, browser MIDI features may fail because the page is not running in the right web security context.

## Current Documentation Policy

There is no repository-level `PLANS.md` file checked in at the time of writing. The living execution plan for the timing refactor is therefore maintained directly in [`cdn-version/implementation_plan.md`](/mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version/implementation_plan.md).
