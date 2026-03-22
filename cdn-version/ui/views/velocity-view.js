import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";

export class VelocityView extends BaseView {
    static markup() {
        return `
        <div class="card module-card span-3" data-view="velocity">
          <h2>Velocities + Durations</h2>
          <div class="module-stack">
            <div class="module-section control-group"><div class="label-row"><span>Kick Vel</span><span id="val-vel-kick">100</span></div><input type="range" id="vel-kick" min="1" max="127" value="100"></div>
            <div class="module-section control-group"><div class="label-row"><span>Hat Vel</span><span id="val-vel-hat">70</span></div><input type="range" id="vel-hat" min="1" max="127" value="70"></div>
            <div class="module-section control-group"><div class="label-row"><span>Strings Vel</span><span id="val-vel-strings">90</span></div><input type="range" id="vel-strings" min="1" max="127" value="90"></div>
            <div class="module-section control-group"><div class="label-row"><span>Dots Vel</span><span id="val-vel-dots">90</span></div><input type="range" id="vel-dots" min="1" max="127" value="90"></div>
            <div class="module-section control-group"><div class="label-row"><span>Durations</span></div><div class="control-grid cols-2">
              ${StepperControl("dur-kick-num", "KICK NUM", 1)}${StepperControl("dur-kick-den", "KICK DEN", 8)}
              ${StepperControl("dur-hat-num", "HAT NUM", 1)}${StepperControl("dur-hat-den", "HAT DEN", 16)}
              ${StepperControl("dur-strings-num", "STR NUM", 1)}${StepperControl("dur-strings-den", "STR DEN", 16)}
              ${StepperControl("dur-dots-num", "DOT NUM", 1)}${StepperControl("dur-dots-den", "DOT DEN", 16)}
            </div></div>
            <div class="module-section control-group compact-last"><div class="label-row"><span>Polyphony Caps</span></div><div class="control-grid cols-2">
              ${StepperControl("poly-kick", "KICK", 4)}
              ${StepperControl("poly-hat", "HAT", 8)}
              ${StepperControl("poly-strings", "STR", 8)}
              ${StepperControl("poly-dots", "DOT", 16)}
            </div></div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.instruments = ["kick", "hat", "strings", "dots"];
        this.refs = Object.fromEntries(this.instruments.map((inst) => [inst, {
            label: root.querySelector(`#val-vel-${inst}`),
            slider: root.querySelector(`#vel-${inst}`),
            poly: root.querySelector(`#val-poly-${inst}`),
            durNum: root.querySelector(`#val-dur-${inst}-num`),
            durDen: root.querySelector(`#val-dur-${inst}-den`)
        }]));
    }

    bind() {
        this.instruments.forEach((instrument) => {
            this.refs[instrument].slider.addEventListener("input", (event) => this.actions.onVelocityChange(instrument, event.target.value));
            this.root.querySelector(`#poly-${instrument}-inc`).addEventListener("click", () => this.actions.onPolyphonyChange(instrument, 1));
            this.root.querySelector(`#poly-${instrument}-dec`).addEventListener("click", () => this.actions.onPolyphonyChange(instrument, -1));
            this.root.querySelector(`#dur-${instrument}-num-inc`).addEventListener("click", () => this.actions.onDurationChange(instrument, "num", 1));
            this.root.querySelector(`#dur-${instrument}-num-dec`).addEventListener("click", () => this.actions.onDurationChange(instrument, "num", -1));
            this.root.querySelector(`#dur-${instrument}-den-inc`).addEventListener("click", () => this.actions.onDurationChange(instrument, "den", 1));
            this.root.querySelector(`#dur-${instrument}-den-dec`).addEventListener("click", () => this.actions.onDurationChange(instrument, "den", -1));
        });
    }

    render(state) {
        this.instruments.forEach((instrument) => {
            this.refs[instrument].label.textContent = String(state.midi.velocities[instrument]);
            this.refs[instrument].slider.value = String(state.midi.velocities[instrument]);
            this.refs[instrument].poly.textContent = String(state.midi.polyphony[instrument]);
            this.refs[instrument].durNum.textContent = String(state.midi.durations[instrument].num);
            this.refs[instrument].durDen.textContent = String(state.midi.durations[instrument].den);
        });
    }
}
