import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";

const PARAMS = {
    strings: ["resonance", "dampening", "pluck"],
    dots: ["attack", "decay"]
};

export class ExpressionView extends BaseView {
    static markup() {
        const row = (family, param) => `
          <div class="module-section control-group">
            <div class="label-row"><span>${family.toUpperCase()} ${param.toUpperCase()}</span><span id="val-ccval-${family}-${param}">0</span></div>
            <input type="range" id="ccval-${family}-${param}" min="0" max="127" value="0">
            <div class="control-grid cols-2">${StepperControl(`cc-${family}-${param}`, "CC #", 0)}</div>
          </div>`;

        return `
        <div class="card module-card span-3" data-view="expression">
          <h2>Expression (MIDI CC)</h2>
          <div class="module-stack">
            ${PARAMS.strings.map((param) => row("strings", param)).join("")}
            ${PARAMS.dots.map((param) => row("dots", param)).join("")}
          </div>
        </div>`;
    }

    bind() {
        Object.entries(PARAMS).forEach(([family, params]) => {
            params.forEach((param) => {
                this.root.querySelector(`#ccval-${family}-${param}`).addEventListener("input", (event) => {
                    this.actions.onCCValueChange(family, param, event.target.value);
                });
                this.root.querySelector(`#cc-${family}-${param}-inc`).addEventListener("click", () => this.actions.onCCAssignChange(family, param, 1));
                this.root.querySelector(`#cc-${family}-${param}-dec`).addEventListener("click", () => this.actions.onCCAssignChange(family, param, -1));
            });
        });
    }

    render(state) {
        Object.entries(PARAMS).forEach(([family, params]) => {
            params.forEach((param) => {
                const value = state.midi.ccValues[family][param];
                const assignment = state.midi.ccAssignments[family][param];
                this.root.querySelector(`#val-ccval-${family}-${param}`).textContent = String(value);
                this.root.querySelector(`#ccval-${family}-${param}`).value = String(value);
                this.root.querySelector(`#val-cc-${family}-${param}`).textContent = assignment == null ? "-" : String(assignment);
            });
        });
    }
}
