import { BaseView } from "./base-view.js";

const INSTRUMENTS = ["kick", "hat", "strings", "dots"];

export class ChannelsView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = Object.fromEntries(
            INSTRUMENTS.map((instrument) => [
                instrument,
                {
                    value: this.query(`#val-ch-${instrument}`),
                    inc: this.query(`#ch-${instrument}-inc`),
                    dec: this.query(`#ch-${instrument}-dec`)
                }
            ])
        );
    }

    bind() {
        INSTRUMENTS.forEach((instrument) => {
            this.refs[instrument].inc.addEventListener("click", () => {
                this.callbacks.onChannelChange(instrument, 1);
            });
            this.refs[instrument].dec.addEventListener("click", () => {
                this.callbacks.onChannelChange(instrument, -1);
            });
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return INSTRUMENTS.some((instrument) => state.midi.channels[instrument] !== prevState.midi.channels[instrument]);
    }

    render(state) {
        INSTRUMENTS.forEach((instrument) => {
            this.refs[instrument].value.textContent = String((state.midi.channels[instrument] || 0) + 1);
        });
    }
}
