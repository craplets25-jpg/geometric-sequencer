import { BaseView } from "../base-view.js";
import { StepperControl } from "../controls.js";

export class ChannelsView extends BaseView {
    static markup() {
        return `
        <div class="card module-card span-3" data-view="channels">
          <h2>Channels</h2>
          <div class="module-stack">
            <div class="module-section">
              <div class="control-grid cols-2">
                ${StepperControl("ch-kick", "KICK CH", 10)}
                ${StepperControl("ch-hat", "HAT CH", 10)}
                ${StepperControl("ch-strings", "STR CH", 1)}
                ${StepperControl("ch-dots", "DOT CH", 2)}
              </div>
            </div>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.instruments = ["kick", "hat", "strings", "dots"];
        this.refs = Object.fromEntries(this.instruments.map((inst) => [inst, root.querySelector(`#val-ch-${inst}`)]));
    }

    bind() {
        this.instruments.forEach((instrument) => {
            this.root.querySelector(`#ch-${instrument}-inc`).addEventListener("click", () => this.actions.onChannelChange(instrument, 1));
            this.root.querySelector(`#ch-${instrument}-dec`).addEventListener("click", () => this.actions.onChannelChange(instrument, -1));
        });
    }

    render(state) {
        this.instruments.forEach((instrument) => {
            this.refs[instrument].textContent = String((state.midi.channels[instrument] || 0) + 1);
        });
    }
}
