# Beat-Blender-Inspired UI Architecture Rewrite for `cdn-version`

## Summary

Rewrite the `cdn-version` UI into a section-based internal view system modeled more closely on Beat Blender’s view structure, while keeping the app plain DOM and framework-free.

This is primarily an architectural rewrite with visual redesign allowed. The purpose is not “fix flicker directly,” but to make the UI more congruent with musical instrument design, easier to evolve by section, and more maintainable as repeated controls and independent feature ownership grow. Flicker should be treated as a likely downstream benefit, not the primary design driver.

## Constructive Criticism of the Prior Plan

The prior plan was directionally right, but it had a few weaknesses:

- It overweighted flicker as the justification. That is too tactical for a rewrite of this size. The stronger justification is architectural fit: repeated controls, independent feature growth, and a more instrument-like UI model.
- It left too much ambiguity around how “close” to Beat Blender the rewrite should be. The new plan fixes that by explicitly saying which Beat Blender ideas to adopt and which to reject.
- It mixed “broad rewrite” with “phase in a few high-risk sections first.” For a true broad rewrite, the migration should still be staged internally, but the target architecture must be defined up front and all sections must be moved into it before calling the work complete.
- It did not clearly define how event handling should work after the rewrite. This plan locks that down: view-local direct DOM binding, no app-wide EventEmitter/event-map framework.
- It did not clearly state what should remain stable. This plan preserves the existing app state model and functional feature set unless explicitly redesigned at the presentation layer.

## Key Architectural Decisions

### Adopt from Beat Blender

Use these ideas:

- a small `BaseView` abstraction
- section-level view ownership
- cached refs captured once after mount
- per-view `render(state, prevState)` methods
- optional `shouldUpdate(state, prevState)` for views that benefit from it
- view-local lifecycle shape: construct, bind, render

### Do not adopt from Beat Blender

Do not bring over:

- `hub.js`-style deep-merge state manager
- computed-state pipeline
- generic EventEmitter as the primary app interaction model
- selector-driven `event-map` framework
- a full mini-MVC runtime

### Keep from the current app

Preserve:

- plain mutable `state.js`
- existing transport, physics, MIDI, and canvas architecture
- framework-free browser runtime
- one-screen instrument model
- existing feature set unless deliberately restyled

## Implementation Changes

### New UI structure

Replace the current monolithic `cdn-version/ui.js` responsibilities with:

- a root UI controller that mounts the layout once
- a `views/` folder with section views
- a small `BaseView`
- a set of reusable control helpers only where repetition already exists

Target sections:

- `GridLayoutView`
- `TransportView`
- `MidiClockView`
- `ChannelsView`
- `EmitterView` with two instances
- `ScaleView`
- `NoteMappingView`
- `VelocityView`
- `ToolsView`

These may be grouped differently if the final card structure changes, but each rendered card or tightly related card cluster must have clear ownership.

### View responsibilities

Each section view must:

- own one root element
- cache its internal refs once
- bind its own DOM events
- update only its own DOM
- expose `render(state, prevState)`
- optionally expose `shouldUpdate(state, prevState)` if useful

No view may reach into another view’s DOM.

### UI controller responsibilities

The UI controller must:

- mount the overall page skeleton once
- create all views
- call `bind()` once for each view
- keep `prevState` for render comparisons
- call each view’s render during UI updates

It must not become a new general state framework. It is only the coordinator for mounted views.

### Reusable control primitives

Create only the primitives already justified by repetition:

- `StepperControl`
- `ToggleControl`
- `SliderRow`
- `SelectRow`
- optional `StatusText` helper if it meaningfully reduces duplication

These should be lightweight wrappers or helper modules, not mini-components with their own framework semantics.

### Event handling

Use direct DOM event listeners inside each view.

Do not implement:

- app-wide event bus
- generic emitter-based widget communication
- selector-based event-dispatch framework

Cross-view coordination should continue to happen through shared app state and top-level orchestration in `main.js` plus the UI controller.

### Visual redesign

Allow a real visual cleanup during the rewrite:

- refine card hierarchy and spacing
- make controls feel more like an instrument panel than a control spreadsheet
- standardize headers, labels, statuses, and control densities
- remove remaining inline styles and ad hoc visual state handling
- keep the Tokyo Night family unless a deliberate theme change is separately requested

The redesign must not remove or obscure existing controls needed for current functionality.

## Internal Interfaces

These interfaces must exist at the end:

```js
class BaseView {
  constructor(root) {}
  bind() {}
  shouldUpdate(state, prevState) { return true; }
  render(state, prevState) {}
}
```

```js
class UIController {
  constructor(root) {}
  bind() {}
  render(state) {}
}
```

Example section shape:

```js
class MidiClockView extends BaseView {
  constructor(root) {
    super(root);
    this.refs = { /* cached refs */ };
  }

  bind() {
    // direct listeners
  }

  shouldUpdate(state, prevState) {
    return true;
  }

  render(state, prevState) {
    // update only this section
  }
}
```

## Execution Sequence

1. Define the new UI skeleton and `BaseView`/`UIController` foundation.
2. Create section views and move ownership of DOM/event/render logic out of the monolithic `ui.js`.
3. Introduce lightweight control helpers only where duplication is already obvious.
4. Remove remaining global-style DOM mutations and section-crossing DOM access.
5. Finish the visual redesign once section ownership is stable.
6. Remove the old monolithic UI path entirely.

This is a broad rewrite, so the implementation may be staged internally, but the target state is complete replacement of the old UI structure, not indefinite coexistence.

## Test Plan

Run from `/mnt/d/github_repos/music-making-and-code/geometric-sequencer`:

```bash
node --check cdn-version/main.js
node --check cdn-version/physics.js
node --check <new-ui-entry>.js
```

Serve the app:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/cdn-version/`.

Verify:

1. All current controls still exist and remain usable.
2. Transport start/stop still works.
3. MIDI output and clock input selection still works.
4. Send Clock and Receive Clock toggles still work.
5. Emitter controls, scale controls, note mapping, velocities, and tools all still function.
6. No view updates another view’s DOM directly.
7. The redesigned layout remains usable on desktop and current responsive breakpoints.

## Assumptions and Defaults

- This is a broad rewrite, not a narrow patch.
- The rewrite should be structurally closer to Beat Blender’s view system, but not its full hub/framework stack.
- Plain DOM remains the runtime model.
- Existing app state architecture remains in place.
- Visual redesign is allowed and expected, but feature behavior should remain intact.
- Flicker is not the primary success criterion for this plan; if it remains after the rewrite, it should be evaluated as a follow-up defect rather than reshaping the architecture plan now.
