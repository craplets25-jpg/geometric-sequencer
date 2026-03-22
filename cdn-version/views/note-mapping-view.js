import { BaseView } from "./base-view.js";
import { readInt, setToggleState } from "./helpers.js";

export class NoteMappingView extends BaseView {
    constructor(root, callbacks) {
        super(root, callbacks);
        this.refs = {
            mapKick: this.query("#val-map-kick"),
            mapHat: this.query("#val-map-hat"),
            muteValue: this.query("#val-mute"),
            crossButton: this.query("#btn-cross-mode"),
            muteSlider: this.query("#slider-mute")
        };
    }

    bind() {
        this.query("#map-kick-inc").addEventListener("click", () => this.callbacks.onNoteMapChange("kick", 1));
        this.query("#map-kick-dec").addEventListener("click", () => this.callbacks.onNoteMapChange("kick", -1));
        this.query("#map-hat-inc").addEventListener("click", () => this.callbacks.onNoteMapChange("hat", 1));
        this.query("#map-hat-dec").addEventListener("click", () => this.callbacks.onNoteMapChange("hat", -1));
        this.refs.muteSlider.addEventListener("input", (event) => {
            this.callbacks.onMuteGapChange(readInt(event.target.value, 0));
        });
        this.refs.crossButton.addEventListener("click", () => {
            this.callbacks.onToggleCrossMode();
        });
    }

    shouldUpdate(state, prevState) {
        if (!prevState) return true;
        return state.midi.noteMap.kick !== prevState.midi.noteMap.kick ||
            state.midi.noteMap.hat !== prevState.midi.noteMap.hat ||
            state.muteGap !== prevState.muteGap ||
            state.permanentCrosses !== prevState.permanentCrosses;
    }

    render(state) {
        this.refs.mapKick.textContent = String(state.midi.noteMap.kick);
        this.refs.mapHat.textContent = String(state.midi.noteMap.hat);
        this.refs.muteValue.textContent = state.muteGap === 0 ? "OFF" : `Inset ${state.muteGap}`;
        this.refs.muteSlider.value = String(state.muteGap);
        setToggleState(this.refs.crossButton, state.permanentCrosses, "STATIC ON", "STATIC OFF");
    }
}
