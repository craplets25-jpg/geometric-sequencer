import { BaseView } from "./base-view.js";

export class TransportView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            playButton: this.query("#play-btn")
        };
    }

    bind() {
        this.refs.playButton.addEventListener("click", async () => {
            await this.callbacks.onToggleTransport();
        });
    }

    shouldUpdate(state, prevState) {
        return !prevState ||
            state.playing !== prevState.playing ||
            state.waitingForExternalClock !== prevState.waitingForExternalClock ||
            state.midi.clock.receiveEnabled !== prevState.midi.clock.receiveEnabled ||
            state.midi.clock.receiveInputId !== prevState.midi.clock.receiveInputId;
    }

    render(state) {
        const { playButton } = this.refs;
        if (state.midi.clock.receiveEnabled && !state.midi.clock.receiveInputId) {
            playButton.textContent = "SELECT CLOCK INPUT";
        } else if (state.waitingForExternalClock) {
            playButton.textContent = "STOP WAITING";
        } else {
            playButton.textContent = state.playing ? "STOP SEQUENCER" : "RUN SEQUENCER";
        }
        playButton.classList.toggle("is-playing", state.playing);
        playButton.disabled = state.midi.clock.receiveEnabled && !state.midi.clock.receiveInputId;
    }
}
