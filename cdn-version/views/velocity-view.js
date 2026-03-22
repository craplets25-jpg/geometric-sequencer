import { BaseView } from "./base-view.js";
import { readInt } from "./helpers.js";

const INSTRUMENTS = ["kick", "hat", "strings", "dots"];

export class VelocityView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = Object.fromEntries(
            INSTRUMENTS.map((instrument) => [
                instrument,
                {
                    value: this.query(`#val-vel-${instrument}`),
                    slider: this.query(`#vel-${instrument}`)
                }
            ])
        );
    }

    bind() {
        INSTRUMENTS.forEach((instrument) => {
            this.refs[instrument].slider.addEventListener("input", (event) => {
                this.callbacks.onVelocityChange(instrument, readInt(event.target.value, 90));
            });
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return INSTRUMENTS.some((instrument) => state.midi.velocities[instrument] !== prevState.midi.velocities[instrument]);
    }

    render(state) {
        INSTRUMENTS.forEach((instrument) => {
            this.refs[instrument].value.textContent = String(state.midi.velocities[instrument]);
            this.refs[instrument].slider.value = String(state.midi.velocities[instrument]);
        });
    }
}
