import { BaseView } from "./base-view.js";
import { readInt } from "./helpers.js";

const INSTRUMENTS = ["kick", "snare", "hat", "strings", "dots"];

export class VelocityView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = Object.fromEntries(
            INSTRUMENTS.map((instrument) => [
                instrument,
                {
                    velocityValue: this.query(`#val-vel-${instrument}`),
                    velocitySlider: this.query(`#vel-${instrument}`),
                    durationNum: this.query(`#val-dur-${instrument}-num`),
                    durationDen: this.query(`#val-dur-${instrument}-den`),
                    polyphony: this.query(`#val-poly-${instrument}`)
                }
            ])
        );
    }

    bind() {
        INSTRUMENTS.forEach((instrument) => {
            const refs = this.refs[instrument];
            refs.velocitySlider.addEventListener("input", (event) => {
                this.callbacks.onVelocityChange(instrument, readInt(event.target.value, 90));
            });
            this.query(`#dur-${instrument}-num-inc`).addEventListener("click", () => {
                this.callbacks.onDurationChange(instrument, "num", 1);
            });
            this.query(`#dur-${instrument}-num-dec`).addEventListener("click", () => {
                this.callbacks.onDurationChange(instrument, "num", -1);
            });
            this.query(`#dur-${instrument}-den-inc`).addEventListener("click", () => {
                this.callbacks.onDurationChange(instrument, "den", 1);
            });
            this.query(`#dur-${instrument}-den-dec`).addEventListener("click", () => {
                this.callbacks.onDurationChange(instrument, "den", -1);
            });
            this.query(`#poly-${instrument}-inc`).addEventListener("click", () => {
                this.callbacks.onPolyphonyChange(instrument, 1);
            });
            this.query(`#poly-${instrument}-dec`).addEventListener("click", () => {
                this.callbacks.onPolyphonyChange(instrument, -1);
            });
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return INSTRUMENTS.some((instrument) =>
            state.midi.velocities[instrument] !== prevState.midi.velocities[instrument] ||
            state.midi.durations[instrument].num !== prevState.midi.durations[instrument].num ||
            state.midi.durations[instrument].den !== prevState.midi.durations[instrument].den ||
            state.midi.polyphony[instrument] !== prevState.midi.polyphony[instrument]
        );
    }

    render(state) {
        INSTRUMENTS.forEach((instrument) => {
            const refs = this.refs[instrument];
            refs.velocityValue.textContent = String(state.midi.velocities[instrument]);
            refs.velocitySlider.value = String(state.midi.velocities[instrument]);
            refs.durationNum.textContent = String(state.midi.durations[instrument].num);
            refs.durationDen.textContent = String(state.midi.durations[instrument].den);
            refs.polyphony.textContent = String(state.midi.polyphony[instrument]);
        });
    }
}
