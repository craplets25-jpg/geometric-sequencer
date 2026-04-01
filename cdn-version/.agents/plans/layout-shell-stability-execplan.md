# Stabilize the CDN Shell Layout So the Three Rows Never Overlap

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds.

There is no repository-level `PLANS.md` checked into this repository. This document must therefore be maintained in accordance with `cdn-version/.agents/guides/codex_exec_plans.md`, and it must remain self-contained enough for a new contributor to execute without any prior chat history.

## Purpose / Big Picture

The CDN UI currently has a shell-layout regression on desktop: at normal browser zoom, the middle row can become taller than the grid track that contains it, which lets the bottom row visually rise into the same vertical space. The user-visible result is that the canvas/emitter row and the lower control row look clipped, overlapped, or separated by odd gaps depending on viewport height and zoom.

After this change, a contributor should be able to start the CDN app, view it at ordinary desktop sizes, and observe a simple invariant: the top row, center row, and bottom row remain stacked in order, and if the combined content is taller than the viewport, the page scrolls instead of forcing rows to overlap. The contributor should also be able to read the CSS and see one clear layout model instead of a mix of fixed-height shell rules and dead attribute-based overrides.

## Progress

- [x] (2026-03-31 23:38Z) Read `cdn-version/.agents/reports/report-2026-03-29` and extracted the layout-specific findings that are still relevant to the working tree.
- [x] (2026-03-31 23:38Z) Read `cdn-version/.agents/guides/codex_exec_plans.md` and confirmed the required ExecPlan structure, living-document sections, and self-contained writing style.
- [x] (2026-03-31 23:38Z) Inspected the current shell and component files: `cdn-version/css/layout.css`, `cdn-version/css/cards.css`, `cdn-version/css/components.css`, `cdn-version/css/base.css`, `cdn-version/style.css`, `cdn-version/ui.js`, `cdn-version/index.html`, `tests/example.spec.js`, `playwright.config.js`, and both `package.json` files.
- [ ] Implement the desktop shell contract in `cdn-version/css/layout.css` so `#app` grows by content instead of forcing the center row into a single `1fr` track inside a fixed-height viewport shell.
- [ ] Remove dead `#app[data-layout="..."]` overrides from `cdn-version/css/cards.css` and `cdn-version/css/components.css` instead of preserving CSS that targets a layout state the app never sets.
- [ ] Add one focused regression test under `tests/` that checks row ordering geometry rather than only checking that the UI mounted.
- [ ] Run the validation commands in this document, record the results here, and update the retrospective after the implementation lands.

## Surprises & Discoveries

- Observation: the current desktop shell still uses a fixed viewport-height grid even though the center row contains controls and a canvas wrapper with meaningful intrinsic size.
  Evidence: `cdn-version/css/layout.css` defines `#app { height: 100dvh; overflow: hidden; grid-template-rows: auto minmax(0, 1fr) auto; }`.

- Observation: the current canvas panel is not a passive flexible child; it declares a preferred height that can exceed the remaining `1fr` space on shorter desktop viewports.
  Evidence: `cdn-version/css/components.css` defines `.canvas-wrapper { height: clamp(280px, 44dvh, 500px); }` and reduces it only partially under `@media (max-height: 1120px)`.

- Observation: dead responsive selectors remain in the CSS even though the report correctly identified that the runtime never sets a `data-layout` attribute on `#app`.
  Evidence: `cdn-version/css/cards.css` and `cdn-version/css/components.css` still contain selectors such as `#app[data-layout="tablet"]` and `#app[data-layout="mobile"]`, while `cdn-version/ui.js` renders `<div id="app"></div>` content without assigning those attributes.

- Observation: the existing automated browser coverage is too shallow to catch the reported regression.
  Evidence: `tests/example.spec.js` only asserts that the Run button, the main canvas, and the “MIDI + Clock” heading are visible.

## Decision Log

- Decision: keep this layout work in a dedicated ExecPlan under `cdn-version/.agents/plans/` instead of overwriting `cdn-version/implementation_plan.md`.
  Rationale: `cdn-version/implementation_plan.md` is already a completed timing-architecture plan. The shell-layout regression is a separate workstream and should keep its own progress, discoveries, and acceptance criteria.
  Date/Author: 2026-03-31 / Codex

- Decision: treat the root shell geometry as the primary fix, not card-by-card spacing tweaks.
  Rationale: the report and current CSS both show the failure originates at `#app`, where a fixed-height shell and a flexible middle track are being asked to contain content that is not actually shrink-to-fit.
  Date/Author: 2026-03-31 / Codex

- Decision: prefer content-sized rows plus page scrolling on desktop rather than reintroducing JavaScript-driven layout modes.
  Rationale: the app already has working media-query layout rules in `cdn-version/css/layout.css`. Reintroducing `data-layout` state in JavaScript would add complexity just to support CSS that is currently unnecessary.
  Date/Author: 2026-03-31 / Codex

- Decision: add a geometry-oriented Playwright assertion as part of this work.
  Rationale: “the UI loads” is not enough for layout stability. The regression needs a test that checks row ordering or bounding boxes so the failure becomes observable in automation.
  Date/Author: 2026-03-31 / Codex

## Outcomes & Retrospective

- 2026-03-31 / Codex: Planning only. No code changes have been made yet. The immediate outcome is that the layout problem is now pinned to the present working tree rather than to the older chat fragments in the report.
- 2026-03-31 / Codex: The main implementation risk is not conceptual ambiguity; it is verification depth. The current repository can easily prove mount success, but it still needs an automated geometry assertion plus a manual browser check to prove the overlap is gone.

## Context and Orientation

This repository contains multiple app variants, but this plan applies only to `cdn-version/`. The HTML entrypoint in `cdn-version/index.html` mounts a single root container, `#app`. The markup inside that container is generated by `cdn-version/ui.js`. The shell created by `appMarkup()` has exactly three direct row containers: `.app-row.row-top`, `.app-row.row-center`, and `.app-row.row-bottom`.

Those rows contain the following cards.

`row-top` contains `#transport-view`, `#layout-view`, `#midi-clock-view`, and `#channels-view`.

`row-center` contains `#emitter-view-0`, `#canvas-view`, and `#emitter-view-1`.

`row-bottom` contains `#scale-view`, `#note-mapping-view`, `#velocity-view`, `#expression-view`, and `#tools-view`.

The CSS for the CDN app is split across modules and imported in this order by `cdn-version/style.css`: `css/base.css`, `css/layout.css`, `css/cards.css`, `css/controls.css`, `css/buttons.css`, and `css/components.css`.

For this regression, the critical files are:

`cdn-version/css/base.css`, which sets the page-level overflow behavior. On desktop it currently keeps `body` at `overflow: hidden`.

`cdn-version/css/layout.css`, which defines the `#app` grid and the row grid areas. This file currently gives `#app` a fixed `100dvh` height and a flexible middle track with `grid-template-rows: auto minmax(0, 1fr) auto`.

`cdn-version/css/cards.css`, which makes cards flex columns and forces top-row and bottom-row cards to `height: 100%`. It also still contains dead selectors for `#app[data-layout="tablet"]`, `mobile`, and `mobile-landscape`.

`cdn-version/css/components.css`, which gives the canvas wrapper a desktop height clamp and also contains dead `data-layout` selectors.

The report’s central finding still matches the current code: the CSS assumes a layout mode that does not exist, and the root shell still behaves like a viewport-sized frame instead of a content-sized stack. In plain language, the browser is being told both “never grow taller than the viewport” and “fit this much content inside,” which creates clipping or overlap instead of honest scrolling.

## Plan of Work

### Milestone 1: Replace the fixed-height shell with a content-sized vertical stack

The first milestone fixes the actual contract at the root of the layout. In `cdn-version/css/layout.css`, change `#app` from a viewport-locked grid to a content-sized grid that can still fill the viewport when the content is short. The shell should keep its twelve-column row layouts, card gaps, and border treatment, but it should stop forcing the middle row to absorb whatever height remains after the top and bottom rows render.

Concretely, this milestone should make `#app` use `min-height: 100dvh` rather than `height: 100dvh`, remove `overflow: hidden` from the shell, and replace `grid-template-rows: auto minmax(0, 1fr) auto` with three content-sized rows such as `auto auto auto`. If a page-level overflow rule is still needed for desktop, it belongs in `cdn-version/css/base.css`, where the body can scroll normally when the stacked rows exceed the viewport.

At the end of this milestone, the order of the three rows must be stable. If the combined card heights exceed the window height, the browser should show scrollable page overflow instead of compressing the center row’s track.

### Milestone 2: Remove stale layout-state selectors and tighten the remaining sizing rules

Once the root shell behaves honestly, remove the CSS that still targets `#app[data-layout="tablet"]`, `#app[data-layout="mobile"]`, and `#app[data-layout="mobile-landscape"]` from `cdn-version/css/cards.css` and `cdn-version/css/components.css`. These selectors are noise today because the app never sets those attributes.

After deleting those dead selectors, keep only the media-query-based behavior that is already present in `cdn-version/css/layout.css` and `cdn-version/css/base.css`. If the implementation still needs row-level or card-level help after the shell contract changes, the adjustment must remain CSS-only and local to the actual problem. The most likely follow-up is to relax any remaining “fill the row at all costs” rules, especially `.row-top .card, .row-bottom .card { height: 100%; }`, but that should be done only if the root-shell change does not fully stabilize the stack.

The canvas wrapper in `cdn-version/css/components.css` may keep a preferred height, but it must no longer be able to force visual overlap with the next row. After this milestone, the canvas can be tall, but that height must produce honest scrolling, not clipping.

### Milestone 3: Prove the geometry in automation and in a real browser

The final milestone adds verification that is specific to this bug. Create a new Playwright test file under `tests/`, for example `tests/cdn-layout.spec.js`, that loads `/cdn-version/` and measures the bounding boxes of `.row-top`, `.row-center`, and `.row-bottom` on a desktop viewport. The test should assert that the bottom edge of `row-center` is less than or equal to the top edge of `row-bottom`, with a small tolerance only for subpixel rounding. The same test should also confirm that the canvas remains visible and that the page can scroll when the content is taller than the viewport.

Because browser zoom is difficult to standardize headlessly, keep a manual acceptance step as well. The human check is simple: open the CDN app at ordinary desktop zoom, look at the center and bottom rows, and confirm that the bottom row begins below the center row instead of sliding under it.

## Concrete Steps

Work from the repository root, `/mnt/d/github_repos/music-making-and-code/geometric-sequencer`, unless a step explicitly says otherwise.

1. Inspect the current shell behavior and keep the diff focused on the shell files.

       git diff -- cdn-version/css/base.css cdn-version/css/layout.css cdn-version/css/cards.css cdn-version/css/components.css tests

   Before implementation, this may show no changes or older unrelated edits. After implementation, it should show the shell-height contract change, dead-selector removal, and one new or updated test file.

2. Start the CDN app from the `cdn-version/` folder so the layout can be checked in a browser.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version
       npm run dev

   Expected outcome: Vite starts and prints a local URL. Open that URL in the browser and observe the three-row shell.

3. Run the existing smoke test from the repository root to confirm the app still mounts after the CSS change.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer
       npx playwright test tests/example.spec.js --project=chromium

   Expected outcome: one passing Chromium test that proves the Run button, canvas, and MIDI heading still render.

4. Run the new geometry regression test after adding it.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer
       npx playwright test tests/cdn-layout.spec.js --project=chromium

   Expected outcome: the test passes and reports no overlap between `row-center` and `row-bottom` at the chosen viewport. If this test fails, inspect the measured bounding boxes before changing unrelated styling.

5. Run the CDN build from the `cdn-version/` folder so the CSS modules are exercised in a production bundle as well.

       cd /mnt/d/github_repos/music-making-and-code/geometric-sequencer/cdn-version
       npm run build

   Expected outcome: Vite builds successfully and emits the production assets for the CDN version.

## Validation and Acceptance

Acceptance is behavior, not just a diff.

The implementation is acceptable only when all of the following are true:

- Starting the CDN app shows three vertically ordered rows with no visual overlap between `.row-center` and `.row-bottom` on a normal desktop browser window.
- Shrinking the viewport height causes page scrolling or app scrolling, not row collision.
- The canvas remains visible and usable inside `#canvas-view`.
- The app still responds to the existing smoke test in `tests/example.spec.js`.
- The new geometry test passes in Chromium.

The manual browser check should be done at the local Vite URL produced by `npm run dev`. At a minimum, inspect the layout at one generous desktop size and one shorter height where the old shell would have compressed the center row. Use the browser devtools box model if needed: the top of `.row-bottom` must be below the bottom of `.row-center`.

## Idempotence and Recovery

This work is safe to repeat because it only edits CSS and test files. Re-running the commands above should not mutate repository state beyond normal build artifacts.

If a CSS change makes the layout worse, recover by narrowing the diff to the shell files and reverting only the last shell-related hunk instead of performing a broad rollback. The highest-value rollback point is the root `#app` rule in `cdn-version/css/layout.css`; restore that first if the UI becomes globally unstable, then re-apply the change in smaller steps.

If the new Playwright geometry test is flaky because of subpixel rounding, keep the assertion but add a tiny numeric tolerance. Do not weaken the test into another “is visible” assertion, because that would no longer prove the regression is fixed.

## Artifacts and Notes

Current shell evidence from the working tree:

    cdn-version/css/layout.css
    #app {
        ...
        height: 100dvh;
        overflow: hidden;
        ...
        grid-template-rows: auto minmax(0, 1fr) auto;
    }

    cdn-version/css/components.css
    .canvas-wrapper {
        ...
        height: clamp(280px, 44dvh, 500px);
        ...
    }

    cdn-version/css/cards.css
    #app[data-layout="tablet"] .card,
    #app[data-layout="mobile"] .card,
    #app[data-layout="mobile-landscape"] .card {
        height: auto;
    }

Current automated coverage gap:

    tests/example.spec.js
    await expect(page.getByRole('button', { name: 'RUN SEQUENCER' })).toBeVisible();
    await expect(page.locator('#main-canvas')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'MIDI + Clock' })).toBeVisible();

These excerpts explain why the shell can currently fail even while the smoke test still passes.

## Interfaces and Dependencies

No new runtime libraries are required for this work.

The implementation must continue to rely on the current CDN app structure:

`cdn-version/index.html` mounts `#app` and loads `cdn-version/style.css`.

`cdn-version/style.css` remains the single import surface for the CSS modules.

`cdn-version/ui.js` remains the source of truth for the row and card DOM structure. This plan does not require changing the JavaScript markup unless a later discovery proves the shell cannot be stabilized in CSS alone.

`playwright.config.js` already provides a `webServer` and a Chromium project. The new regression test should fit that existing setup instead of adding a second browser harness.

Revision note: 2026-03-31 / Codex. Created this ExecPlan from `cdn-version/.agents/reports/report-2026-03-29` plus the current working tree because the report described an unfinished layout-debugging thread but did not itself give a restartable implementation plan.
