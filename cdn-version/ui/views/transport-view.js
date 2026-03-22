import { BaseView } from "../base-view.js";

export class TransportView extends BaseView {
    static markup() {
        return `
        <div class="card transport-card module-card span-3" data-view="transport">
          <div class="transport-actions">
            <button id="play-btn" class="compact-button fill-button">RUN SEQUENCER</button>
          </div>
        </div>`;
    }

    constructor(root, actions) {
        super(root, actions);
        this.refs.playBtn = root.querySelector("#play-btn");
    }

    bind() {
        this.refs.playBtn.addEventListener("click", () => this.actions.onToggleTransport());
    }

    render(state) {
        const playButton = this.refs.playBtn;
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
