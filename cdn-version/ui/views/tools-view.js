import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";
import { quantizedLabel, setToggleState } from "../utils.js";

export class ToolsView extends BaseView {
    static markup() {
        return `
        <div class="card module-card tools-card span-3" data-view="tools">
          <h2>Tools</h2>
          <div class="module-stack">
          <div class="control-grid cols-1">
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Regrowth</span>
                <span id="val-regrowth-display">1 / 1</span>
              </div>
              <div class="module-section-copy">Refills cleared dots on a step-locked interval.</div>
              <button id="btn-regrowth-toggle" class="compact-button">REGROWTH OFF</button>
                <div class="module-section-copy" id="val-regrowth-grid">1/1 GRID</div>
              <div class="control-grid cols-2">
                ${StepperControl("regrowth-num", "NUM", 0)}
                ${StepperControl("regrowth-den", "DEN", 4)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Mono Test</span>
                <span id="val-mono-state">OFF</span>
              </div>
              <div class="module-section-copy">Steals the previous note before each new trigger.</div>
              <button id="btn-mono-toggle" class="compact-button">MONO OFF</button>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Lossless Crosses</span>
                <span id="val-crosses-lossless">OFF</span>
              </div>
              <div class="module-section-copy">Crosses still bounce + trigger strings, but can skip energy loss.</div>
              <button id="btn-crosses-lossless" class="compact-button">LOSSLESS OFF</button>
            </div>
            <div class="module-section control-group compact-last">
              <div class="module-section-header">
                <span class="module-section-title">Lifetime Cap</span>
                <span id="val-lifetime-cap-display">4 / 4</span>
              </div>
              <div class="module-section-copy">Safety cap interval measured in bars (16 pulses/bar).</div>
              <div class="module-section-copy" id="val-lifetime-cap-grid">1/1 GRID</div>
              <div class="control-grid cols-2">
                ${StepperControl("lifetime-cap-num", "NUM", 4)}
                ${StepperControl("lifetime-cap-den", "DEN", 4)}
              </div>
            </div>
            <div class="module-section control-group compact-last">
              <div class="button-row cols-2">
                <button id="btn-clear" class="compact-button">RESET ALL</button>
                <button id="btn-fill" class="compact-button">FILL DOTS</button>
              </div>
            </div>
          </div>
          </div>
          <div class="legend legend-spaced module-footer">
            <span class="legend-key legend-key-accent">Right Click</span>: Toggle Barrier (Strings)<br>
            <span class="legend-key legend-key-text">Left Click</span>: Toggle Dot (Hat + Dots)
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs = {
            regNum: root.querySelector("#val-regrowth-num"),
            regDen: root.querySelector("#val-regrowth-den"),
            regDisplay: root.querySelector("#val-regrowth-display"),
            regGrid: root.querySelector("#val-regrowth-grid"),
            regToggle: root.querySelector("#btn-regrowth-toggle"),
            monoState: root.querySelector("#val-mono-state"),
            monoToggle: root.querySelector("#btn-mono-toggle"),
            crossesLosslessState: root.querySelector("#val-crosses-lossless"),
            crossesLosslessToggle: root.querySelector("#btn-crosses-lossless"),
            lifetimeCapNum: root.querySelector("#val-lifetime-cap-num"),
            lifetimeCapDen: root.querySelector("#val-lifetime-cap-den"),
            lifetimeCapDisplay: root.querySelector("#val-lifetime-cap-display"),
            lifetimeCapGrid: root.querySelector("#val-lifetime-cap-grid"),
            clear: root.querySelector("#btn-clear"),
            fill: root.querySelector("#btn-fill")
        };
    }

    bind() {
        this.root.querySelector("#regrowth-num-inc").addEventListener("click", () => this.actions.onRegrowthAdjust("regrowthNum", 1));
        this.root.querySelector("#regrowth-num-dec").addEventListener("click", () => this.actions.onRegrowthAdjust("regrowthNum", -1));
        this.root.querySelector("#regrowth-den-inc").addEventListener("click", () => this.actions.onRegrowthAdjust("regrowthDen", 1));
        this.root.querySelector("#regrowth-den-dec").addEventListener("click", () => this.actions.onRegrowthAdjust("regrowthDen", -1));
        this.refs.regToggle.addEventListener("click", () => this.actions.onRegrowthToggle());
        this.refs.monoToggle.addEventListener("click", () => this.actions.onMonoToggle());
        this.refs.crossesLosslessToggle.addEventListener("click", () => this.actions.onCrossesLosslessToggle());
        this.root.querySelector("#lifetime-cap-num-inc").addEventListener("click", () => this.actions.onLifetimeCapAdjust("lifetimeCapNum", 1));
        this.root.querySelector("#lifetime-cap-num-dec").addEventListener("click", () => this.actions.onLifetimeCapAdjust("lifetimeCapNum", -1));
        this.root.querySelector("#lifetime-cap-den-inc").addEventListener("click", () => this.actions.onLifetimeCapAdjust("lifetimeCapDen", 1));
        this.root.querySelector("#lifetime-cap-den-dec").addEventListener("click", () => this.actions.onLifetimeCapAdjust("lifetimeCapDen", -1));
        this.refs.clear.addEventListener("click", () => this.actions.onResetAll());
        this.refs.fill.addEventListener("click", () => this.actions.onFillDots());
    }

    render(state) {
        this.refs.regNum.textContent = String(state.regrowthNum);
        this.refs.regDen.textContent = String(state.regrowthDen);
        this.refs.regDisplay.textContent = state.regrowthNum > 0 ? `${state.regrowthNum} / ${state.regrowthDen}` : "OFF";
        this.refs.regGrid.textContent = state.regrowthNum > 0 ? quantizedLabel(state.regrowthNum, state.regrowthDen) : "";
        this.refs.regGrid.classList.toggle("is-hidden", state.regrowthNum <= 0);
        setToggleState(this.refs.regToggle, state.regrowthNum > 0, "REGROWTH ON", "REGROWTH OFF");

        this.refs.monoState.textContent = state.midi.monophonic ? "ON" : "OFF";
        this.refs.monoToggle.textContent = state.midi.monophonic ? "MONO ON" : "MONO OFF";
        this.refs.crossesLosslessState.textContent = state.crossesLossless ? "ON" : "OFF";
        setToggleState(this.refs.crossesLosslessToggle, state.crossesLossless, "LOSSLESS ON", "LOSSLESS OFF");
        this.refs.lifetimeCapNum.textContent = String(state.lifetimeCapNum);
        this.refs.lifetimeCapDen.textContent = String(state.lifetimeCapDen);
        this.refs.lifetimeCapDisplay.textContent = `${state.lifetimeCapNum} / ${state.lifetimeCapDen}`;
        this.refs.lifetimeCapGrid.textContent = quantizedLabel(state.lifetimeCapNum, state.lifetimeCapDen);
    }
}
