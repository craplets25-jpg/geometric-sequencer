import { BaseView } from "../base-view.js";

export class VelocityView extends BaseView {
    static markup() {
        return `
        <div class="card module-card span-3" data-view="velocity">
          <h2>Velocities</h2>
          <div class="module-stack">
            <div class="module-section control-group"><div class="label-row"><span>Kick</span><span id="val-vel-kick">100</span></div><input type="range" id="vel-kick" min="1" max="127" value="100"></div>
            <div class="module-section control-group"><div class="label-row"><span>Hat</span><span id="val-vel-hat">70</span></div><input type="range" id="vel-hat" min="1" max="127" value="70"></div>
            <div class="module-section control-group"><div class="label-row"><span>Strings</span><span id="val-vel-strings">90</span></div><input type="range" id="vel-strings" min="1" max="127" value="90"></div>
            <div class="module-section control-group compact-last"><div class="label-row"><span>Dots</span><span id="val-vel-dots">90</span></div><input type="range" id="vel-dots" min="1" max="127" value="90"></div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.instruments = ["kick", "hat", "strings", "dots"];
        this.refs = Object.fromEntries(this.instruments.map((inst) => [inst, {
            label: root.querySelector(`#val-vel-${inst}`),
            slider: root.querySelector(`#vel-${inst}`)
        }]));
    }

    bind() {
        this.instruments.forEach((instrument) => {
            this.refs[instrument].slider.addEventListener("input", (event) => this.actions.onVelocityChange(instrument, event.target.value));
        });
    }

    render(state) {
        this.instruments.forEach((instrument) => {
            this.refs[instrument].label.textContent = String(state.midi.velocities[instrument]);
            this.refs[instrument].slider.value = String(state.midi.velocities[instrument]);
        });
    }
}
